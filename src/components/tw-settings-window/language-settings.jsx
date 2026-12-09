import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import locales from '@turbowarp/scratch-l10n';
import SUPPORTED_LOCALES from '../../lib/supported-locales.js';

import styles from './settings-window.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Language',
        description: 'Settings window language category title',
        id: 'tw.settingsWindow.languageTitle'
    },
    description: {
        defaultMessage: 'Choose the language used by the editor.',
        description: 'Settings window language category description',
        id: 'tw.settingsWindow.languageDescription'
    }
});

const LanguageOption = ({locale, name, selected, onSelect}) => (
    <button
        className={classNames(styles.option, {
            [styles.selected]: selected
        })}
        // eslint-disable-next-line react/jsx-no-bind
        onClick={() => onSelect(locale)}
    >
        <span className={styles.optionLabel}>{name}</span>
        {selected ? <span className={styles.optionCheck}>{'✓'}</span> : null}
    </button>
);

LanguageOption.propTypes = {
    locale: PropTypes.string,
    name: PropTypes.string,
    selected: PropTypes.bool,
    onSelect: PropTypes.func
};

const LanguageSettings = ({currentLocale, onChangeLanguage}) => (
    <div className={styles.pane}>
        <h2 className={styles.paneTitle}>
            <FormattedMessage {...messages.title} />
        </h2>
        <p className={styles.paneDescription}>
            <FormattedMessage {...messages.description} />
        </p>
        <div className={styles.optionList}>
            {SUPPORTED_LOCALES.map(locale => (
                <LanguageOption
                    key={locale}
                    locale={locale}
                    name={locales[locale].name}
                    selected={currentLocale === locale}
                    onSelect={onChangeLanguage}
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
