import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';
import {Lock} from 'lucide-react';

import styles from './collaboration-edit-lock.css';

const CollaborationEditLock = ({
    ownerName,
    resourceType,
    isOwner,
    otherUsers,
    onGrant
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
                {otherUsers.length > 0 ? (
                    <div className={styles.lockActions}>
                        {otherUsers.map(user => (
                            <button
                                className={styles.handoffButton}
                                key={user.id}
                                type="button"
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={() => onGrant(user.id)}
                            >
                                <FormattedMessage
                                    defaultMessage="Give to {username}"
                                    description="Button that hands costume or sound editing rights to a collaborator"
                                    id="tw.collaboration.giveEditingRightsTo"
                                    values={{username: user.username}}
                                />
                            </button>
                        ))}
                    </div>
                ) : null}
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
            </div>
        </div>
    );
};

CollaborationEditLock.propTypes = {
    ownerName: PropTypes.string,
    resourceType: PropTypes.oneOf(['costume', 'sound']),
    isOwner: PropTypes.bool,
    otherUsers: PropTypes.array,
    onGrant: PropTypes.func
};

CollaborationEditLock.defaultProps = {
    ownerName: '',
    resourceType: 'costume',
    isOwner: false,
    otherUsers: [],
    onGrant: () => {}
};

export default CollaborationEditLock;
