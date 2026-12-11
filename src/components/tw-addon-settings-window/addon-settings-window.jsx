import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, injectIntl, intlShape} from 'react-intl';

import Modal from '../../containers/modal.jsx';

import styles from './addon-settings-window.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Addons',
        description: 'Title of the addon settings window',
        id: 'tw.menuBar.addons'
    }
});

const getAddonSettingsURL = () => {
    const path = process.env.ROUTING_STYLE === 'wildcard' ? 'addons' : 'addons.html';
    return `${process.env.ROOT}${path}`;
};

const AddonSettingsWindow = ({intl, onClose}) => (
    <Modal
        className={styles.modalContent}
        contentLabel={intl.formatMessage(messages.title)}
        id="addonSettingsWindow"
        minHeight={480}
        minWidth={720}
        onRequestClose={onClose}
    >
        <iframe
            className={styles.frame}
            src={getAddonSettingsURL()}
            title={intl.formatMessage(messages.title)}
        />
    </Modal>
);

AddonSettingsWindow.propTypes = {
    intl: intlShape,
    onClose: PropTypes.func
};

export default injectIntl(AddonSettingsWindow);
