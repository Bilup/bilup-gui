/* eslint-disable react/sort-comp */
import PropTypes from 'prop-types';
import React from 'react';
import bindAll from 'lodash.bindall';
import {defineMessages, intlShape, injectIntl} from 'react-intl';
import VM from 'scratch-vm';

import AssetPanel from '../components/asset-panel/asset-panel.jsx';
import soundIcon from '../components/asset-panel/icon--sound.svg';
import soundIconRtl from '../components/asset-panel/icon--sound-rtl.svg';
import {Mic, Volume2, Search, Dices, Upload} from 'lucide-react';

import RecordModal from './record-modal.jsx';
import SoundEditor from './sound-editor.jsx';
import SoundLibrary from './sound-library.jsx';
import SoundEditorNotSupported from '../components/tw-sound-editor-not-supported/sound-editor-not-supported.jsx';

import {getSoundLibrary} from '../lib/libraries/tw-async-libraries';
import {handleFileUpload, soundUpload} from '../lib/file-uploader.js';
import errorBoundaryHOC from '../lib/error-boundary-hoc.jsx';
import DragConstants from '../lib/drag-constants';
import downloadBlob from '../lib/download-blob';
import SharedAudioContext from '../lib/audio/shared-audio-context.js';

import {connect} from 'react-redux';

import {
    closeSoundLibrary,
    openSoundLibrary,
    openSoundRecorder
} from '../reducers/modals';

import {
    activateTab,
    COSTUMES_TAB_INDEX,
    SOUNDS_TAB_INDEX
} from '../reducers/editor-tab';
import CollaborationService from '../lib/collaboration/index.js';
import {OP} from '../lib/collaboration/protocol.js';
import CollaborationEditLock from '../components/collaboration-edit-lock/collaboration-edit-lock.jsx';
import showToast from '../lib/toast';
import styles from './sound-tab.css';

const editLockMessages = defineMessages({
    notice: {
        defaultMessage: '{owner} is editing this sound',
        description: 'Compact persistent toast shown when another member edits the sound',
        id: 'tw.collaboration.editLockNoticeSound'
    },
    request: {
        defaultMessage: 'Request',
        description: 'Compact button to request sound editing rights',
        id: 'tw.collaboration.transferRequestShort'
    },
    ignore: {
        defaultMessage: 'Ignore',
        description: 'Compact button to dismiss a lock notice',
        id: 'tw.collaboration.transferIgnoreShort'
    }
});

import {setRestore} from '../reducers/restore-deletion';
import {showStandardAlert, closeAlertWithId} from '../reducers/alerts';

class SoundTab extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleSelectSound',
            'handleDeleteSound',
            'handleDuplicateSound',
            'handleExportSound',
            'handleNewSound',
            'handleSurpriseSound',
            'handleFileUploadClick',
            'handleSoundUpload',
            'handleDrop',
            'setFileInput',
            'handleFocusAsset',
            'handlePresenceActivity',
            'handleAssetUpdated'
        ]);
        this.state = {selectedSoundIndex: 0};
    }

    componentWillReceiveProps (nextProps) {
        const {
            editingTarget,
            sprites,
            stage
        } = nextProps;

        const target = editingTarget && sprites[editingTarget] ? sprites[editingTarget] : stage;
        if (!target || !target.sounds) {
            return;
        }

        // If switching editing targets, reset the sound index
        if (this.props.editingTarget !== editingTarget) {
            this.setState({selectedSoundIndex: 0});
        } else if (this.state.selectedSoundIndex > target.sounds.length - 1) {
            this.setState({selectedSoundIndex: Math.max(target.sounds.length - 1, 0)});
        }
    }

    componentDidMount () {
        this.reportActivity();
        CollaborationService.getInstance().on('focus-asset', this.handleFocusAsset);
        CollaborationService.getInstance().on('presence-editing-changed', this.handlePresenceActivity);
        CollaborationService.getInstance().on('asset-updated', this.handleAssetUpdated);
        this.syncEditLockToast();
    }
    componentWillUnmount () {
        CollaborationService.getInstance().off('focus-asset', this.handleFocusAsset);
        CollaborationService.getInstance().off('presence-editing-changed', this.handlePresenceActivity);
        CollaborationService.getInstance().off('asset-updated', this.handleAssetUpdated);
        if (this._assetReloadTimer) clearTimeout(this._assetReloadTimer);
        if (this._lockToast) this._lockToast.dismiss();
    }
    syncEditLockToast () {
        const vm = this.props.vm;
        if (!vm || !vm.editingTarget) return;
        const key = `sound:${vm.editingTarget.id}:${this.state.selectedSoundIndex}`;
        const lock = this.props.editLocks.find(item => item.key === key);
        const isOwner = lock && lock.ownerId === this.props.collaborationSelfId;
        if (!lock || isOwner) {
            if (this._lockToast) {
                this._lockToast.dismiss();
                this._lockToast = null;
            }
            this._lockToastKey = null;
            return;
        }
        const toastKey = `${lock.key}:${lock.ownerId}:${lock.ownerName}`;
        if (this._lockToast && this._lockToastKey === toastKey) return;
        if (this._lockToast) this._lockToast.dismiss();
        this._lockToastKey = toastKey;
        this._lockToast = showToast({
            text: this.props.intl.formatMessage(editLockMessages.notice, {owner: lock.ownerName}),
            persistent: true,
            duration: 0,
            buttons: [{
                label: this.props.intl.formatMessage(editLockMessages.request),
                dismiss: false,
                onClick: () => CollaborationService
                    .getInstance()
                    .requestEditLockTransfer(lock.key)
            }, {
                label: this.props.intl.formatMessage(editLockMessages.ignore),
                dismiss: true
            }]
        });
    }
    handleAssetUpdated ({type, payload}) {
        if (type !== OP.SOUND_UPDATE || !payload ||
            payload.targetId !== this.props.editingTarget ||
            payload.index !== this.state.selectedSoundIndex) {
            return;
        }
        const prefix = `sound:${payload.targetId}:`;
        const lockedByOther = this.props.editLocks.some(lock =>
            lock.ownerId !== this.props.collaborationSelfId &&
            lock.key.startsWith(prefix));
        if (!lockedByOther) return;
        if (this._assetReloadTimer) clearTimeout(this._assetReloadTimer);
        this._assetReloadTimer = setTimeout(() => {
            this._assetReloadTimer = null;
            this.setState(prev => ({editorRevision: (prev.editorRevision || 0) + 1}));
        }, 80);
    }
    handleFocusAsset ({targetId, tab, assetIndex}) {
        if (tab !== SOUNDS_TAB_INDEX || targetId !== this.props.editingTarget) return;
        if (typeof assetIndex === 'number') this.setState({selectedSoundIndex: assetIndex});
    }
    handlePresenceActivity ({userId, activity}) {
        this.syncRemoteAsset(userId, activity);
    }
    syncFromRemoteLock () {
        const prefix = `sound:${this.props.editingTarget}:`;
        const owner = this.props.editLocks.find(lock =>
            lock.ownerId !== this.props.collaborationSelfId &&
            lock.key.startsWith(prefix));
        if (!owner) return;
        const activity = CollaborationService.getInstance().getRemoteActivity(owner.ownerId);
        this.syncRemoteAsset(owner.ownerId, activity);
    }
    syncRemoteAsset (userId, activity) {
        if (!activity || activity.tab !== SOUNDS_TAB_INDEX ||
            activity.targetId !== this.props.editingTarget ||
            typeof activity.assetIndex !== 'number' ||
            !this.props.collaborationSelfId ||
            userId === this.props.collaborationSelfId) {
            return;
        }
        const prefix = `sound:${activity.targetId}:`;
        const locks = this.props.editLocks;
        if (locks.some(lock => lock.ownerId === this.props.collaborationSelfId &&
            lock.key.startsWith(prefix))) {
            return;
        }
        const anotherEditor = locks.some(lock => lock.ownerId !== this.props.collaborationSelfId &&
            lock.key.startsWith(prefix));
        if (!anotherEditor || activity.assetIndex === this.state.selectedSoundIndex) return;
        this._suppressActivityReport = true;
        this.setState({selectedSoundIndex: activity.assetIndex}, () => {
            this._suppressActivityReport = false;
        });
    }
    componentDidUpdate (prevProps, prevState) {
        if (prevProps.editLocks !== this.props.editLocks) this.syncFromRemoteLock();
        this.syncEditLockToast();
        if (prevProps.editingTarget !== this.props.editingTarget ||
            prevState.selectedSoundIndex !== this.state.selectedSoundIndex ||
            (this.props.collaborationConnected && !prevProps.collaborationConnected)) {
            this.reportActivity();
        }
    }
    reportActivity () {
        if (this._suppressActivityReport) return;
        const {editingTarget, sprites, stage} = this.props;
        const target = editingTarget && sprites[editingTarget] ? sprites[editingTarget] : stage;
        if (!target) return;
        CollaborationService.getInstance().setActivity({
            targetId: target.id,
            tab: SOUNDS_TAB_INDEX,
            assetIndex: this.state.selectedSoundIndex
        });
    }
    handleSelectSound (soundIndex) {
        this.setState({selectedSoundIndex: soundIndex});
    }

    handleDeleteSound (soundIndex) {
        const restoreFun = this.props.vm.deleteSound(soundIndex);
        if (soundIndex >= this.state.selectedSoundIndex) {
            this.setState({selectedSoundIndex: Math.max(0, soundIndex - 1)});
        }
        this.props.dispatchUpdateRestore({restoreFun, deletedItem: 'Sound'});
    }

    handleExportSound (soundIndex) {
        const item = this.props.vm.editingTarget.sprite.sounds[soundIndex];
        const blob = new Blob([item.asset.data], {type: item.asset.assetType.contentType});
        downloadBlob(`${item.name}.${item.asset.dataFormat}`, blob);
    }

    handleDuplicateSound (soundIndex) {
        this.props.vm.duplicateSound(soundIndex).then(() => {
            this.setState({selectedSoundIndex: soundIndex + 1});
        });
    }

    handleNewSound () {
        if (!this.props.vm.editingTarget) {
            return null;
        }
        const sprite = this.props.vm.editingTarget.sprite;
        const sounds = sprite.sounds ? sprite.sounds : [];
        this.setState({selectedSoundIndex: Math.max(sounds.length - 1, 0)});
    }

    async handleSurpriseSound () {
        const soundLibraryContent = await getSoundLibrary();
        const soundItem = soundLibraryContent[Math.floor(Math.random() * soundLibraryContent.length)];
        const vmSound = {
            format: soundItem.dataFormat,
            md5: soundItem.md5ext,
            rate: soundItem.rate,
            sampleCount: soundItem.sampleCount,
            name: soundItem.name
        };
        this.props.vm.addSound(vmSound).then(() => {
            this.handleNewSound();
        });
    }

    handleFileUploadClick () {
        this.fileInput.click();
    }

    handleSoundUpload (e) {
        const storage = this.props.vm.runtime.storage;
        const targetId = this.props.vm.editingTarget.id;
        this.props.onShowImporting();
        handleFileUpload(e.target, (buffer, fileType, fileName, fileIndex, fileCount) => {
            soundUpload(buffer, fileType, storage, newSound => {
                newSound.name = fileName;
                this.props.vm.addSound(newSound, targetId).then(() => {
                    this.handleNewSound();
                    if (fileIndex === fileCount - 1) {
                        this.props.onCloseImporting();
                    }
                });
            }, this.props.onCloseImporting);
        }, this.props.onCloseImporting);
    }

    handleDrop (dropInfo) {
        if (dropInfo.dragType === DragConstants.SOUND) {
            const sprite = this.props.vm.editingTarget.sprite;
            const activeSound = sprite.sounds[this.state.selectedSoundIndex];

            this.props.vm.reorderSound(this.props.vm.editingTarget.id,
                dropInfo.index, dropInfo.newIndex);

            this.setState({selectedSoundIndex: sprite.sounds.indexOf(activeSound)});
        } else if (dropInfo.dragType === DragConstants.BACKPACK_COSTUME) {
            this.props.onActivateCostumesTab();
            this.props.vm.addCostume(dropInfo.payload.body, {
                name: dropInfo.payload.name
            });
        } else if (dropInfo.dragType === DragConstants.BACKPACK_SOUND) {
            this.props.vm.addSound({
                md5: dropInfo.payload.body,
                name: dropInfo.payload.name
            }).then(this.handleNewSound);
        }
    }

    setFileInput (input) {
        this.fileInput = input;
    }

    render () {
        const {
            dispatchUpdateRestore, // eslint-disable-line no-unused-vars
            intl,
            isRtl,
            vm,
            onNewSoundFromLibraryClick,
            onNewSoundFromRecordingClick
        } = this.props;

        if (!vm.editingTarget) {
            return null;
        }

        const isSupported = !!(vm.runtime.audioEngine && new SharedAudioContext());

        const sprite = vm.editingTarget.sprite;
        const lockKey = `sound:${vm.editingTarget.id}:${this.state.selectedSoundIndex}`;
        const editLock = this.props.editLocks.find(lock => lock.key === lockKey);
        const isOwner = Boolean(editLock &&
            editLock.ownerId === this.props.collaborationSelfId);

        const sounds = sprite.sounds ? sprite.sounds.map(sound => (
            {
                url: isRtl ? soundIconRtl : soundIcon,
                name: sound.name,
                details: (sound.sampleCount / sound.rate).toFixed(2),
                dragPayload: sound
            }
        )) : [];

        const messages = defineMessages({
            fileUploadSound: {
                defaultMessage: 'Upload Sound',
                description: 'Button to upload sound from file in the editor tab',
                id: 'gui.soundTab.fileUploadSound'
            },
            surpriseSound: {
                defaultMessage: 'Surprise',
                description: 'Button to get a random sound in the editor tab',
                id: 'gui.soundTab.surpriseSound'
            },
            recordSound: {
                defaultMessage: 'Record',
                description: 'Button to record a sound in the editor tab',
                id: 'gui.soundTab.recordSound'
            },
            addSound: {
                defaultMessage: 'Choose a Sound',
                description: 'Button to add a sound in the editor tab',
                id: 'gui.soundTab.addSoundFromLibrary'
            }
        });

        return (
            <AssetPanel
                buttons={isSupported ? [{
                    title: intl.formatMessage(messages.addSound),
                    img: <Volume2 />,
                    onClick: onNewSoundFromLibraryClick
                }, {
                    title: intl.formatMessage(messages.fileUploadSound),
                    img: <Upload />,
                    onClick: this.handleFileUploadClick,
                    fileAccept: '.wav, .mp3, .ogg, .flac, .aac, .m4a',
                    fileChange: this.handleSoundUpload,
                    fileInput: this.setFileInput,
                    fileMultiple: true
                }, {
                    title: intl.formatMessage(messages.surpriseSound),
                    img: <Dices />,
                    onClick: this.handleSurpriseSound
                }, {
                    title: intl.formatMessage(messages.recordSound),
                    img: <Mic />,
                    onClick: onNewSoundFromRecordingClick
                }, {
                    title: intl.formatMessage(messages.addSound),
                    img: <Search />,
                    onClick: onNewSoundFromLibraryClick
                }] : []}
                dragType={DragConstants.SOUND}
                isRtl={isRtl}
                items={sounds}
                selectedItemIndex={this.state.selectedSoundIndex}
                onDeleteClick={this.handleDeleteSound}
                onDrop={this.handleDrop}
                onDuplicateClick={this.handleDuplicateSound}
                onExportClick={this.handleExportSound}
                onItemClick={this.handleSelectSound}
            >
                {sprite.sounds && sprite.sounds[this.state.selectedSoundIndex] ? (
                    <div
                        className={styles.editorWrapper}
                        data-asset-revision={this.state.editorRevision || 0}
                    >
                        {editLock ? <CollaborationEditLock isOwner={isOwner} /> : null}
                        {isSupported ? (
                            <SoundEditor
                                key={`${this.state.selectedSoundIndex}:${this.state.editorRevision || 0}`}
                                soundIndex={this.state.selectedSoundIndex}
                            />
                        ) : (
                            <SoundEditorNotSupported />
                        )}
                    </div>
                ) : null}
                {this.props.soundRecorderVisible ? (
                    <RecordModal
                        onNewSound={this.handleNewSound}
                    />
                ) : null}
                {this.props.soundLibraryVisible ? (
                    <SoundLibrary
                        vm={this.props.vm}
                        onNewSound={this.handleNewSound}
                        onRequestClose={this.props.onRequestCloseSoundLibrary}
                    />
                ) : null}
            </AssetPanel>
        );
    }
}

SoundTab.propTypes = {
    dispatchUpdateRestore: PropTypes.func,
    editingTarget: PropTypes.string,
    editLocks: PropTypes.array,
    collaborationSelfId: PropTypes.string,
    collaborationConnected: PropTypes.bool,
    intl: intlShape,
    isRtl: PropTypes.bool,
    onActivateCostumesTab: PropTypes.func.isRequired,
    onCloseImporting: PropTypes.func.isRequired,
    onNewSoundFromLibraryClick: PropTypes.func.isRequired,
    onNewSoundFromRecordingClick: PropTypes.func.isRequired,
    onRequestCloseSoundLibrary: PropTypes.func.isRequired,
    onShowImporting: PropTypes.func.isRequired,
    soundLibraryVisible: PropTypes.bool,
    soundRecorderVisible: PropTypes.bool,
    sprites: PropTypes.shape({
        id: PropTypes.shape({
            sounds: PropTypes.arrayOf(PropTypes.shape({
                name: PropTypes.string.isRequired
            }))
        })
    }),
    stage: PropTypes.shape({
        sounds: PropTypes.arrayOf(PropTypes.shape({
            name: PropTypes.string.isRequired
        }))
    }),
    vm: PropTypes.instanceOf(VM).isRequired
};

const mapStateToProps = state => ({
    editingTarget: state.scratchGui.targets.editingTarget,
    isRtl: state.locales.isRtl,
    sprites: state.scratchGui.targets.sprites,
    stage: state.scratchGui.targets.stage,
    soundLibraryVisible: state.scratchGui.modals.soundLibrary,
    soundRecorderVisible: state.scratchGui.modals.soundRecorder,
    editLocks: state.scratchGui.collaboration.editLocks,
    collaborationSelfId: state.scratchGui.collaboration.selfId,
    collaborationConnected: state.scratchGui.collaboration.isConnected
});

const mapDispatchToProps = dispatch => ({
    onActivateCostumesTab: () => dispatch(activateTab(COSTUMES_TAB_INDEX)),
    onNewSoundFromLibraryClick: e => {
        e.preventDefault();
        dispatch(openSoundLibrary());
    },
    onNewSoundFromRecordingClick: () => {
        dispatch(openSoundRecorder());
    },
    onRequestCloseSoundLibrary: () => {
        dispatch(closeSoundLibrary());
    },
    dispatchUpdateRestore: restoreState => {
        dispatch(setRestore(restoreState));
    },
    onCloseImporting: () => dispatch(closeAlertWithId('importingAsset')),
    onShowImporting: () => dispatch(showStandardAlert('importingAsset'))
});

export default errorBoundaryHOC('Sound Tab')(
    injectIntl(connect(
        mapStateToProps,
        mapDispatchToProps
    )(SoundTab))
);
