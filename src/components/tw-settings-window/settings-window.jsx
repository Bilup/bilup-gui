import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';

import Modal from '../../containers/modal.jsx';
import {Theme} from '../../lib/themes/index.js';

import AdvancedSettings from './advanced-settings.jsx';
import ThemeSettings from './theme-settings.jsx';
import LanguageSettings from './language-settings.jsx';

import styles from './settings-window.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Settings',
        description: 'Title of the settings window',
        id: 'tw.settingsWindow.title'
    },
    language: {
        defaultMessage: 'Language',
        description: 'Settings window category for language options',
        id: 'tw.settingsWindow.language'
    },
    theme: {
        defaultMessage: 'Theme',
        description: 'Settings window category for theme options',
        id: 'tw.settingsWindow.theme'
    },
    advanced: {
        defaultMessage: 'Advanced',
        description: 'Settings window category for advanced options',
        id: 'tw.settingsWindow.advanced'
    }
});

const categories = [
    {id: 'language', message: messages.language},
    {id: 'theme', message: messages.theme},
    {id: 'advanced', message: messages.advanced}
];

class SettingsWindow extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            category: props.initialCategory || 'advanced'
        };
        this.handleCategoryClick = this.handleCategoryClick.bind(this);
    }
    handleCategoryClick (event) {
        this.setState({
            category: event.currentTarget.dataset.category
        });
    }
    render () {
        const {category} = this.state;
        return (
            <Modal
                className={styles.modalContent}
                contentLabel={this.props.intl.formatMessage(messages.title)}
                id="settingsWindow"
                onRequestClose={this.props.onClose}
            >
                <div className={styles.window}>
                    <nav className={styles.sidebar}>
                        {categories.map(item => (
                            <button
                                key={item.id}
                                className={classNames(styles.category, {
                                    [styles.active]: category === item.id
                                })}
                                data-category={item.id}
                                onClick={this.handleCategoryClick}
                            >
                                <FormattedMessage {...item.message} />
                            </button>
                        ))}
                    </nav>
                    <div className={styles.content}>
                        {category === 'language' && (
                            <LanguageSettings
                                currentLocale={this.props.currentLocale}
                                onChangeLanguage={this.props.onChangeLanguage}
                            />
                        )}
                        {category === 'theme' && (
                            <ThemeSettings
                                onChangeTheme={this.props.onChangeTheme}
                                theme={this.props.theme}
                            />
                        )}
                        {category === 'advanced' && (
                            <AdvancedSettings {...this.props} />
                        )}
                    </div>
                </div>
            </Modal>
        );
    }
}

SettingsWindow.propTypes = {
    intl: intlShape,
    onClose: PropTypes.func,
    initialCategory: PropTypes.oneOf(['language', 'theme', 'advanced']),
    currentLocale: PropTypes.string,
    onChangeLanguage: PropTypes.func,
    onChangeTheme: PropTypes.func,
    theme: PropTypes.instanceOf(Theme)
};

export default injectIntl(SettingsWindow);
