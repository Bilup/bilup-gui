import React from 'react';
import PropTypes from 'prop-types';
import {defineMessages, FormattedDate, FormattedMessage, FormattedTime, injectIntl, intlShape} from 'react-intl';
import {Download, RotateCcw, Trash2} from 'lucide-react';
import classNames from 'classnames';
import bindAll from 'lodash.bindall';
import styles from './restore-point-modal.css';
import {formatBytes} from '../../lib/tw-bytes-utils';
import RestorePointAPI from '../../lib/tw-restore-point-api';
import log from '../../lib/log';

const messages = defineMessages({
    typeAuto: {
        defaultMessage: 'Automatic',
        description: 'Label for restore points that are created automatically',
        id: 'tw.restorePoints.typeAuto'
    },
    typeManual: {
        defaultMessage: 'Manual',
        description: 'Label for restore points that are created manually',
        id: 'tw.restorePoints.typeManual'
    },
    restore: {
        defaultMessage: 'Restore',
        description: 'Button that loads a restore point into the editor',
        id: 'tw.restorePoints.restore'
    },
    export: {
        defaultMessage: 'Export',
        description: 'Button that downloads a restore point as a project file',
        id: 'tw.restorePoints.export'
    },
    delete: {
        defaultMessage: 'Delete',
        description: 'Button that deletes a restore point',
        id: 'tw.restorePoints.delete'
    }
});

class RestorePoint extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleClickDelete',
            'handleClickExport',
            'handleClickLoad',
            'handleKeyDown'
        ]);
        this.state = {
            thumbnail: null,
            error: false
        };
        this.unmounted = false;

        // should never change for the same restore point
        this.totalSize = this.getTotalSize();
    }

    componentDidMount () {
        RestorePointAPI.getThumbnail(this.props.id)
            .then(url => {
                if (this.unmounted) {
                    URL.revokeObjectURL(url);
                } else {
                    this.setState({
                        thumbnail: url
                    });
                }
            })
            .catch(error => {
                log.error(error);
                if (!this.unmounted) {
                    this.setState({
                        error: true
                    });
                }
            });
    }

    componentWillUnmount () {
        if (this.state.thumbnail) {
            URL.revokeObjectURL(this.state.thumbnail);
        }
        this.unmounted = true;
    }

    getTotalSize () {
        let size = this.props.projectSize + this.props.thumbnailSize;
        for (const assetSize of Object.values(this.props.assets)) {
            size += assetSize;
        }
        return size;
    }

    handleClickDelete (e) {
        e.stopPropagation();
        this.props.onClickDelete(this.props.id);
    }

    handleClickExport (e) {
        e.stopPropagation();
        this.props.onClickExport(this.props.id);
    }

    handleClickLoad (e) {
        if (e) {
            e.stopPropagation();
        }
        this.props.onClickLoad(this.props.id);
    }

    handleKeyDown (e) {
        if (e.target !== e.currentTarget) {
            return;
        }
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            this.handleClickLoad();
        }
    }

    render () {
        const createdDate = new Date(this.props.created * 1000);
        const {intl} = this.props;
        const typeLabel = intl.formatMessage(
            this.props.type === RestorePointAPI.TYPE_AUTOMATIC ? messages.typeAuto : messages.typeManual
        );
        const assetCount = Object.keys(this.props.assets).length;

        return (
            <div
                tabIndex={0}
                role="button"
                className={styles.restorePoint}
                onClick={this.handleClickLoad}
                onKeyDown={this.handleKeyDown}
            >
                <div className={styles.projectCell}>
                    <div className={styles.thumbnailContainer}>
                        {this.state.error ? (
                            <span className={styles.thumbnailPlaceholder}>
                                {'?'}
                            </span>
                        ) : this.state.thumbnail ? (
                            <img
                                className={styles.thumbnailImage}
                                src={this.state.thumbnail}
                                alt=""
                                draggable={false}
                            />
                        ) : null}
                    </div>
                    <div
                        className={styles.restorePointTitle}
                        title={this.props.title}
                    >
                        {this.props.title}
                    </div>
                </div>

                <div className={styles.typeCell}>
                    {typeLabel}
                </div>

                <div className={styles.createdCell}>
                    <FormattedDate
                        value={createdDate}
                        month="short"
                        day="numeric"
                    />
                    {', '}
                    <FormattedTime
                        value={createdDate}
                        hour="2-digit"
                        minute="2-digit"
                        hour12={false}
                    />
                </div>

                <div className={styles.sizeCell}>
                    <div className={styles.sizeValue}>
                        {formatBytes(this.totalSize)}
                    </div>
                    <div className={styles.sizeAssets}>
                        <FormattedMessage
                            defaultMessage="{n} assets"
                            // eslint-disable-next-line max-len
                            description="Describes how many assets (costumes and images) are in a restore point. {n} is replaced with a number like 406"
                            id="tw.restorePoints.assets"
                            values={{
                                n: assetCount
                            }}
                        />
                    </div>
                </div>

                <div className={styles.restorePointButtons}>
                    <button
                        type="button"
                        className={styles.restorePointButton}
                        onClick={this.handleClickLoad}
                        title={intl.formatMessage(messages.restore)}
                        aria-label={intl.formatMessage(messages.restore)}
                    >
                        <RotateCcw
                            aria-hidden="true"
                            size={17}
                            strokeWidth={1.75}
                        />
                    </button>

                    <button
                        type="button"
                        className={styles.restorePointButton}
                        onClick={this.handleClickExport}
                        title={intl.formatMessage(messages.export)}
                        aria-label={intl.formatMessage(messages.export)}
                        disabled={this.props.isExporting}
                    >
                        <Download
                            aria-hidden="true"
                            size={17}
                            strokeWidth={1.75}
                        />
                    </button>

                    <button
                        type="button"
                        className={classNames(styles.restorePointButton, styles.deleteButton)}
                        onClick={this.handleClickDelete}
                        title={intl.formatMessage(messages.delete)}
                        aria-label={intl.formatMessage(messages.delete)}
                        disabled={this.props.isExporting}
                    >
                        <Trash2
                            aria-hidden="true"
                            size={17}
                            strokeWidth={1.75}
                        />
                    </button>
                </div>
            </div>
        );
    }
}

RestorePoint.propTypes = {
    intl: intlShape,
    id: PropTypes.number.isRequired,
    title: PropTypes.string.isRequired,
    created: PropTypes.number.isRequired,
    type: PropTypes.number.isRequired,
    projectSize: PropTypes.number.isRequired,
    thumbnailSize: PropTypes.number.isRequired,
    assets: PropTypes.shape({}).isRequired, // Record<string, number>
    isExporting: PropTypes.bool.isRequired,
    onClickDelete: PropTypes.func.isRequired,
    onClickExport: PropTypes.func.isRequired,
    onClickLoad: PropTypes.func.isRequired
};

export default injectIntl(RestorePoint);
