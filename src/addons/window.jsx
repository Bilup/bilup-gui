/* eslint-disable react/jsx-no-bind */
import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import ReactDOM from 'react-dom';

import ModalComponent from '../components/modal/modal.jsx';

import styles from './window.css';

class AddonWindowComponent extends React.Component {
    constructor (props) {
        super(props);
        this.setContentRef = this.setContentRef.bind(this);
    }
    setContentRef (element) {
        this.props.contentRef(element);
    }
    render () {
        return (
            <ModalComponent
                className={classNames(styles.window, this.props.className)}
                contentLabel={this.props.title}
                defaultHeight={this.props.height}
                defaultWidth={this.props.width}
                id={this.props.id}
                isRtl={this.props.isRtl}
                minHeight={this.props.minHeight}
                minWidth={this.props.minWidth}
                onRequestClose={this.props.onRequestClose}
                parentSelector={this.props.parentSelector}
            >
                <div
                    className={classNames(styles.content, this.props.contentClassName)}
                    ref={this.setContentRef}
                />
            </ModalComponent>
        );
    }
}

AddonWindowComponent.propTypes = {
    className: PropTypes.string,
    contentClassName: PropTypes.string,
    contentRef: PropTypes.func.isRequired,
    height: PropTypes.number,
    id: PropTypes.string.isRequired,
    isRtl: PropTypes.bool,
    minHeight: PropTypes.number,
    minWidth: PropTypes.number,
    onRequestClose: PropTypes.func.isRequired,
    parentSelector: PropTypes.func.isRequired,
    title: PropTypes.string.isRequired,
    width: PropTypes.number
};

/**
 * Create a window for an addon, using the same chrome as the editor's own
 * windows (drag, resize, maximize, close). The returned `content` element is
 * where the addon should build its UI.
 * @param {object} tab addon tab instance
 * @param {object} options window options
 * @returns {object} window controls
 */
export const createWindow = (tab, options = {}) => {
    const {
        id = `addon-window-${Math.random()
            .toString(36)
            .slice(2)}`,
        title = '',
        width = 540,
        height = 400,
        minWidth = 320,
        minHeight = 200,
        className,
        contentClassName,
        onClose
    } = options;

    const host = document.createElement('div');
    document.body.appendChild(host);

    let content = null;
    let isOpen = false;
    const parentSelector = () => host;
    const handleContentRef = element => {
        if (element) {
            content = element;
        }
    };
    let currentTitle = title;

    const close = () => {
        host.style.display = 'none';
        isOpen = false;
    };

    const handleRequestClose = () => {
        close();
        if (onClose) {
            onClose();
        }
    };

    const render = () => {
        ReactDOM.render(
            <AddonWindowComponent
                className={className}
                contentClassName={contentClassName}
                contentRef={handleContentRef}
                height={height}
                id={id}
                isRtl={tab.direction === 'rtl'}
                minHeight={minHeight}
                minWidth={minWidth}
                onRequestClose={handleRequestClose}
                parentSelector={parentSelector}
                title={currentTitle}
                width={width}
            />,
            host
        );
    };

    render();
    close();

    return {
        get content () {
            return content;
        },
        get isOpen () {
            return isOpen;
        },
        open () {
            host.style.display = '';
            isOpen = true;
            // Raise above windows that were opened earlier.
            if (content) {
                content.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
            }
        },
        close,
        remove () {
            ReactDOM.unmountComponentAtNode(host);
            host.remove();
        },
        setTitle (newTitle) {
            currentTitle = newTitle;
            render();
        }
    };
};
