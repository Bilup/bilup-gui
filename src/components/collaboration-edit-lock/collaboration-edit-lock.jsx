import PropTypes from 'prop-types';
import React from 'react';

import styles from './collaboration-edit-lock.css';

// The editing notice itself is a persistent toast (see toast.js). This
// component only provides the transparent interaction blocker for viewers.
const CollaborationEditLock = ({isOwner}) => {
    if (isOwner) return null;
    return <div className={styles.overlay} />;
};

CollaborationEditLock.propTypes = {
    isOwner: PropTypes.bool
};

CollaborationEditLock.defaultProps = {
    isOwner: false
};

export default CollaborationEditLock;
