import {defineMessages, FormattedMessage, intlShape, injectIntl} from 'react-intl';
import PropTypes from 'prop-types';
import React from 'react';
import {ChevronDown, Plus, RefreshCw, Trash2} from 'lucide-react';
import classNames from 'classnames';
import Modal from '../../containers/modal.jsx';
import RestorePoint from './restore-point.jsx';
import styles from './restore-point-modal.css';
import {formatBytes} from '../../lib/tw-bytes-utils';

const messages = defineMessages({
    title: {
        defaultMessage: 'Restore Points',
        description: 'Title of restore point management modal',
        id: 'tw.restorePoints.title'
    },
    never: {
        defaultMessage: 'never',
        id: 'tw.restorePoints.never',
        description: 'Part of restore point modal. Appears as dropdown in context "Restore points are created [never]"'
    },
    oneMinute: {
        defaultMessage: 'every minute',
        id: 'tw.restorePoints.1minute',
        // eslint-disable-next-line max-len
        description: 'Part of restore point modal. Appears as dropdown in context "Restore points are created [every minute]"'
    },
    minutes: {
        defaultMessage: 'every {n} minutes',
        id: 'tw.restorePoints.minutes',
        // eslint-disable-next-line max-len
        description: 'Part of restore point modal. Appears as dropdown in context "Restore points are created [every 5 minutes]". {n} will be replaced with a number greater than 1.'
    },
    refresh: {
        defaultMessage: 'Refresh',
        description: 'Button in restore point modal that reloads the list of restore points',
        id: 'tw.restorePoints.refresh'
    },
    intervalAria: {
        defaultMessage: 'Restore point interval',
        description: 'Accessible label for the dropdown that controls how often automatic restore points are created',
        id: 'tw.restorePoints.intervalAria'
    }
});

const MINUTE = 1000 * 60;
const INTERVAL_OPTIONS = [
    MINUTE * 1,
    MINUTE * 5,
    MINUTE * 10,
    MINUTE * 15,
    MINUTE * 30,
    -1
];
const IntervalSelector = props => (
    <div className={styles.intervalSelectWrapper}>
        <select
            className={styles.intervalSelect}
            value={props.value}
            onChange={props.onChange}
            aria-label={props.intl.formatMessage(messages.intervalAria)}
        >
            {INTERVAL_OPTIONS.map(interval => (
                <option
                    key={interval}
                    value={interval}
                >
                    {interval < 0 ? (
                        props.intl.formatMessage(messages.never)
                    ) : interval === MINUTE ? (
                        props.intl.formatMessage(messages.oneMinute)
                    ) : (
                        props.intl.formatMessage(messages.minutes, {
                            n: Math.round(interval / MINUTE)
                        })
                    )}
                </option>
            ))}
            {!INTERVAL_OPTIONS.includes(props.value) && (
                // This should never happen unless someone manually edits their storage, so we
                // don't need to worry about making this work good.
                <option value={props.value}>
                    {`every ${props.value}ms`}
                </option>
            )}
        </select>
        <ChevronDown
            aria-hidden="true"
            className={styles.selectIcon}
            size={16}
            strokeWidth={2}
        />
    </div>
);
IntervalSelector.propTypes = {
    intl: intlShape,
    value: PropTypes.number.isRequired,
    onChange: PropTypes.func.isRequired
};

const RestorePointModal = props => {
    const hasRestorePoints = props.restorePoints.length > 0;
    return (
        <Modal
            className={styles.modalContent}
            headerClassName={styles.windowHeader}
            onRequestClose={props.onClose}
            contentLabel={props.intl.formatMessage(messages.title)}
            id="restorePointModal"
        >
            <div className={styles.body}>
                <div className={styles.autoSave}>
                    <div>
                        <div className={styles.autoSaveTitle}>
                            <FormattedMessage
                                defaultMessage="Automatic restore points"
                                description="Title of the automatic restore point settings in the restore point modal"
                                id="tw.restorePoints.autoTitle"
                            />
                        </div>
                        <div className={styles.autoSaveHint}>
                            <FormattedMessage
                                defaultMessage="Local recovery snapshots. Keep separate backups as well."
                                description="Hint below the automatic restore point settings"
                                id="tw.restorePoints.localSnapshots"
                            />
                        </div>
                    </div>
                    <IntervalSelector
                        intl={props.intl}
                        value={props.interval}
                        onChange={props.onChangeInterval}
                    />
                </div>

                {props.interval < 0 && (
                    <div className={styles.disabled}>
                        <FormattedMessage
                            defaultMessage="Disabling restore points is dangerous."
                            // eslint-disable-next-line max-len
                            description="Warning that appears in restore point modal when the user has disabled restore points."
                            id="tw.restorePoints.off"
                        />
                    </div>
                )}

                <div className={styles.sectionHeader}>
                    <div>
                        <div className={styles.sectionTitle}>
                            <FormattedMessage
                                defaultMessage="Saved versions"
                                description="Title of the list of saved restore points"
                                id="tw.restorePoints.savedVersions"
                            />
                        </div>
                        <div className={styles.sectionMeta}>
                            <FormattedMessage
                                defaultMessage="{count} restore points · {size}"
                                description="Summary of the saved restore points, shown below the section title"
                                id="tw.restorePoints.summary"
                                values={{
                                    count: props.restorePoints.length,
                                    size: formatBytes(props.totalSize)
                                }}
                            />
                        </div>
                    </div>
                    <div className={styles.sectionActions}>
                        <button
                            type="button"
                            className={classNames(styles.iconButton, {
                                [styles.spinning]: props.isLoading
                            })}
                            onClick={props.onClickRefresh}
                            disabled={props.isLoading}
                            aria-label={props.intl.formatMessage(messages.refresh)}
                            title={props.intl.formatMessage(messages.refresh)}
                        >
                            <RefreshCw
                                aria-hidden="true"
                                size={17}
                                strokeWidth={1.9}
                            />
                        </button>
                        <button
                            type="button"
                            className={styles.createButton}
                            onClick={props.onClickCreate}
                            disabled={props.isLoading}
                        >
                            <Plus
                                aria-hidden="true"
                                size={15}
                                strokeWidth={2.4}
                            />
                            <FormattedMessage
                                defaultMessage="Create"
                                description="Button that creates a manual restore point"
                                id="tw.restorePoints.create"
                            />
                        </button>
                    </div>
                </div>

                <div className={styles.table}>
                    <div className={styles.tableHead}>
                        <div className={styles.headCell}>
                            <FormattedMessage
                                defaultMessage="Project"
                                description="Column header for the project name in the restore point table"
                                id="tw.restorePoints.columnProject"
                            />
                        </div>
                        <div className={classNames(styles.headCell, styles.typeCell)}>
                            <FormattedMessage
                                defaultMessage="Type"
                                description="Column header for the restore point type (automatic or manual)"
                                id="tw.restorePoints.columnType"
                            />
                        </div>
                        <div className={classNames(styles.headCell, styles.createdCell)}>
                            <FormattedMessage
                                defaultMessage="Created"
                                description="Column header for when a restore point was created"
                                id="tw.restorePoints.columnCreated"
                            />
                        </div>
                        <div className={styles.headCell}>
                            <FormattedMessage
                                defaultMessage="Size"
                                description="Column header for the disk size of a restore point"
                                id="tw.restorePoints.columnSize"
                            />
                        </div>
                        <div className={styles.headCell} />
                    </div>
                    <div className={styles.tableBody}>
                        {props.error ? (
                            <div className={styles.error}>
                                <div>
                                    <FormattedMessage
                                        // eslint-disable-next-line max-len
                                        defaultMessage="Restore points are not available due to an error:"
                                        description="Error shown when restore points cannot be loaded"
                                        id="tw.restorePoints.unavailable"
                                    />
                                </div>
                                <div className={styles.errorMessage}>
                                    {props.error}
                                </div>
                            </div>
                        ) : hasRestorePoints ? (
                            props.restorePoints.map(restorePoint => (
                                <RestorePoint
                                    key={restorePoint.id}
                                    onClickDelete={props.onClickDelete}
                                    onClickExport={props.onClickExport}
                                    onClickLoad={props.onClickLoad}
                                    isExporting={props.isExporting(restorePoint.id)}
                                    {...restorePoint}
                                />
                            ))
                        ) : props.isLoading ? (
                            <div className={styles.stateMessage}>
                                <FormattedMessage
                                    defaultMessage="Loading..."
                                    description="Loading message in restore point manager"
                                    id="tw.restorePoints.loading"
                                />
                            </div>
                        ) : (
                            <div className={styles.stateMessage}>
                                <FormattedMessage
                                    defaultMessage="No restore points found."
                                    description="Message that appears when no restore points exist yet"
                                    id="tw.restorePoints.empty"
                                />
                            </div>
                        )}
                    </div>
                </div>

                <div className={styles.footer}>
                    <div className={styles.footerNote}>
                        <FormattedMessage
                            // eslint-disable-next-line max-len
                            defaultMessage="Costumes or sounds used by multiple restore points are only stored once."
                            // eslint-disable-next-line max-len
                            description="Part of the restore point modal that explains why the total storage used is less than may be expected."
                            id="tw.restorePoints.size2"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={props.onClickDeleteAll}
                        className={styles.deleteAllButton}
                        disabled={props.isLoading || !hasRestorePoints}
                    >
                        <Trash2
                            aria-hidden="true"
                            size={14}
                            strokeWidth={1.8}
                        />
                        <FormattedMessage
                            defaultMessage="Delete All"
                            description="Button to delete all restore points"
                            id="tw.restorePoints.deleteAll"
                        />
                    </button>
                </div>
            </div>
        </Modal>
    );
};

RestorePointModal.propTypes = {
    intl: intlShape,
    interval: PropTypes.number.isRequired,
    onChangeInterval: PropTypes.func.isRequired,
    onClose: PropTypes.func.isRequired,
    onClickCreate: PropTypes.func.isRequired,
    onClickDelete: PropTypes.func.isRequired,
    onClickDeleteAll: PropTypes.func.isRequired,
    onClickExport: PropTypes.func.isRequired,
    onClickLoad: PropTypes.func.isRequired,
    onClickRefresh: PropTypes.func.isRequired,
    isExporting: PropTypes.func.isRequired,
    isLoading: PropTypes.bool.isRequired,
    totalSize: PropTypes.number.isRequired,
    restorePoints: PropTypes.arrayOf(PropTypes.shape({})),
    error: PropTypes.string
};

export default injectIntl(RestorePointModal);
