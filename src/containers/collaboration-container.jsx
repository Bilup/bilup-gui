import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import CollaborationModal from '../components/collaboration-modal/collaboration-modal.jsx';
import CollaborationFollowing from '../components/collaboration-following/collaboration-following.jsx';
import CollaborationTransferAsk from '../components/collaboration-transfer-ask/collaboration-transfer-ask.jsx';
import CollaborationService from '../lib/collaboration/index.js';
import showToast from '../lib/toast';
import {activateTab} from '../reducers/editor-tab';

import {
    closeCollaborationModal,
    openCollaborationModal,
    resetCollaboration,
    setCollaborationConnected,
    setCollaborationConnecting,
    setCollaborationEditLocks,
    setCollaborationError,
    setCollaborationExtensionRequests,
    setCollaborationFollowing,
    setCollaborationLockTransferAsks,
    setCollaborationLockTransferPending,
    setCollaborationPendingRequests,
    setCollaborationPrivacy,
    setCollaborationRoom,
    setCollaborationSelfId,
    setCollaborationUsers,
    setCollaborationWaiting
} from '../reducers/collaboration';

const MAX_EXTENSION_SOURCE_CHARS = 500000;
const EXTENSION_SOURCE_TIMEOUT_MS = 10000;

const readLimitedText = async response => {
    if (!response.body || typeof response.body.getReader !== 'function') {
        const text = await response.text();
        return {
            source: text.slice(0, MAX_EXTENSION_SOURCE_CHARS),
            truncated: text.length > MAX_EXTENSION_SOURCE_CHARS
        };
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let source = '';
    let truncated = false;
    let done = false;
    while (!done) {
        const result = await reader.read();
        done = result.done;
        if (done) break;
        source += decoder.decode(result.value, {stream: true});
        if (source.length > MAX_EXTENSION_SOURCE_CHARS) {
            truncated = true;
            await reader.cancel();
            break;
        }
    }
    source += decoder.decode();
    return {
        source: source.slice(0, MAX_EXTENSION_SOURCE_CHARS),
        truncated
    };
};

class CollaborationContainer extends React.Component {
    constructor (props) {
        super(props);
        this.service = CollaborationService.getInstance();
        this.mounted = true;
        this.extensionSources = new Map();
        this.knownExtensionRequestIds = new Set();

        this.handleConnected = this.handleConnected.bind(this);
        this.handleDisconnected = this.handleDisconnected.bind(this);
        this.handleUsers = this.handleUsers.bind(this);
        this.handleError = this.handleError.bind(this);
        this.handleKicked = this.handleKicked.bind(this);
        this.handleHostLeft = this.handleHostLeft.bind(this);
        this.handleReconnecting = this.handleReconnecting.bind(this);
        this.handleAwaiting = this.handleAwaiting.bind(this);
        this.handleJoinRequest = this.handleJoinRequest.bind(this);
        this.handleJoinRequestCancelled = this.handleJoinRequestCancelled.bind(this);
        this.handleExtensionRequests = this.handleExtensionRequests.bind(this);
        this.handleApproveExtension = this.handleApproveExtension.bind(this);
        this.handleDenyExtension = this.handleDenyExtension.bind(this);
        this.handleEditLocks = this.handleEditLocks.bind(this);
        this.handleToggleFollow = this.handleToggleFollow.bind(this);
        this.handleStopFollowing = this.handleStopFollowing.bind(this);
        this.handlePresenceActivity = this.handlePresenceActivity.bind(this);
        this.handleExtensionWaiting = this.handleExtensionWaiting.bind(this);
        this.handleLockTransferAsk = this.handleLockTransferAsk.bind(this);
        this.handleLockTransferResult = this.handleLockTransferResult.bind(this);
        this.handleLockTransferPending = this.handleLockTransferPending.bind(this);
        this.handleRespondLockTransfer = this.handleRespondLockTransfer.bind(this);
        this.handleLockTransferTimeout = this.handleLockTransferTimeout.bind(this);
        this.handlePrivacy = this.handlePrivacy.bind(this);
        this.handleApprove = this.handleApprove.bind(this);
        this.handleDeny = this.handleDeny.bind(this);
        this.handleKick = this.handleKick.bind(this);
        this.handleCancelWait = this.handleCancelWait.bind(this);
        this.handleChangePrivacy = this.handleChangePrivacy.bind(this);
        this.handleCreate = this.handleCreate.bind(this);
        this.handleJoin = this.handleJoin.bind(this);
        this.handleLeave = this.handleLeave.bind(this);
    }

    componentDidMount () {
        this.service.on('connected-to-host', this.handleConnected);
        this.service.on('room-created', this.handleConnected);
        this.service.on('join-approved', this.handleConnected);
        this.service.on('users-updated', this.handleUsers);
        this.service.on('user-joined', this.handleUsers);
        this.service.on('user-left', this.handleUsers);
        this.service.on('peer-connected', this.handleUsers);
        this.service.on('disconnected', this.handleDisconnected);
        this.service.on('connection-failed', this.handleError);
        this.service.on('join-denied', this.handleError);
        this.service.on('transport-error', this.handleError);
        this.service.on('kicked-from-room', this.handleKicked);
        this.service.on('host-left', this.handleHostLeft);
        this.service.on('reconnecting', this.handleReconnecting);
        this.service.on('reconnected', this.handleConnected);
        this.service.on('awaiting-approval', this.handleAwaiting);
        this.service.on('join-request-received', this.handleJoinRequest);
        this.service.on('join-request-cancelled', this.handleJoinRequestCancelled);
        this.service.on('room-privacy-changed', this.handlePrivacy);
        this.service.on('extension-request', this.handleExtensionRequests);
        this.service.on('extension-requests-updated', this.handleExtensionRequests);
        this.service.on('edit-locks-updated', this.handleEditLocks);
        this.service.on('edit-lock-denied', this.handleEditLocks);
        this.service.on('presence-editing-changed', this.handlePresenceActivity);
        this.service.on('extension-waiting', this.handleExtensionWaiting);
        this.service.on('edit-lock-transfer-ask', this.handleLockTransferAsk);
        this.service.on('edit-lock-transfer-result', this.handleLockTransferResult);
        this.service.on('edit-lock-transfer-pending', this.handleLockTransferPending);
        this.syncFromService();
        this.service.setActivity({tab: this.props.activeTabIndex});
    }

    componentDidUpdate (prevProps) {
        if (prevProps.activeTabIndex !== this.props.activeTabIndex) {
            this.service.setActivity({tab: this.props.activeTabIndex});
        }
    }

    componentWillUnmount () {
        this.mounted = false;
        this.service.off('connected-to-host', this.handleConnected);
        this.service.off('room-created', this.handleConnected);
        this.service.off('join-approved', this.handleConnected);
        this.service.off('users-updated', this.handleUsers);
        this.service.off('user-joined', this.handleUsers);
        this.service.off('user-left', this.handleUsers);
        this.service.off('peer-connected', this.handleUsers);
        this.service.off('disconnected', this.handleDisconnected);
        this.service.off('connection-failed', this.handleError);
        this.service.off('join-denied', this.handleError);
        this.service.off('transport-error', this.handleError);
        this.service.off('kicked-from-room', this.handleKicked);
        this.service.off('host-left', this.handleHostLeft);
        this.service.off('reconnecting', this.handleReconnecting);
        this.service.off('reconnected', this.handleConnected);
        this.service.off('awaiting-approval', this.handleAwaiting);
        this.service.off('join-request-received', this.handleJoinRequest);
        this.service.off('join-request-cancelled', this.handleJoinRequestCancelled);
        this.service.off('room-privacy-changed', this.handlePrivacy);
        this.service.off('extension-request', this.handleExtensionRequests);
        this.service.off('extension-requests-updated', this.handleExtensionRequests);
        this.service.off('edit-locks-updated', this.handleEditLocks);
        this.service.off('edit-lock-denied', this.handleEditLocks);
        this.service.off('presence-editing-changed', this.handlePresenceActivity);
        this.service.off('extension-waiting', this.handleExtensionWaiting);
        this.service.off('edit-lock-transfer-ask', this.handleLockTransferAsk);
        this.service.off('edit-lock-transfer-result', this.handleLockTransferResult);
        this.service.off('edit-lock-transfer-pending', this.handleLockTransferPending);
    }

    getUsersWithIdentity () {
        return this.service.getConnectedUsers().map(user => {
            const info = this.service.getPeerInfo(user.id);
            return Object.assign({}, user, {
                ip: info && info.ip ? info.ip : null,
                trusted: Boolean(info && info.trusted)
            });
        });
    }

    syncFromService () {
        if (!this.mounted) return;
        if (this.service.isConnected) {
            this.props.onSetRoom(this.service.roomId);
            this.props.onSetConnected(true, this.service.isHost);
            this.props.onSetUsers(this.getUsersWithIdentity());
            this.props.onSetPending(this.service.getPendingJoinRequests());
            this.props.onSetEditLocks(this.service.getEditLocks());
            this.props.onSetSelfId(this.service.getCurrentUserId());
            if (this.service.isHost) this.props.onSetPrivacy(this.service.getRoomPrivacy());
        }
    }

    handleConnected () {
        if (!this.mounted) return;
        this.props.onSetRoom(this.service.roomId);
        this.props.onSetConnected(true, this.service.isHost);
        this.props.onSetUsers(this.getUsersWithIdentity());
        this.props.onSetWaiting(false);
        this.props.onSetPending([]);
        this.props.onSetEditLocks(this.service.getEditLocks());
        this.props.onSetSelfId(this.service.getCurrentUserId());
        this.handleExtensionRequests();
        if (this.service.isHost) this.props.onSetPrivacy(this.service.getRoomPrivacy());
        // Presence is suppressed before the session is connected, so publish the
        // current location once admission completes. Without this, peers have no
        // activity for a member who joined while already on the code tab.
        this.service.setActivity({tab: this.props.activeTabIndex});
    }

    handleAwaiting () {
        if (!this.mounted) return;
        this.props.onSetConnecting(false);
        this.props.onSetWaiting(true);
    }

    handleJoinRequest () {
        if (!this.mounted) return;
        this.props.onSetPending(this.service.getPendingJoinRequests());
    }

    handleJoinRequestCancelled () {
        if (!this.mounted) return;
        this.props.onSetPending(this.service.getPendingJoinRequests());
    }

    publishExtensionRequests () {
        const requests = this.service.getExtensionRequests().map(request => Object.assign(
            {},
            request,
            this.extensionSources.get(request.id) || {}
        ));
        this.props.onSetExtensionRequests(requests);
    }

    handleExtensionRequests () {
        if (!this.mounted) return;
        this.publishExtensionRequests();
        const requests = this.service.getExtensionRequests();
        if (this.service.isHost) {
            const hasNewRequest = requests.some(request => !this.knownExtensionRequestIds.has(request.id));
            if (hasNewRequest) this.props.onOpen();
            for (const request of requests) this.knownExtensionRequestIds.add(request.id);
        }
        for (const request of requests) {
            if (!request.custom || this.extensionSources.has(request.id)) continue;
            this.extensionSources.set(request.id, {
                sourceLoading: true,
                source: null,
                sourceError: null,
                sourceTruncated: false
            });
            this.publishExtensionRequests();
            const controller = new AbortController();
            const timeout = setTimeout(() => controller.abort(), EXTENSION_SOURCE_TIMEOUT_MS);
            fetch(request.extensionId, {signal: controller.signal})
                .then(response => {
                    if (!response.ok) throw new Error(`HTTP ${response.status}`);
                    return readLimitedText(response);
                })
                .then(({source, truncated}) => {
                    this.extensionSources.set(request.id, {
                        source,
                        sourceLoading: false,
                        sourceError: null,
                        sourceTruncated: truncated
                    });
                    this.publishExtensionRequests();
                })
                .catch(error => {
                    this.extensionSources.set(request.id, {
                        source: null,
                        sourceLoading: false,
                        sourceError: error.name === 'AbortError' ?
                            'Source request timed out' :
                            error.message,
                        sourceTruncated: false
                    });
                    this.publishExtensionRequests();
                })
                .finally(() => clearTimeout(timeout));
        }
    }

    handleApproveExtension (requestId) {
        this.service.approveExtensionRequest(requestId);
        this.extensionSources.delete(requestId);
        this.handleExtensionRequests();
    }

    handleDenyExtension (requestId) {
        this.service.denyExtensionRequest(requestId);
        this.extensionSources.delete(requestId);
        this.handleExtensionRequests();
    }

    handleEditLocks () {
        if (!this.mounted) return;
        this.props.onSetEditLocks(this.service.getEditLocks());
    }

    followActivity (activity, userId) {
        if (!activity || !activity.targetId) return;
        const vm = this.props.vm;
        if (!vm) return;
        if (!vm.editingTarget || vm.editingTarget.id !== activity.targetId) {
            vm.setEditingTarget(activity.targetId);
        }
        this.props.onActivateTab(activity.tab || 0);
        if (activity.tab === 0) {
            setTimeout(() => this.service.centerOnUser(userId), 250);
            return;
        }
        const target = vm.runtime.getTargetById(activity.targetId) || vm.editingTarget;
        if (activity.tab === 1 && target && typeof activity.assetIndex === 'number') {
            target.setCostume(activity.assetIndex);
        }
        if (typeof activity.assetIndex === 'number') {
            this.service.focusAsset(activity.targetId, activity.tab, activity.assetIndex);
        }
        setTimeout(() => {
            if (activity.tab === 1 && target && typeof activity.assetIndex === 'number') {
                target.setCostume(activity.assetIndex);
            }
            this.service.focusAsset(activity.targetId, activity.tab, activity.assetIndex);
        }, 250);
    }

    handleToggleFollow (userId) {
        if (this.props.followingUserId === userId) {
            this.handleStopFollowing();
            return;
        }
        this.service.followUser(userId);
        this.props.onSetFollowing(userId);
        this._lastFollowActivityKey = null;
        let activity = this.service.getRemoteActivity(userId);
        if (!activity) {
            const cursor = this.service.getRemoteCursor(userId);
            if (cursor && cursor.targetId) {
                activity = {targetId: cursor.targetId, tab: 0, assetIndex: 0};
            }
        }
        this.followActivity(activity, userId);
    }

    handlePresenceActivity (payload) {
        if (!this.props.followingUserId || payload.userId !== this.props.followingUserId) return;
        const key = payload.activity ?
            `${payload.activity.targetId}:${payload.activity.tab}:${payload.activity.assetIndex}` :
            '';
        if (key === this._lastFollowActivityKey) return;
        this._lastFollowActivityKey = key;
        this.followActivity(payload.activity, payload.userId);
    }

    handleStopFollowing () {
        this.service.stopFollowing();
        this.props.onSetFollowing(null);
        this._lastFollowActivityKey = null;
    }

    handleExtensionWaiting () {
        showToast({
            text: '扩展已提交，等待房主审核通过后才会加载。',
            duration: 3.5
        });
    }

    handleLockTransferAsk (ask) {
        if (!this.mounted) return;
        const asks = this.props.lockTransferAsks.filter(item => item.requestId !== ask.requestId);
        asks.push(ask);
        this.props.onSetLockTransferAsks(asks);
    }

    handleLockTransferPending ({key}) {
        if (!this.mounted) return;
        this.props.onSetLockTransferPending(key);
    }

    handleLockTransferResult ({accepted, reason}) {
        if (!this.mounted) return;
        this.props.onSetLockTransferPending(null);
        let text = '编辑权限已移交';
        if (!accepted) {
            if (reason === 'timeout') text = '编辑权限申请等待超时';
            else if (reason === 'owner-left') text = '当前编辑者已离开';
            else text = '对方拒绝了编辑权限申请';
        }
        showToast({text, duration: 3.5});
    }

    handleRespondLockTransfer (requestId, accept) {
        this.service.respondEditLockTransfer(requestId, accept);
        this.handleLockTransferTimeout(requestId);
    }

    handleLockTransferTimeout (requestId) {
        if (!this.mounted) return;
        this.props.onSetLockTransferAsks(
            this.props.lockTransferAsks.filter(item => item.requestId !== requestId)
        );
    }

    handlePrivacy (privacy) {
        if (!this.mounted) return;
        this.props.onSetPrivacy(privacy);
    }

    handleUsers () {
        if (!this.mounted) return;
        const users = this.getUsersWithIdentity();
        this.props.onSetUsers(users);
        if (this.props.followingUserId &&
            !users.some(user => user.id === this.props.followingUserId)) {
            this.service.stopFollowing();
            this.props.onSetFollowing(null);
            this._lastFollowActivityKey = null;
        }
        // Presence is live-only. Re-publish the host's location when someone
        // joins so the newcomer can jump to or follow the host immediately.
        if (this.service.isHost) {
            this.service.setActivity({tab: this.props.activeTabIndex});
        }
    }

    handleDisconnected () {
        if (!this.mounted) return;
        this.service.stopFollowing();
        this.extensionSources.clear();
        this.knownExtensionRequestIds.clear();
        this.props.onReset();
    }

    handleError (payload) {
        if (!this.mounted) return;
        const error = payload && payload.error ? payload.error : payload;
        const code = payload && typeof payload.code === 'number' ? payload.code : null;
        this.extensionSources.clear();
        this.props.onReset();
        this.props.onSetError(
            error && error.message ? error.message : String(error || 'Connection failed'),
            code
        );
    }

    handleKicked (payload) {
        if (!this.mounted) return;
        const reason = payload && payload.reason ? payload.reason : 'You were removed from the room.';
        showToast({text: reason, textColor: '#ff6b6b', duration: 4});
        this.props.onReset();
    }

    handleHostLeft () {
        if (!this.mounted) return;
        showToast({text: 'The host left the room.', textColor: '#ff6b6b', duration: 4});
        this.props.onReset();
    }

    handleReconnecting (info) {
        if (!this.mounted) return;
        showToast({
            text: `Reconnecting to collaboration… (attempt ${info.attempt})`,
            duration: 2
        });
    }

    async handleCreate (roomId, username, privacy) {
        await this.connect(roomId, username, true, privacy);
    }

    async handleJoin (roomId, username) {
        await this.connect(roomId, username, false, 'public');
    }

    handleApprove (userId) {
        this.service.approveJoinRequest(userId);
        this.props.onSetPending(this.service.getPendingJoinRequests());
    }

    handleDeny (userId) {
        this.service.denyJoinRequest(userId);
        this.props.onSetPending(this.service.getPendingJoinRequests());
    }

    handleKick (userId) {
        this.service.kickUser(userId);
    }

    handleCancelWait () {
        this.service.cancelJoinRequest();
        this.props.onReset();
    }

    handleChangePrivacy (privacy) {
        if (!this.service.isHost) return;
        this.service.changeRoomPrivacy(privacy);
        this.props.onSetPrivacy(privacy);
    }

    async connect (roomId, username, isHost, privacy = 'public') {
        this.props.onSetConnecting(true);
        this.props.onSetError(null);
        this.props.onSetWaiting(false);
        try {
            await this.service.connectToRoom(roomId, username, isHost, privacy);
            if (this.service.isConnectedToHostPeer()) {
                this.handleConnected();
            } else {
                this.props.onSetConnecting(false);
                this.props.onSetWaiting(true);
            }
        } catch (error) {
            this.props.onSetError(
                error && error.message ? error.message : String(error),
                error && typeof error.collabCode === 'number' ? error.collabCode : null
            );
        }
    }

    handleLeave () {
        this.service.disconnect();
        this.props.onReset();
    }

    render () {
        const followedUser = this.props.users.find(user => user.id === this.props.followingUserId);
        return (
            <React.Fragment>
                <CollaborationModal
                    defaultUsername={this.props.username}
                    error={this.props.error}
                    errorCode={this.props.errorCode}
                    extensionRequests={this.props.extensionRequests}
                    selfId={this.props.selfId}
                    followingUserId={this.props.followingUserId}
                    isConnected={this.props.isConnected}
                    isConnecting={this.props.isConnecting}
                    isHost={this.props.isHost}
                    pendingRequests={this.props.pendingRequests}
                    privacy={this.props.privacy}
                    roomId={this.props.roomId}
                    users={this.props.users}
                    visible={this.props.visible}
                    waitingForApproval={this.props.waitingForApproval}
                    onApprove={this.handleApprove}
                    onApproveExtension={this.handleApproveExtension}
                    onChangePrivacy={this.handleChangePrivacy}
                    onClose={this.props.onClose}
                    onCreate={this.handleCreate}
                    onDeny={this.handleDeny}
                    onDenyExtension={this.handleDenyExtension}
                    onKick={this.handleKick}
                    onToggleFollow={this.handleToggleFollow}
                    onJoin={this.handleJoin}
                    onLeave={this.handleLeave}
                    onCancelWait={this.handleCancelWait}
                />
                {followedUser ? (
                    <CollaborationFollowing
                        username={followedUser.username}
                        onStop={this.handleStopFollowing}
                    />
                ) : null}
                <CollaborationTransferAsk
                    asks={this.props.lockTransferAsks}
                    onRespond={this.handleRespondLockTransfer}
                    onTimeout={this.handleLockTransferTimeout}
                    raised={Boolean(followedUser)}
                />
            </React.Fragment>
        );
    }
}

CollaborationContainer.propTypes = {
    username: PropTypes.string,
    visible: PropTypes.bool,
    isConnected: PropTypes.bool,
    isConnecting: PropTypes.bool,
    isHost: PropTypes.bool,
    roomId: PropTypes.string,
    users: PropTypes.array,
    privacy: PropTypes.string,
    pendingRequests: PropTypes.array,
    extensionRequests: PropTypes.array,
    selfId: PropTypes.string,
    followingUserId: PropTypes.string,
    lockTransferAsks: PropTypes.array,
    vm: PropTypes.object,
    waitingForApproval: PropTypes.bool,
    error: PropTypes.string,
    errorCode: PropTypes.number,
    activeTabIndex: PropTypes.number,
    onClose: PropTypes.func,
    onOpen: PropTypes.func,
    onSetConnecting: PropTypes.func,
    onSetConnected: PropTypes.func,
    onSetUsers: PropTypes.func,
    onSetError: PropTypes.func,
    onSetRoom: PropTypes.func,
    onSetPrivacy: PropTypes.func,
    onSetWaiting: PropTypes.func,
    onSetPending: PropTypes.func,
    onSetExtensionRequests: PropTypes.func,
    onSetEditLocks: PropTypes.func,
    onSetSelfId: PropTypes.func,
    onSetFollowing: PropTypes.func,
    onSetLockTransferAsks: PropTypes.func,
    onSetLockTransferPending: PropTypes.func,
    onActivateTab: PropTypes.func,
    onReset: PropTypes.func
};

const mapStateToProps = state => {
    const collaboration = state.scratchGui.collaboration;
    return {
        visible: collaboration.modalVisible,
        isConnected: collaboration.isConnected,
        isConnecting: collaboration.isConnecting,
        isHost: collaboration.isHost,
        roomId: collaboration.roomId,
        users: collaboration.users,
        privacy: collaboration.privacy,
        pendingRequests: collaboration.pendingRequests,
        extensionRequests: collaboration.extensionRequests,
        selfId: collaboration.selfId,
        followingUserId: collaboration.followingUserId,
        lockTransferAsks: collaboration.lockTransferAsks,
        vm: state.scratchGui.vm,
        waitingForApproval: collaboration.waitingForApproval,
        error: collaboration.error,
        errorCode: collaboration.errorCode,
        activeTabIndex: state.scratchGui.editorTab.activeTabIndex,
        username: state.scratchGui.tw && state.scratchGui.tw.username
    };
};

const mapDispatchToProps = dispatch => ({
    onClose: () => dispatch(closeCollaborationModal()),
    onOpen: () => dispatch(openCollaborationModal()),
    onSetConnecting: connecting => dispatch(setCollaborationConnecting(connecting)),
    onSetConnected: (connected, isHost) => dispatch(setCollaborationConnected(connected, isHost)),
    onSetUsers: users => dispatch(setCollaborationUsers(users)),
    onSetError: error => dispatch(setCollaborationError(error)),
    onSetRoom: roomId => dispatch(setCollaborationRoom(roomId)),
    onSetPrivacy: privacy => dispatch(setCollaborationPrivacy(privacy)),
    onSetWaiting: waiting => dispatch(setCollaborationWaiting(waiting)),
    onSetPending: requests => dispatch(setCollaborationPendingRequests(requests)),
    onSetExtensionRequests: requests => dispatch(setCollaborationExtensionRequests(requests)),
    onSetEditLocks: locks => dispatch(setCollaborationEditLocks(locks)),
    onSetSelfId: selfId => dispatch(setCollaborationSelfId(selfId)),
    onSetFollowing: userId => dispatch(setCollaborationFollowing(userId)),
    onSetLockTransferAsks: asks => dispatch(setCollaborationLockTransferAsks(asks)),
    onSetLockTransferPending: key => dispatch(setCollaborationLockTransferPending(key)),
    onActivateTab: tab => dispatch(activateTab(tab)),
    onReset: () => dispatch(resetCollaboration())
});

export default connect(mapStateToProps, mapDispatchToProps)(CollaborationContainer);
