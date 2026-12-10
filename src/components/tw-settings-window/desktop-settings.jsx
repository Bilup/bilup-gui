import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import Box from '../box/box.jsx';

import styles from './settings.css';

const DesktopSettings = ({onOpenDesktopSettings}) => (
    <Box className={styles.body}>
        <button
            className={styles.button}
            type="button"
            onClick={onOpenDesktopSettings}
        >
            <FormattedMessage
                defaultMessage="Desktop Settings"
                description="Button that opens the desktop app settings"
                id="tw.menuBar.desktopSettings"
            />
        </button>
    </Box>
);

DesktopSettings.propTypes = {
    onOpenDesktopSettings: PropTypes.func
};

export default DesktopSettings;
