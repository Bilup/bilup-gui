import PropTypes from 'prop-types';
import React from 'react';
import {FormattedMessage} from 'react-intl';

import locales from '@turbowarp/scratch-l10n';
import Box from '../box/box.jsx';
import SUPPORTED_LOCALES from '../../lib/supported-locales.js';
import {SelectSetting} from './setting.jsx';

import styles from './settings.css';

const languageOptions = SUPPORTED_LOCALES.map(locale => ({
    value: locale,
    label: locales[locale].name
}));

const LanguageSettings = ({currentLocale, onChangeLanguage}) => (
    <Box className={styles.body}>
        <SelectSetting
            label={
                <FormattedMessage
                    defaultMessage="Language"
                    description="Label of the language dropdown in the settings window"
                    id="tw.settingsModal.language"
                />
            }
            options={languageOptions}
            value={currentLocale || 'en'}
            onChange={onChangeLanguage}
        />
    </Box>
);

LanguageSettings.propTypes = {
    currentLocale: PropTypes.string,
    onChangeLanguage: PropTypes.func
};

export default LanguageSettings;
