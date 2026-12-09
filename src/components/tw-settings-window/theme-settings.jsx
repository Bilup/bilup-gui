import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import {
    ACCENT_BLUE,
    ACCENT_MAP,
    ACCENT_PURPLE,
    ACCENT_RAINBOW,
    ACCENT_RED,
    BLOCKS_DARK,
    BLOCKS_HIGH_CONTRAST,
    BLOCKS_THREE,
    GUI_DARK,
    GUI_LIGHT,
    Theme
} from '../../lib/themes/index.js';

import darkModeIcon from '../menu-bar/tw-moon.svg';
import lightModeIcon from '../menu-bar/tw-sun.svg';
import blocksLightIcon from '../menu-bar/tw-blocks-three.svg';
import blocksHighContrastIcon from '../menu-bar/tw-blocks-high-contrast.svg';
import blocksDarkIcon from '../menu-bar/tw-blocks-dark.svg';
import accentRainbowIcon from '../menu-bar/tw-accent-rainbow.svg';

import styles from './settings-window.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Theme',
        description: 'Settings window theme category title',
        id: 'tw.settingsWindow.themeTitle'
    },
    appearance: {
        defaultMessage: 'Appearance',
        description: 'Settings window theme section for light or dark mode',
        id: 'tw.settingsWindow.appearance'
    },
    light: {
        defaultMessage: 'Light',
        description: 'Light appearance option',
        id: 'tw.settingsWindow.light'
    },
    dark: {
        defaultMessage: 'Dark',
        description: 'Dark appearance option',
        id: 'tw.settingsWindow.dark'
    },
    accent: {
        defaultMessage: 'Accent Color',
        description: 'Settings window theme section for the accent color',
        id: 'tw.settingsWindow.accent'
    },
    blockColors: {
        defaultMessage: 'Block Colors',
        description: 'Settings window theme section for block colors',
        id: 'tw.settingsWindow.blockColors'
    }
});

const accentMessages = defineMessages({
    [ACCENT_RED]: {
        defaultMessage: 'Red',
        description: 'Name of the red accent color scheme',
        id: 'tw.accent.red'
    },
    [ACCENT_PURPLE]: {
        defaultMessage: 'Purple',
        description: 'Name of the purple accent color scheme',
        id: 'tw.accent.purple'
    },
    [ACCENT_BLUE]: {
        defaultMessage: 'Blue',
        description: 'Name of the blue accent color scheme',
        id: 'tw.accent.blue'
    },
    [ACCENT_RAINBOW]: {
        defaultMessage: 'Rainbow',
        description: 'Name of the rainbow accent color scheme',
        id: 'tw.accent.rainbow'
    }
});

const blockColorMessages = defineMessages({
    [BLOCKS_THREE]: {
        defaultMessage: 'Original',
        description: 'Name of normal Scratch block colors',
        id: 'tw.blockColors.three'
    },
    [BLOCKS_HIGH_CONTRAST]: {
        defaultMessage: 'High Contrast',
        description: 'Name of the high contrast block colors',
        id: 'tw.blockColors.highContrast'
    },
    [BLOCKS_DARK]: {
        defaultMessage: 'Dark',
        description: 'Name of the dark block colors',
        id: 'tw.blockColors.dark'
    }
});

const blockColorIcons = {
    [BLOCKS_THREE]: blocksLightIcon,
    [BLOCKS_HIGH_CONTRAST]: blocksHighContrastIcon,
    [BLOCKS_DARK]: blocksDarkIcon
};

const appearanceOptions = [
    {id: GUI_LIGHT, icon: lightModeIcon, message: messages.light},
    {id: GUI_DARK, icon: darkModeIcon, message: messages.dark}
];

const accentOptions = [ACCENT_RED, ACCENT_PURPLE, ACCENT_BLUE, ACCENT_RAINBOW];
const blockColorOptions = [BLOCKS_THREE, BLOCKS_HIGH_CONTRAST, BLOCKS_DARK];

const AppearanceOption = ({id, icon, message, selected, onSelect}) => (
    <button
        className={classNames(styles.option, {
            [styles.selected]: selected
        })}
        // eslint-disable-next-line react/jsx-no-bind
        onClick={() => onSelect(id)}
    >
        <img
            className={styles.optionIcon}
            src={icon}
            draggable={false}
            width={24}
            height={24}
        />
        <span className={styles.optionLabel}>
            <FormattedMessage {...message} />
        </span>
        {selected ? <span className={styles.optionCheck}>{'✓'}</span> : null}
    </button>
);

AppearanceOption.propTypes = {
    id: PropTypes.string,
    icon: PropTypes.string,
    message: PropTypes.object,
    selected: PropTypes.bool,
    onSelect: PropTypes.func
};

const AccentOption = ({id, selected, onSelect}) => (
    <button
        className={classNames(styles.accentOption, {
            [styles.selected]: selected
        })}
        // eslint-disable-next-line react/jsx-no-bind
        onClick={() => onSelect(id)}
    >
        {id === ACCENT_RAINBOW ? (
            <img
                className={styles.accentSwatch}
                src={accentRainbowIcon}
                draggable={false}
            />
        ) : (
            <span
                className={styles.accentSwatch}
                style={{
                    // Don't evaluate var(...) with the values currently applied.
                    backgroundColor: ACCENT_MAP[id].guiColors['looks-secondary'],
                    backgroundImage: ACCENT_MAP[id].guiColors['menu-bar-background-image']
                }}
            />
        )}
        <span className={styles.accentLabel}>
            <FormattedMessage {...accentMessages[id]} />
        </span>
    </button>
);

AccentOption.propTypes = {
    id: PropTypes.string,
    selected: PropTypes.bool,
    onSelect: PropTypes.func
};

const BlockColorOption = ({id, selected, onSelect}) => (
    <button
        className={classNames(styles.option, {
            [styles.selected]: selected
        })}
        // eslint-disable-next-line react/jsx-no-bind
        onClick={() => onSelect(id)}
    >
        <img
            className={styles.optionIcon}
            src={blockColorIcons[id]}
            draggable={false}
            width={24}
        />
        <span className={styles.optionLabel}>
            <FormattedMessage {...blockColorMessages[id]} />
        </span>
        {selected ? <span className={styles.optionCheck}>{'✓'}</span> : null}
    </button>
);

BlockColorOption.propTypes = {
    id: PropTypes.string,
    selected: PropTypes.bool,
    onSelect: PropTypes.func
};

const ThemeSettings = ({onChangeTheme, theme}) => {
    const handleGuiChange = gui => onChangeTheme(theme.set('gui', gui));
    const handleAccentChange = accent => onChangeTheme(theme.set('accent', accent));
    const handleBlocksChange = blocks => onChangeTheme(theme.set('blocks', blocks));
    return (
        <div className={styles.pane}>
            <h2 className={styles.paneTitle}>
                <FormattedMessage {...messages.title} />
            </h2>

            <div className={styles.section}>
                <h3 className={styles.sectionTitle}>
                    <FormattedMessage {...messages.appearance} />
                </h3>
                <div className={styles.optionList}>
                    {appearanceOptions.map(option => (
                        <AppearanceOption
                            key={option.id}
                            id={option.id}
                            icon={option.icon}
                            message={option.message}
                            selected={theme.gui === option.id}
                            // eslint-disable-next-line react/jsx-no-bind
                            onSelect={handleGuiChange}
                        />
                    ))}
                </div>
            </div>

            <div className={styles.section}>
                <h3 className={styles.sectionTitle}>
                    <FormattedMessage {...messages.accent} />
                </h3>
                <div className={styles.accentRow}>
                    {accentOptions.map(id => (
                        <AccentOption
                            key={id}
                            id={id}
                            selected={theme.accent === id}
                            // eslint-disable-next-line react/jsx-no-bind
                            onSelect={handleAccentChange}
                        />
                    ))}
                </div>
            </div>

            <div className={styles.section}>
                <h3 className={styles.sectionTitle}>
                    <FormattedMessage {...messages.blockColors} />
                </h3>
                <div className={styles.optionList}>
                    {blockColorOptions.map(id => (
                        <BlockColorOption
                            key={id}
                            id={id}
                            selected={theme.blocks === id}
                            // eslint-disable-next-line react/jsx-no-bind
                            onSelect={handleBlocksChange}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};

ThemeSettings.propTypes = {
    onChangeTheme: PropTypes.func,
    theme: PropTypes.instanceOf(Theme)
};

export default ThemeSettings;
