import PropTypes from 'prop-types';
import React from 'react';

import locales from '@turbowarp/scratch-l10n';
import SUPPORTED_LOCALES from '../../lib/supported-locales.js';
import {ToggleSetting} from './setting.jsx';

import styles from './settings-window.css';

const LanguageSettings = ({currentLocale, onChangeLanguage}) => (
    <div className={styles.pane}>
        <div className={styles.optionList}>
            {SUPPORTED_LOCALES.map(locale => (
                <ToggleSetting
                    key={locale}
                    checked={currentLocale === locale}
                    label={locales[locale].name}
                    // eslint-disable-next-line react/jsx-no-bind
                    onChange={() => onChangeLanguage(locale)}
                />
            ))}
        </div>
    </div>
);

LanguageSettings.propTypes = {
    currentLocale: PropTypes.string,
    onChangeLanguage: PropTypes.func
};

export default LanguageSettings;
