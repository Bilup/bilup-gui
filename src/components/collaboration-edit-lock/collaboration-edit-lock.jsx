import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';
import {Lock} from 'lucide-react';

import styles from './collaboration-edit-lock.css';

const CollaborationEditLock = ({
    ownerName,
    resourceType,
    isOwner,
    onRequest,
    requestPending
}) => {
    if (isOwner) {
        return (
            <div className={styles.ownerCard}>
                <div className={styles.ownerTitle}>
                    <Lock size={16} />
                    {resourceType === 'sound' ? (
                        <FormattedMessage
                            defaultMessage="You are editing this sound"
                            description="Card shown to the member that currently owns the sound editing lock"
                            id="tw.collaboration.editOwnerSound"
                        />
                    ) : (
                        <FormattedMessage
                            defaultMessage="You are editing this costume"
                            description="Card shown to the member that currently owns the costume editing lock"
                            id="tw.collaboration.editOwnerCostume"
                        />
                    )}
                </div>
            </div>
        );
    }
    return (
        <div className={styles.overlay}>
            <div className={styles.card}>
                <Lock size={22} />
                <div className={styles.title}>
                    {resourceType === 'sound' ? (
                        <FormattedMessage
                            defaultMessage="{ownerName} is editing this sound"
                            description="Persistent message when another collaborator is editing the same sound"
                            id="tw.collaboration.editLockedBySound"
                            values={{ownerName: ownerName || 'Another collaborator'}}
                        />
                    ) : (
                        <FormattedMessage
                            defaultMessage="{ownerName} is editing this costume"
                            description="Persistent message when another collaborator is editing the same costume"
                            id="tw.collaboration.editLockedByCostume"
                            values={{ownerName: ownerName || 'Another collaborator'}}
                        />
                    )}
                </div>
                <div className={styles.hint}>
                    <FormattedMessage
                        defaultMessage={
                            'You can view this item, but only the current editor can change it. ' +
                            'Ask them to hand over editing rights.'
                        }
                        description="Explanation shown when a costume or sound is locked by another collaborator"
                        id="tw.collaboration.editLockHint"
                    />
                </div>
                <button
                    className={styles.requestButton}
                    disabled={requestPending}
                    type="button"
                    onClick={onRequest}
                >
                    {requestPending ? (
                        <FormattedMessage
                            defaultMessage="Waiting for reply…"
                            description="Status while waiting for an editing-rights request"
                            id="tw.collaboration.transferRequesting"
                        />
                    ) : (
                        <FormattedMessage
                            defaultMessage="Request edit"
                            description="Button that asks the current editor for editing rights"
                            id="tw.collaboration.transferRequest"
                        />
                    )}
                </button>
            </div>
        </div>
    );
};

CollaborationEditLock.propTypes = {
    ownerName: PropTypes.string,
    resourceType: PropTypes.oneOf(['costume', 'sound']),
    isOwner: PropTypes.bool,
    onRequest: PropTypes.func,
    requestPending: PropTypes.bool
};

CollaborationEditLock.defaultProps = {
    ownerName: '',
    resourceType: 'costume',
    isOwner: false,
    onRequest: () => {},
    requestPending: false
};

export default CollaborationEditLock;
