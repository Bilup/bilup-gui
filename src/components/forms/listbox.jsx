import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import ReactDOM from 'react-dom';

import styles from './listbox.css';

let nextId = 0;

/**
 * A listbox-style dropdown: a button showing the current option and a menu that
 * can render icons or colour swatches next to each option.
 *
 * The menu is rendered into document.body with position: fixed so a scrolling
 * container (such as the settings window's content pane) cannot clip it.
 */
class ListBox extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            open: false,
            activeIndex: -1
        };
        this.id = props.id || `listbox-${++nextId}`;
        this.trigger = null;
        this.menu = null;
        this.optionRefs = [];
        this.setTrigger = element => {
            this.trigger = element;
        };
        this.setMenu = element => {
            this.menu = element;
            if (element) {
                this.positionMenu();
                element.focus();
                this.scrollActiveIntoView();
            }
        };
        this.handleTriggerClick = this.handleTriggerClick.bind(this);
        this.handleTriggerKeyDown = this.handleTriggerKeyDown.bind(this);
        this.handleMenuKeyDown = this.handleMenuKeyDown.bind(this);
        this.handleOptionClick = this.handleOptionClick.bind(this);
        this.handleOptionMouseEnter = this.handleOptionMouseEnter.bind(this);
        this.handleDocumentMouseDown = this.handleDocumentMouseDown.bind(this);
        this.handleViewportChange = this.handleViewportChange.bind(this);
        this.openMenu = this.openMenu.bind(this);
        this.closeMenu = this.closeMenu.bind(this);
    }
    componentWillUnmount () {
        this.removeListeners();
    }
    get selectedOption () {
        const {options, value} = this.props;
        return options.find(option => option.value === value) || options[0];
    }
    openMenu () {
        const index = this.props.options.findIndex(option => option.value === this.props.value);
        this.setState({
            open: true,
            activeIndex: index < 0 ? 0 : index
        });
        document.addEventListener('mousedown', this.handleDocumentMouseDown);
        window.addEventListener('resize', this.handleViewportChange);
        // capture so scrolling any container repositions the menu
        document.addEventListener('scroll', this.handleViewportChange, true);
    }
    closeMenu () {
        this.removeListeners();
        if (this.state.open) {
            this.setState({open: false});
        }
    }
    removeListeners () {
        document.removeEventListener('mousedown', this.handleDocumentMouseDown);
        window.removeEventListener('resize', this.handleViewportChange);
        document.removeEventListener('scroll', this.handleViewportChange, true);
    }
    handleTriggerClick () {
        if (this.state.open) {
            this.closeMenu();
        } else {
            this.openMenu();
        }
    }
    handleTriggerKeyDown (event) {
        switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp':
        case 'Enter':
        case ' ':
            event.preventDefault();
            this.openMenu();
            break;
        default:
            break;
        }
    }
    handleMenuKeyDown (event) {
        const count = this.props.options.length;
        const {activeIndex} = this.state;
        switch (event.key) {
        case 'ArrowDown':
            event.preventDefault();
            this.setActiveIndex((activeIndex + 1) % count);
            break;
        case 'ArrowUp':
            event.preventDefault();
            this.setActiveIndex((activeIndex - 1 + count) % count);
            break;
        case 'Home':
            event.preventDefault();
            this.setActiveIndex(0);
            break;
        case 'End':
            event.preventDefault();
            this.setActiveIndex(count - 1);
            break;
        case 'Enter':
        case ' ':
            event.preventDefault();
            this.selectActive();
            break;
        case 'Escape':
            event.preventDefault();
            this.closeMenu();
            this.focusTrigger();
            break;
        case 'Tab':
            this.closeMenu();
            break;
        default:
            break;
        }
    }
    handleOptionClick (event) {
        this.props.onChange(event.currentTarget.dataset.value);
        this.closeMenu();
        this.focusTrigger();
    }
    handleOptionMouseEnter (event) {
        this.setActiveIndex(Number(event.currentTarget.dataset.index));
    }
    handleDocumentMouseDown (event) {
        if (this.menu && this.menu.contains(event.target)) {
            return;
        }
        if (this.trigger && this.trigger.contains(event.target)) {
            return;
        }
        this.closeMenu();
    }
    handleViewportChange () {
        this.positionMenu();
    }
    setActiveIndex (activeIndex) {
        this.setState({activeIndex}, () => this.scrollActiveIntoView());
    }
    selectActive () {
        const option = this.props.options[this.state.activeIndex];
        if (!option) {
            return;
        }
        this.props.onChange(option.value);
        this.closeMenu();
        this.focusTrigger();
    }
    focusTrigger () {
        if (this.trigger) {
            this.trigger.focus();
        }
    }
    positionMenu () {
        const trigger = this.trigger;
        const menu = this.menu;
        if (!trigger || !menu) {
            return;
        }
        const rect = trigger.getBoundingClientRect();
        const menuRect = menu.getBoundingClientRect();
        const gap = 4;
        let top = rect.bottom + gap;
        if (top + menuRect.height > window.innerHeight - 8) {
            top = Math.max(8, rect.top - menuRect.height - gap);
        }
        let left = rect.left;
        if (left + menuRect.width > window.innerWidth - 8) {
            left = Math.max(8, window.innerWidth - 8 - menuRect.width);
        }
        menu.style.top = `${top}px`;
        menu.style.left = `${left}px`;
        // Match the closed trigger width so the menu does not grow with its
        // content; option labels truncate instead.
        menu.style.width = `${rect.width}px`;
        menu.style.visibility = 'visible';
    }
    scrollActiveIntoView () {
        const element = this.optionRefs[this.state.activeIndex];
        if (element && element.scrollIntoView) {
            element.scrollIntoView({block: 'nearest'});
        }
    }
    render () {
        const {className, options, value} = this.props;
        const {open, activeIndex} = this.state;
        const selected = this.selectedOption;
        return (
            <React.Fragment>
                <button
                    className={classNames(styles.trigger, className)}
                    type="button"
                    aria-expanded={open}
                    aria-haspopup="listbox"
                    ref={this.setTrigger}
                    onClick={this.handleTriggerClick}
                    onKeyDown={this.handleTriggerKeyDown}
                >
                    {selected && selected.icon ? (
                        <span className={styles.triggerIcon}>
                            {selected.icon}
                        </span>
                    ) : null}
                    <span className={styles.triggerLabel}>
                        {selected ? selected.label : null}
                    </span>
                    <span
                        aria-hidden="true"
                        className={styles.caret}
                    />
                </button>
                {open ? ReactDOM.createPortal((
                    <div
                        className={styles.menu}
                        id={this.id}
                        role="listbox"
                        tabIndex={-1}
                        ref={this.setMenu}
                        onKeyDown={this.handleMenuKeyDown}
                    >
                        {options.map((option, index) => (
                            <div
                                key={option.value}
                                className={classNames(styles.option, {
                                    [styles.active]: index === activeIndex,
                                    [styles.selected]: option.value === value
                                })}
                                role="option"
                                aria-selected={option.value === value}
                                data-index={index}
                                data-value={option.value}
                                ref={element => {
                                    this.optionRefs[index] = element;
                                }}
                                onClick={this.handleOptionClick}
                                onMouseEnter={this.handleOptionMouseEnter}
                            >
                                {option.icon ? (
                                    <span className={styles.optionIcon}>
                                        {option.icon}
                                    </span>
                                ) : null}
                                <span className={styles.optionLabel}>
                                    {option.label}
                                </span>
                            </div>
                        ))}
                    </div>
                ), document.body) : null}
            </React.Fragment>
        );
    }
}

ListBox.propTypes = {
    className: PropTypes.string,
    id: PropTypes.string,
    options: PropTypes.arrayOf(PropTypes.shape({
        value: PropTypes.string.isRequired,
        label: PropTypes.node.isRequired,
        icon: PropTypes.node
    })).isRequired,
    value: PropTypes.string,
    onChange: PropTypes.func.isRequired
};

export default ListBox;
