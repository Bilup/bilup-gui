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
// Keep in sync with $z-index-modal in src/css/z-index.css.
const Z_INDEX_MODAL = 510;
const POSITION_KEY_PREFIX = 'bilup:modal-position:';

let topWindowZIndex = Z_INDEX_MODAL;

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const clampBetween = (value, a, b) => clamp(value, Math.min(a, b), Math.max(a, b));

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
        // Kept out of React state on purpose: the offset is applied straight to
        // the DOM while dragging, so a 60Hz drag does not re-render the modal.
        this.offset = {x: 0, y: 0};
        this.baseRect = null;
        this.viewport = null;
        this.contentRef = null;
        this.setContentRef = this.setContentRef.bind(this);
        this.handleWindowMouseDown = this.handleWindowMouseDown.bind(this);
        this.handleDragStart = this.handleDragStart.bind(this);
        this.handleDrag = this.handleDrag.bind(this);
        this.handleDragStop = this.handleDragStop.bind(this);
    }
    componentDidMount () {
        if (this.contentRef) {
            this.contentRef.addEventListener('mousedown', this.handleWindowMouseDown);
        }
        this.raiseWindow();
        if (this.props.id && !this.props.fullScreen) {
            this.offset = readStoredPosition(this.props.id);
            this.clampToViewport();
            this.applyTransform();
        }
    }
    componentWillUnmount () {
        if (this.contentRef) {
            this.contentRef.removeEventListener('mousedown', this.handleWindowMouseDown);
        }
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
    }
    setContentRef (element) {
        this.contentRef = element;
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
        const rect = element.getBoundingClientRect();
        const {minX, maxX} = this.getHorizontalRange(rect);
        const {minY, maxY} = this.getVerticalRange(rect);
        this.offset.x = clampBetween(this.offset.x, minX, maxX);
        this.offset.y = clampBetween(this.offset.y, minY, maxY);
    }
    getHorizontalRange (rect) {
        return {
            minX: MIN_VISIBLE - rect.right,
            maxX: window.innerWidth - MIN_VISIBLE - rect.left
        };
    }
    getVerticalRange (rect) {
        return {
            minY: -rect.top,
            maxY: window.innerHeight - HEADER_HEIGHT - rect.top
        };
    }
    applyTransform () {
        if (!this.contentRef) {
            return;
        }
        const {x, y} = this.offset;
        this.contentRef.style.transform = (x === 0 && y === 0) ? '' : `translate(${x}px, ${y}px)`;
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
        const element = this.contentRef;
        if (!element) {
            return false;
        }
        // Cache the untransformed geometry once, instead of measuring on every move.
        const rect = element.getBoundingClientRect();
        this.baseRect = {
            left: rect.left - this.offset.x,
            top: rect.top - this.offset.y,
            right: rect.right - this.offset.x,
            width: rect.width
        };
        this.viewport = {
            width: window.innerWidth,
            height: window.innerHeight
        };
        // Keep the page from selecting text while the pointer travels over it.
        document.body.style.cursor = 'grabbing';
        document.body.style.userSelect = 'none';
        this.raiseWindow();
        return true;
    }
    handleDrag (event, {deltaX, deltaY}) {
        if (!this.baseRect || !this.viewport || !this.contentRef) {
            return;
        }
        const {minX, maxX} = this.getHorizontalRange({
            left: this.baseRect.left,
            right: this.baseRect.right
        });
        const {minY, maxY} = this.getVerticalRange({
            top: this.baseRect.top
        });
        const x = clampBetween(this.offset.x + deltaX, minX, maxX);
        const y = clampBetween(this.offset.y + deltaY, minY, maxY);
        if (x === this.offset.x && y === this.offset.y) {
            return;
        }
        this.offset.x = x;
        this.offset.y = y;
        this.applyTransform();
    }
    handleDragStop () {
        this.baseRect = null;
        this.viewport = null;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        if (this.props.id) {
            storePosition(this.props.id, this.offset.x, this.offset.y);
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
                    <DraggableCore
                        disabled={this.props.fullScreen || !this.props.draggable}
                        onDrag={this.handleDrag}
                        onStart={this.handleDragStart}
                        onStop={this.handleDragStop}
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
    id: PropTypes.string,
    isRtl: PropTypes.bool,
    onHelp: PropTypes.func,
    onRequestClose: PropTypes.func
};

ModalComponent.defaultProps = {
    draggable: true
};

export default ModalComponent;
