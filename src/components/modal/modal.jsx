import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import ReactModal from 'react-modal';
import {DraggableCore} from 'react-draggable';
import {FormattedMessage} from 'react-intl';

import Box from '../box/box.jsx';
import Button from '../button/button.jsx';
import CloseButton from '../close-button/close-button.jsx';

import backIcon from '../../lib/assets/icon--back.svg';
import helpIcon from '../../lib/assets/icon--help.svg';

import styles from './modal.css';

// While dragging, keep at least this much of the window inside the viewport.
const MIN_VISIBLE = 120;
// Used to keep the header (and therefore the drag handle) reachable vertically.
const HEADER_HEIGHT = 48;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

class ModalComponent extends React.Component {
    constructor (props) {
        super(props);
        this.state = {
            offsetX: 0,
            offsetY: 0
        };
        this.contentRef = null;
        this.setContentRef = this.setContentRef.bind(this);
        this.handleDragStart = this.handleDragStart.bind(this);
        this.handleDrag = this.handleDrag.bind(this);
    }
    setContentRef (element) {
        this.contentRef = element;
    }
    handleDragStart (event) {
        if (this.props.fullScreen || !this.props.draggable) {
            return false;
        }
        // Do not start a drag when the user is aiming at a control in the header.
        const target = event.target;
        if (target && target.closest &&
            target.closest('button, a, input, select, textarea, [role="button"]')) {
            return false;
        }
        return true;
    }
    handleDrag (event, {deltaX, deltaY}) {
        const element = this.contentRef;
        if (!element || (deltaX === 0 && deltaY === 0)) {
            return;
        }
        const rect = element.getBoundingClientRect();
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;
        // Clamp the delta so the window cannot be dragged completely out of view.
        const nextDeltaX = clamp(
            deltaX,
            MIN_VISIBLE - rect.right,
            viewportWidth - MIN_VISIBLE - rect.left
        );
        const nextDeltaY = clamp(
            deltaY,
            -rect.top,
            viewportHeight - HEADER_HEIGHT - rect.top
        );
        if (nextDeltaX === 0 && nextDeltaY === 0) {
            return;
        }
        this.setState(state => ({
            offsetX: state.offsetX + nextDeltaX,
            offsetY: state.offsetY + nextDeltaY
        }));
    }
    render () {
        const {offsetX, offsetY} = this.state;
        // Only touch the transform once the window has actually been moved, so
        // modals keep their original stacking/containing-block behaviour until then.
        const isMoved = offsetX !== 0 || offsetY !== 0;
        return (
            <ReactModal
                isOpen
                className={classNames(styles.modalContent, this.props.className, {
                    [styles.fullScreen]: this.props.fullScreen
                })}
                contentLabel={this.props.contentLabel}
                contentRef={this.setContentRef}
                overlayClassName={styles.modalOverlay}
                style={{
                    content: isMoved ? {
                        transform: `translate(${offsetX}px, ${offsetY}px)`
                    } : {}
                }}
                onRequestClose={this.props.onRequestClose}
            >
                <Box
                    dir={this.props.isRtl ? 'rtl' : 'ltr'}
                    direction="column"
                    grow={1}
                >
                    <DraggableCore
                        disabled={this.props.fullScreen || !this.props.draggable}
                        onDrag={this.handleDrag}
                        onStart={this.handleDragStart}
                    >
                        <div className={classNames(styles.header, this.props.headerClassName)}>
                            {this.props.onHelp ? (
                                <div
                                    className={classNames(
                                        styles.headerItem,
                                        styles.headerItemHelp
                                    )}
                                >
                                    <Button
                                        className={styles.helpButton}
                                        iconSrc={helpIcon}
                                        onClick={this.props.onHelp}
                                    >
                                        <FormattedMessage
                                            defaultMessage="Help"
                                            description="Help button in modal"
                                            id="gui.modal.help"
                                        />
                                    </Button>
                                </div>
                            ) : null}
                            <div
                                className={classNames(
                                    styles.headerItem,
                                    styles.headerItemTitle
                                )}
                            >
                                {this.props.headerImage ? (
                                    <img
                                        className={styles.headerImage}
                                        src={this.props.headerImage}
                                        draggable={false}
                                    />
                                ) : null}
                                {this.props.contentLabel}
                            </div>
                            <div
                                className={classNames(
                                    styles.headerItem,
                                    styles.headerItemClose
                                )}
                            >
                                {this.props.fullScreen ? (
                                    <Button
                                        className={styles.backButton}
                                        iconSrc={backIcon}
                                        onClick={this.props.onRequestClose}
                                    >
                                        <FormattedMessage
                                            defaultMessage="Back"
                                            description="Back button in modal"
                                            id="gui.modal.back"
                                        />
                                    </Button>
                                ) : (
                                    <CloseButton
                                        size={CloseButton.SIZE_LARGE}
                                        onClick={this.props.onRequestClose}
                                    />
                                )}
                            </div>
                        </div>
                    </DraggableCore>
                    {this.props.children}
                </Box>
            </ReactModal>
        );
    }
}

ModalComponent.propTypes = {
    children: PropTypes.node,
    className: PropTypes.string,
    contentLabel: PropTypes.oneOfType([
        PropTypes.string,
        PropTypes.object
    ]).isRequired,
    draggable: PropTypes.bool,
    fullScreen: PropTypes.bool,
    headerClassName: PropTypes.string,
    headerImage: PropTypes.string,
    isRtl: PropTypes.bool,
    onHelp: PropTypes.func,
    onRequestClose: PropTypes.func
};

ModalComponent.defaultProps = {
    draggable: true
};

export default ModalComponent;
