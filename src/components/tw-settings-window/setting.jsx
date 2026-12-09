import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';
import bindAll from 'lodash.bindall';

import DocumentationLink from '../tw-documentation-link/documentation-link.jsx';
import FancyCheckbox from '../tw-fancy-checkbox/checkbox.jsx';
import helpIcon from './help-icon.svg';

import styles from './settings.css';

const messages = defineMessages({
    help: {
        defaultMessage: 'Click for help',
        description: 'Hover text of help icon in settings',
        id: 'tw.settingsModal.help'
    }
});

const LearnMore = props => (
    <React.Fragment>
        {' '}
        <DocumentationLink {...props}>
            <FormattedMessage
                defaultMessage="Learn more."
                id="gui.alerts.cloudInfoLearnMore"
            />
        </DocumentationLink>
    </React.Fragment>
);

/**
 * One row of a settings list: a label, an optional help toggle and optional
 * extra content. Every settings pane builds on this so the rows look the same
 * wherever they are.
 */
class UnwrappedSetting extends React.Component {
    constructor (props) {
        super(props);
        bindAll(this, [
            'handleClickHelp'
        ]);
        this.state = {
            helpVisible: false
        };
    }
    componentDidUpdate (prevProps) {
        if (this.props.active && !prevProps.active) {
            // eslint-disable-next-line react/no-did-update-set-state
            this.setState({
                helpVisible: true
            });
        }
    }
    handleClickHelp () {
        this.setState(prevState => ({
            helpVisible: !prevState.helpVisible
        }));
    }
    render () {
        return (
            <div
                className={classNames(styles.setting, {
                    [styles.active]: this.props.active
                })}
            >
                <div className={styles.label}>
                    {this.props.primary}
                    <button
                        className={styles.helpIcon}
                        onClick={this.handleClickHelp}
                        title={this.props.intl.formatMessage(messages.help)}
                    >
                        <img
                            src={helpIcon}
                            draggable={false}
                        />
                    </button>
                </div>
                {this.state.helpVisible && (
                    <div className={styles.detail}>
                        {this.props.help}
                        {this.props.slug && <LearnMore slug={this.props.slug} />}
                    </div>
                )}
                {this.props.secondary}
            </div>
        );
    }
}
UnwrappedSetting.propTypes = {
    intl: intlShape,
    active: PropTypes.bool,
    help: PropTypes.node,
    primary: PropTypes.node,
    secondary: PropTypes.node,
    slug: PropTypes.string
};

const Setting = injectIntl(UnwrappedSetting);

// A setting row with a checkbox, used for every boolean/mutually exclusive
// choice in the settings window.
const ToggleSetting = ({checked, label, icon, help, onChange}) => (
    <Setting
        active={checked}
        help={help}
        primary={
            <label className={styles.label}>
                <FancyCheckbox
                    className={styles.checkbox}
                    checked={checked}
                    onChange={onChange}
                />
                {icon ? (
                    <span className={styles.settingIcon}>
                        {icon}
                    </span>
                ) : null}
                {label}
            </label>
        }
    />
);

ToggleSetting.propTypes = {
    checked: PropTypes.bool,
    icon: PropTypes.node,
    label: PropTypes.node,
    help: PropTypes.node,
    onChange: PropTypes.func
};

// A group heading inside a settings pane, with the dividing rule used by the
// advanced pane's sections.
const SettingHeader = ({children}) => (
    <div className={styles.header}>
        {children}
        <div className={styles.divider} />
    </div>
);

SettingHeader.propTypes = {
    children: PropTypes.node
};

export {Setting, ToggleSetting, SettingHeader, LearnMore};
export default Setting;
