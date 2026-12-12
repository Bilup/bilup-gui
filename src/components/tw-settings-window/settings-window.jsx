import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';
import {
    ChevronDown, ChevronRight, Globe, MessageSquare,
    Monitor, Palette, Search, SlidersHorizontal
} from 'lucide-react';

import Modal from '../../containers/modal.jsx';
import {FEEDBACK_URL} from '../../lib/brand.js';
import {Theme} from '../../lib/themes/index.js';

import AdvancedSettings from './advanced-settings.jsx';
import ThemeSettings from './theme-settings.jsx';
import LanguageSettings from './language-settings.jsx';
import DesktopSettings from './desktop-settings.jsx';
import getSearchIndex from './search-index.js';

import styles from './settings-window.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Settings',
        description: 'Title of the settings window',
        id: 'tw.settingsModal.title'
    },
    search: {
        defaultMessage: 'Search settings',
        description: 'Placeholder of the settings window search field',
        id: 'tw.settingsWindow.search'
    },
    general: {
        defaultMessage: 'General',
        description: 'Settings window sidebar group for general settings',
        id: 'tw.settingsWindow.general'
    },
    language: {
        defaultMessage: 'Language',
        description: 'Settings window category for language options',
        id: 'tw.settingsModal.language'
    },
    theme: {
        defaultMessage: 'Theme',
        description: 'Settings window category for theme options',
        id: 'tw.settingsWindow.theme'
    },
    advanced: {
        defaultMessage: 'Advanced',
        description: 'Settings window category for advanced options',
        id: 'tw.menuBar.advanced'
    },
    desktop: {
        defaultMessage: 'Desktop Settings',
        description: 'Settings window category for the desktop app settings',
        id: 'tw.menuBar.desktopSettings'
    },
    feedback: {
        defaultMessage: 'Feedback & Bugs',
        description: 'Link in the settings window that opens the feedback page',
        id: 'tw.feedback'
    }
});

const categoryItems = {
    language: {message: messages.language, icon: Globe},
    theme: {message: messages.theme, icon: Palette},
    advanced: {message: messages.advanced, icon: SlidersHorizontal},
    desktop: {message: messages.desktop, icon: Monitor}
};

const groups = [
    {id: 'general', message: messages.general, categories: ['language', 'theme', 'advanced']}
];

class SettingsWindow extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            category: props.initialCategory || 'advanced',
            query: '',
            collapsed: {}
        };
        this.handleCategoryClick = this.handleCategoryClick.bind(this);
        this.handleGroupToggle = this.handleGroupToggle.bind(this);
        this.handleSearchChange = this.handleSearchChange.bind(this);
    }
    handleCategoryClick (event) {
        this.setState({
            category: event.currentTarget.dataset.category
        });
    }
    handleGroupToggle (event) {
        const group = event.currentTarget.dataset.group;
        this.setState(prevState => ({
            collapsed: {
                ...prevState.collapsed,
                [group]: !prevState.collapsed[group]
            }
        }));
    }
    handleSearchChange (event) {
        this.setState({
            query: event.target.value
        });
    }
    render () {
        const {category, query} = this.state;
        const {intl} = this.props;
        const allCategories = categoryItems;
        let visibleGroups = groups;
        if (this.props.onClickDesktopSettings) {
            visibleGroups = groups.map(group => (
                group.id === 'general' ? {
                    ...group,
                    categories: group.categories.concat('desktop')
                } : group
            ));
        }
        const normalizedQuery = query.trim().toLowerCase();
        const searchIndex = getSearchIndex(intl);
        const filteredGroups = visibleGroups.map(group => ({
            ...group,
            categories: group.categories.filter(id => {
                if (!normalizedQuery) {
                    return true;
                }
                const label = allCategories[id].message;
                const labels = [intl.formatMessage(label), label.defaultMessage || ''];
                if (labels.some(text => text.toLowerCase().includes(normalizedQuery))) {
                    return true;
                }
                return (searchIndex[id] || '').includes(normalizedQuery);
            })
        })).filter(group => group.categories.length > 0);
        return (
            <Modal
                className={styles.modalContent}
                contentLabel={intl.formatMessage(messages.title)}
                id="settingsWindow"
                minHeight={420}
                minWidth={640}
                onRequestClose={this.props.onClose}
            >
                <div className={styles.window}>
                    <nav className={styles.sidebar}>
                        <div className={styles.search}>
                            <Search
                                aria-hidden="true"
                                className={styles.searchIcon}
                                size={16}
                            />
                            <input
                                className={styles.searchInput}
                                placeholder={intl.formatMessage(messages.search)}
                                type="text"
                                value={query}
                                onChange={this.handleSearchChange}
                            />
                        </div>
                        <div className={styles.groups}>
                            {filteredGroups.map(group => {
                                const open = normalizedQuery ? true : !this.state.collapsed[group.id];
                                return (
                                    <div
                                        className={styles.group}
                                        key={group.id}
                                    >
                                        <button
                                            className={styles.groupHeader}
                                            data-group={group.id}
                                            onClick={this.handleGroupToggle}
                                            type="button"
                                        >
                                            {open ? (
                                                <ChevronDown
                                                    aria-hidden="true"
                                                    size={14}
                                                />
                                            ) : (
                                                <ChevronRight
                                                    aria-hidden="true"
                                                    size={14}
                                                />
                                            )}
                                            <FormattedMessage {...group.message} />
                                        </button>
                                        {open && (
                                            <div className={styles.groupItems}>
                                                {group.categories.map(id => {
                                                    const ItemIcon = allCategories[id].icon;
                                                    return (
                                                        <button
                                                            className={classNames(styles.category, {
                                                                [styles.active]: category === id
                                                            })}
                                                            data-category={id}
                                                            key={id}
                                                            onClick={this.handleCategoryClick}
                                                            type="button"
                                                        >
                                                            <ItemIcon
                                                                aria-hidden="true"
                                                                className={styles.categoryIcon}
                                                                size={16}
                                                            />
                                                            <FormattedMessage {...allCategories[id].message} />
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                        <a
                            className={styles.feedback}
                            href={FEEDBACK_URL}
                            rel="noopener noreferrer"
                            target="_blank"
                        >
                            <MessageSquare
                                aria-hidden="true"
                                className={styles.categoryIcon}
                                size={16}
                            />
                            <FormattedMessage {...messages.feedback} />
                        </a>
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
                        {category === 'desktop' && (
                            <DesktopSettings
                                onOpenDesktopSettings={this.props.onClickDesktopSettings}
                            />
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
    onClickDesktopSettings: PropTypes.func,
    theme: PropTypes.instanceOf(Theme)
};

export default injectIntl(SettingsWindow);
