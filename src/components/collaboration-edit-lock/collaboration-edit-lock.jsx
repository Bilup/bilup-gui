import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';
import {Lock} from 'lucide-react';

import styles from './collaboration-edit-lock.css';

const CollaborationEditLock = ({ownerName, resourceType}) => (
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
                        'Only one person can edit a costume or sound at a time. ' +
                        'Ask them to hand over editing rights, or choose another item.'
                    }
                    description="Explanation shown when a costume or sound is locked by another collaborator"
                    id="tw.collaboration.editLockHint"
                />
            </div>
        </div>
    </div>
);

CollaborationEditLock.propTypes = {
    ownerName: PropTypes.string,
    resourceType: PropTypes.oneOf(['costume', 'sound'])
};

CollaborationEditLock.defaultProps = {
    ownerName: '',
    resourceType: 'costume'
};

export default CollaborationEditLock;
