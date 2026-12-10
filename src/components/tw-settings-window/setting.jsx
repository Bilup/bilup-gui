import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';
import bindAll from 'lodash.bindall';

import DocumentationLink from '../tw-documentation-link/documentation-link.jsx';
import ListBox from '../forms/listbox.jsx';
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
                    {this.props.help ? (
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
                    ) : null}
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

// A setting row where one option out of several is selected, shown as a
// dropdown on the right of the row.
const SelectSetting = ({label, value, options, onChange}) => (
    <Setting
        primary={
            <React.Fragment>
                <span className={styles.labelText}>{label}</span>
                <ListBox
                    className={styles.settingSelect}
                    options={options}
                    value={value}
                    onChange={onChange}
                />
            </React.Fragment>
        }
    />
);

SelectSetting.propTypes = {
    label: PropTypes.node,
    value: PropTypes.string,
    options: PropTypes.array,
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

export {Setting, SelectSetting, SettingHeader, LearnMore};
export default Setting;
