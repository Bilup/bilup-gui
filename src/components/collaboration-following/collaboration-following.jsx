import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';
import {EyeOff} from 'lucide-react';

import styles from './collaboration-following.css';

const CollaborationFollowing = ({username, onStop}) => (
    <div className={styles.banner}>
        <span>
            <FormattedMessage
                defaultMessage="Following {username}"
                description="Banner shown while following another collaborator's cursor"
                id="tw.collaboration.followingUser"
                values={{username}}
            />
        </span>
        <button
            className={styles.stopButton}
            type="button"
            onClick={onStop}
        >
            <EyeOff size={14} />
            <FormattedMessage
                defaultMessage="Stop following"
                description="Button that stops following a collaborator"
                id="tw.collaboration.stopFollowing"
            />
        </button>
    </div>
);

CollaborationFollowing.propTypes = {
    username: PropTypes.string,
    onStop: PropTypes.func
};

CollaborationFollowing.defaultProps = {
    username: '',
    onStop: () => {}
};

export default CollaborationFollowing;
