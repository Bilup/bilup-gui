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

import {ToggleSetting, SettingHeader} from './setting.jsx';

import darkModeIcon from '../menu-bar/tw-moon.svg';
import lightModeIcon from '../menu-bar/tw-sun.svg';
import blocksLightIcon from '../menu-bar/tw-blocks-three.svg';
import blocksHighContrastIcon from '../menu-bar/tw-blocks-high-contrast.svg';
import blocksDarkIcon from '../menu-bar/tw-blocks-dark.svg';
import accentRainbowIcon from '../menu-bar/tw-accent-rainbow.svg';

import styles from './settings-window.css';

const messages = defineMessages({
    appearance: {
        defaultMessage: 'Appearance',
        description: 'Settings window section for light or dark mode',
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

const iconImage = (src, size) => (
    <img
        src={src}
        draggable={false}
        width={size}
        height={size}
    />
);

const accentIcon = id => (
    id === ACCENT_RAINBOW ? (
        <img
            className={styles.accentSwatch}
            src={accentRainbowIcon}
            draggable={false}
            alt=""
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
    )
);

const ThemeSettings = ({onChangeTheme, theme}) => {
    const setGui = gui => onChangeTheme(theme.set('gui', gui));
    const setAccent = accent => onChangeTheme(theme.set('accent', accent));
    const setBlocks = blocks => onChangeTheme(theme.set('blocks', blocks));
    return (
        <div className={styles.pane}>
            <div className={styles.section}>
                <SettingHeader>
                    <FormattedMessage {...messages.appearance} />
                </SettingHeader>
                <div className={styles.optionList}>
                    {appearanceOptions.map(option => (
                        <ToggleSetting
                            key={option.id}
                            checked={theme.gui === option.id}
                            icon={iconImage(option.icon, 24)}
                            label={<FormattedMessage {...option.message} />}
                            // eslint-disable-next-line react/jsx-no-bind
                            onChange={() => setGui(option.id)}
                        />
                    ))}
                </div>
            </div>

            <div className={styles.section}>
                <SettingHeader>
                    <FormattedMessage
                        defaultMessage="Accent"
                        description="Label for the accent color settings"
                        id="tw.menuBar.accent"
                    />
                </SettingHeader>
                <div className={styles.optionList}>
                    {accentOptions.map(id => (
                        <ToggleSetting
                            key={id}
                            checked={theme.accent === id}
                            icon={accentIcon(id)}
                            label={<FormattedMessage {...accentMessages[id]} />}
                            // eslint-disable-next-line react/jsx-no-bind
                            onChange={() => setAccent(id)}
                        />
                    ))}
                </div>
            </div>

            <div className={styles.section}>
                <SettingHeader>
                    <FormattedMessage
                        defaultMessage="Block Colors"
                        description="Label for the block color settings"
                        id="tw.menuBar.blockColors"
                    />
                </SettingHeader>
                <div className={styles.optionList}>
                    {blockColorOptions.map(id => (
                        <ToggleSetting
                            key={id}
                            checked={theme.blocks === id}
                            icon={iconImage(blockColorIcons[id], 24)}
                            label={<FormattedMessage {...blockColorMessages[id]} />}
                            // eslint-disable-next-line react/jsx-no-bind
                            onChange={() => setBlocks(id)}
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
