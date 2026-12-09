import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import ReactModal from 'react-modal';
import {FormattedMessage} from 'react-intl';

import Box from '../box/box.jsx';
import Button from '../button/button.jsx';
import CloseButton from '../close-button/close-button.jsx';

import backIcon from '../../lib/assets/icon--back.svg';
import helpIcon from '../../lib/assets/icon--help.svg';

import styles from './modal.css';

// Keep in sync with $z-index-modal in src/css/z-index.css.
const Z_INDEX_MODAL = 510;
const POSITION_KEY_PREFIX = 'bilup:modal-position:';

let topWindowZIndex = Z_INDEX_MODAL;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const readStoredPosition = id => {
    try {
        const stored = JSON.parse(window.localStorage.getItem(POSITION_KEY_PREFIX + id));
        if (stored && Number.isFinite(stored.x) && Number.isFinite(stored.y)) {
            return {x: stored.x, y: stored.y};
        }
    } catch (e) {
        // Unavailable or corrupt storage: fall back to the default position.
    }
    return {x: 0, y: 0};
};

const storePosition = (id, x, y) => {
    try {
        window.localStorage.setItem(POSITION_KEY_PREFIX + id, JSON.stringify({x, y}));
    } catch (e) {
        // Ignore quota and availability errors.
    }
};

class ModalComponent extends React.Component {
    constructor (props) {
        super(props);
        // Deliberately not React state: a drag must not re-render the modal.
        this.offset = {x: 0, y: 0};
        this.drag = null;
        this.frame = null;
        this.pointerX = 0;
        this.pointerY = 0;
        this.contentRef = null;
        this.setContentRef = this.setContentRef.bind(this);
        this.handleWindowMouseDown = this.handleWindowMouseDown.bind(this);
        this.handlePointerDown = this.handlePointerDown.bind(this);
        this.handlePointerMove = this.handlePointerMove.bind(this);
        this.applyDragFrame = this.applyDragFrame.bind(this);
        this.handlePointerUp = this.handlePointerUp.bind(this);
    }
    componentDidMount () {
        this.raiseWindow();
        if (this.props.id && !this.props.fullScreen) {
            this.offset = readStoredPosition(this.props.id);
            this.clampToViewport();
            this.applyTransform();
        }
    }
    componentWillUnmount () {
        this.stopDragging();
        if (this.contentRef) {
            this.contentRef.removeEventListener('mousedown', this.handleWindowMouseDown);
        }
    }
    setContentRef (element) {
        if (this.contentRef) {
            this.contentRef.removeEventListener('mousedown', this.handleWindowMouseDown);
        }
        this.contentRef = element;
        if (element) {
            element.addEventListener('mousedown', this.handleWindowMouseDown);
            // react-modal may replace the content node; make sure it keeps the
            // position this window has been dragged to.
            this.applyTransform();
        }
    }
    // A newly opened window, or one the user clicked in, goes on top.
    raiseWindow () {
        const overlay = this.contentRef && this.contentRef.parentNode;
        if (overlay) {
            topWindowZIndex += 1;
            overlay.style.zIndex = String(topWindowZIndex);
        }
    }
    handleWindowMouseDown () {
        this.raiseWindow();
    }
    clampToViewport () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        const bounds = this.getBounds(element.getBoundingClientRect());
        this.offset.x = this.clampOffset(this.offset.x, bounds.minX, bounds.maxX);
        this.offset.y = this.clampOffset(this.offset.y, bounds.minY, bounds.maxY);
    }
    // Bounds that keep the whole window inside the page.
    getBounds (rect) {
        return {
            minX: -rect.left,
            maxX: window.innerWidth - rect.right,
            minY: -rect.top,
            maxY: window.innerHeight - rect.bottom
        };
    }
    // A window larger than the page cannot fit; pin it to the top left instead
    // of letting it drift out of reach.
    clampOffset (value, min, max) {
        return (min > max) ? min : clamp(value, min, max);
    }
    applyTransform () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        const {x, y} = this.offset;
        element.style.transform = (x === 0 && y === 0) ? '' : `translate3d(${x}px, ${y}px, 0)`;
    }
    handlePointerDown (event) {
        if (this.props.fullScreen || !this.props.draggable) {
            return;
        }
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        // Do not start a drag when the user is aiming at a control in the header.
        const target = event.target;
        if (target && target.closest &&
            target.closest('button, a, input, select, textarea, [role="button"]')) {
            return;
        }
        const element = this.contentRef;
        if (!element) {
            return;
        }
        // Stop text selection / native drags before they can start.
        event.preventDefault();
        // Cache the untransformed geometry once, so the move handler never has
        // to read layout again.
        const rect = element.getBoundingClientRect();
        this.drag = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            originX: this.offset.x,
            originY: this.offset.y,
            baseLeft: rect.left - this.offset.x,
            baseTop: rect.top - this.offset.y,
            baseRight: rect.right - this.offset.x,
            baseBottom: rect.bottom - this.offset.y
        };
        document.addEventListener('pointermove', this.handlePointerMove);
        document.addEventListener('pointerup', this.handlePointerUp);
        document.addEventListener('pointercancel', this.handlePointerUp);
        // Keep receiving events even when the pointer leaves the window.
        try {
            element.setPointerCapture(event.pointerId);
        } catch (e) {
            // Some browsers throw when the pointer is no longer active.
        }
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
        // Promote the window to its own layer for the duration of the drag.
        element.style.willChange = 'transform';
        this.raiseWindow();
    }
    handlePointerMove (event) {
        const drag = this.drag;
        if (!drag || event.pointerId !== drag.pointerId) {
            return;
        }
        // High polling-rate mice can fire several moves per frame. Remember the
        // latest position and let the frame do a single transform update instead
        // of writing the style once per event.
        this.pointerX = event.clientX;
        this.pointerY = event.clientY;
        if (this.frame === null) {
            this.frame = window.requestAnimationFrame(this.applyDragFrame);
        }
    }
    applyDragFrame () {
        this.frame = null;
        const drag = this.drag;
        if (!drag) {
            return;
        }
        // Deltas are always measured from the drag origin, so they cannot drift.
        const deltaX = this.pointerX - drag.startX;
        const deltaY = this.pointerY - drag.startY;
        const bounds = this.getBounds({
            left: drag.baseLeft,
            top: drag.baseTop,
            right: drag.baseRight,
            bottom: drag.baseBottom
        });
        const x = this.clampOffset(drag.originX + deltaX, bounds.minX, bounds.maxX);
        const y = this.clampOffset(drag.originY + deltaY, bounds.minY, bounds.maxY);
        if (x === this.offset.x && y === this.offset.y) {
            return;
        }
        this.offset.x = x;
        this.offset.y = y;
        this.applyTransform();
    }
    handlePointerUp (event) {
        if (this.drag && event && typeof event.pointerId === 'number' &&
            event.pointerId !== this.drag.pointerId) {
            return;
        }
        if (this.drag && this.frame !== null) {
            // Land on the last known pointer position before the drag ends.
            window.cancelAnimationFrame(this.frame);
            this.frame = null;
            this.pointerX = event ? event.clientX : this.pointerX;
            this.pointerY = event ? event.clientY : this.pointerY;
            this.applyDragFrame();
        }
        this.stopDragging();
        if (this.props.id) {
            storePosition(this.props.id, this.offset.x, this.offset.y);
        }
    }
    stopDragging () {
        const drag = this.drag;
        this.drag = null;
        if (drag && this.contentRef) {
            try {
                this.contentRef.releasePointerCapture(drag.pointerId);
            } catch (e) {
                // The capture may already be gone; nothing to clean up.
            }
        }
        if (this.frame !== null) {
            window.cancelAnimationFrame(this.frame);
            this.frame = null;
        }
        document.removeEventListener('pointermove', this.handlePointerMove);
        document.removeEventListener('pointerup', this.handlePointerUp);
        document.removeEventListener('pointercancel', this.handlePointerUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if (this.contentRef) {
            this.contentRef.style.willChange = '';
        }
    }
    render () {
        return (
            <ReactModal
                isOpen
                className={classNames(styles.modalContent, this.props.className, {
                    [styles.fullScreen]: this.props.fullScreen
                })}
                contentLabel={this.props.contentLabel}
                contentRef={this.setContentRef}
                overlayClassName={styles.modalOverlay}
                onRequestClose={this.props.onRequestClose}
            >
                <Box
                    dir={this.props.isRtl ? 'rtl' : 'ltr'}
                    direction="column"
                    grow={1}
                >
                    <div
                        className={classNames(styles.header, this.props.headerClassName)}
                        onPointerDown={this.handlePointerDown}
                    >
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
    id: PropTypes.string,
    isRtl: PropTypes.bool,
    onHelp: PropTypes.func,
    onRequestClose: PropTypes.func
};

ModalComponent.defaultProps = {
    draggable: true
};

export default ModalComponent;
