import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage} from 'react-intl';

import {
    ACCENT_BLUE,
    ACCENT_MAP,
    ACCENT_PURPLE,
    ACCENT_RAINBOW,
    ACCENT_RED,
    ACCENT_TEAL,
    BLOCKS_DARK,
    BLOCKS_HIGH_CONTRAST,
    BLOCKS_THREE,
    GUI_DARK,
    GUI_LIGHT,
    Theme
} from '../../lib/themes/index.js';

import Box from '../box/box.jsx';
import {SelectSetting} from './setting.jsx';

import darkModeIcon from '../menu-bar/tw-moon.svg';
import lightModeIcon from '../menu-bar/tw-sun.svg';
import blocksLightIcon from '../menu-bar/tw-blocks-three.svg';
import blocksHighContrastIcon from '../menu-bar/tw-blocks-high-contrast.svg';
import blocksDarkIcon from '../menu-bar/tw-blocks-dark.svg';
import accentRainbowIcon from '../menu-bar/tw-accent-rainbow.svg';

import styles from './settings.css';

const messages = defineMessages({
    appearance: {
        defaultMessage: 'Appearance',
        description: 'Label of the light/dark appearance dropdown',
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
    [ACCENT_TEAL]: {
        defaultMessage: 'Teal',
        description: 'Name of the teal accent color scheme',
        id: 'tw.accent.teal'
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

const iconImage = (src, size) => (
    <img
        src={src}
        draggable={false}
        width={size}
        height={size}
        alt=""
    />
);

// Masked with the icon shape so it takes the color of the surrounding text,
// which keeps it visible in both light and dark appearances.
const appearanceIcon = src => (
    <span
        className={styles.appearanceIcon}
        style={{
            WebkitMaskImage: `url(${src})`,
            maskImage: `url(${src})`
        }}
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

const blockColorIcons = {
    [BLOCKS_THREE]: blocksLightIcon,
    [BLOCKS_HIGH_CONTRAST]: blocksHighContrastIcon,
    [BLOCKS_DARK]: blocksDarkIcon
};

const appearanceOptions = [
    {value: GUI_LIGHT, label: <FormattedMessage {...messages.light} />, icon: appearanceIcon(lightModeIcon)},
    {value: GUI_DARK, label: <FormattedMessage {...messages.dark} />, icon: appearanceIcon(darkModeIcon)}
];

const accentOptions = [ACCENT_RED, ACCENT_PURPLE, ACCENT_BLUE, ACCENT_TEAL, ACCENT_RAINBOW].map(id => ({
    value: id,
    label: <FormattedMessage {...accentMessages[id]} />,
    icon: accentIcon(id)
}));

const blockColorOptions = [BLOCKS_THREE, BLOCKS_HIGH_CONTRAST, BLOCKS_DARK].map(id => ({
    value: id,
    label: <FormattedMessage {...blockColorMessages[id]} />,
    icon: iconImage(blockColorIcons[id], 16)
}));

const ThemeSettings = ({onChangeTheme, theme}) => {
    const setGui = gui => onChangeTheme(theme.set('gui', gui));
    const setAccent = accent => onChangeTheme(theme.set('accent', accent));
    const setBlocks = blocks => onChangeTheme(theme.set('blocks', blocks));
    return (
        <Box className={styles.body}>
            <SelectSetting
                label={<FormattedMessage {...messages.appearance} />}
                options={appearanceOptions}
                value={theme.gui}
                // eslint-disable-next-line react/jsx-no-bind
                onChange={setGui}
            />
            <SelectSetting
                label={
                    <FormattedMessage
                        defaultMessage="Accent"
                        description="Label for the accent color settings"
                        id="tw.menuBar.accent"
                    />
                }
                options={accentOptions}
                value={theme.accent}
                // eslint-disable-next-line react/jsx-no-bind
                onChange={setAccent}
            />
            <SelectSetting
                label={
                    <FormattedMessage
                        defaultMessage="Block Colors"
                        description="Label for the block color settings"
                        id="tw.menuBar.blockColors"
                    />
                }
                options={blockColorOptions}
                value={theme.blocks}
                // eslint-disable-next-line react/jsx-no-bind
                onChange={setBlocks}
            />
        </Box>
    );
};

ThemeSettings.propTypes = {
    onChangeTheme: PropTypes.func,
    theme: PropTypes.instanceOf(Theme)
};

export default ThemeSettings;
