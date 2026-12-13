import classNames from 'classnames';
import PropTypes from 'prop-types';
import React from 'react';
import ReactModal from 'react-modal';
import {FormattedMessage} from 'react-intl';
import {Maximize, Minimize} from 'lucide-react';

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

// CSS module class names for the eight resize zones.
const RESIZE_DIRECTIONS = {
    e: 'resizeE',
    n: 'resizeN',
    ne: 'resizeNe',
    nw: 'resizeNw',
    s: 'resizeS',
    se: 'resizeSe',
    sw: 'resizeSw',
    w: 'resizeW'
};

// Windows must never cover the menu bar, so their top edge is clamped to the
// bottom of the bar. Reading the real element keeps this correct for any theme
// or menu bar height; outside the editor there is no bar and the inset is 0.
const getMenuBarBottom = () => {
    const menuBar = document.querySelector('[class*="menu-bar_menu-bar"]');
    return menuBar ? menuBar.getBoundingClientRect().bottom : 0;
};

const readStoredState = id => {
    try {
        const stored = JSON.parse(window.localStorage.getItem(POSITION_KEY_PREFIX + id));
        if (stored && Number.isFinite(stored.x) && Number.isFinite(stored.y)) {
            return {
                x: stored.x,
                y: stored.y,
                width: Number.isFinite(stored.width) ? stored.width : null,
                height: Number.isFinite(stored.height) ? stored.height : null
            };
        }
    } catch (e) {
        // Unavailable or corrupt storage: fall back to the default position.
    }
    return {x: 0, y: 0, width: null, height: null};
};

const storeState = (id, state) => {
    try {
        window.localStorage.setItem(POSITION_KEY_PREFIX + id, JSON.stringify(state));
    } catch (e) {
        // Ignore quota and availability errors.
    }
};

class ModalComponent extends React.Component {
    constructor (props) {
        super(props);
        // Deliberately not React state: a drag must not re-render the modal.
        this.offset = {x: 0, y: 0};
        this.size = {width: null, height: null};
        this.drag = null;
        this.resize = null;
        this.resizePointerX = 0;
        this.resizePointerY = 0;
        this.maximizeRestore = null;
        this.frame = null;
        this.resizeFrame = null;
        this.pointerX = 0;
        this.pointerY = 0;
        this.contentRef = null;
        this.clampFrame = null;
        this.mounted = false;
        this.state = {maximized: false};
        this.setContentRef = this.setContentRef.bind(this);
        this.handleWindowMouseDown = this.handleWindowMouseDown.bind(this);
        this.handlePointerDown = this.handlePointerDown.bind(this);
        this.handlePointerMove = this.handlePointerMove.bind(this);
        this.applyDragFrame = this.applyDragFrame.bind(this);
        this.handlePointerUp = this.handlePointerUp.bind(this);
        this.handleBoundaryChange = this.handleBoundaryChange.bind(this);
        this.handleResizePointerDown = this.handleResizePointerDown.bind(this);
        this.handleResizePointerMove = this.handleResizePointerMove.bind(this);
        this.applyResizeFrame = this.applyResizeFrame.bind(this);
        this.handleResizePointerUp = this.handleResizePointerUp.bind(this);
        this.handleMaximize = this.handleMaximize.bind(this);
    }
    componentDidMount () {
        this.mounted = true;
        this.raiseWindow();
        if (this.props.id && !this.props.fullScreen) {
            const stored = readStoredState(this.props.id);
            this.offset = {x: stored.x, y: stored.y};
            if (stored.width && stored.height && this.props.resizable &&
                this.props.rememberSize !== false) {
                this.size = {width: stored.width, height: stored.height};
            } else if (this.props.defaultWidth) {
                this.size = {
                    width: this.props.defaultWidth,
                    height: this.props.defaultHeight || null
                };
            }
            // react-modal provides the content node after mount, so clamp in the
            // next frame when the window has its real size and position.
            this.scheduleClamp();
        }
        window.addEventListener('resize', this.handleBoundaryChange);
        document.addEventListener('fullscreenchange', this.handleBoundaryChange);
        document.addEventListener('webkitfullscreenchange', this.handleBoundaryChange);
    }
    componentWillUnmount () {
        this.mounted = false;
        window.removeEventListener('resize', this.handleBoundaryChange);
        document.removeEventListener('fullscreenchange', this.handleBoundaryChange);
        document.removeEventListener('webkitfullscreenchange', this.handleBoundaryChange);
        this.stopDragging();
        this.stopResizing();
        if (this.clampFrame) {
            cancelAnimationFrame(this.clampFrame);
            this.clampFrame = null;
        }
        if (this.contentRef) {
            this.contentRef.removeEventListener('mousedown', this.handleWindowMouseDown);
        }
    }
    handleBoundaryChange () {
        // The menu bar height or availability can change (window resize, enter/exit
        // full screen), so keep the window below the bar whenever it is visible.
        if (this.state.maximized) {
            this.applyMaximized();
            return;
        }
        if (this.props.id && !this.props.fullScreen) {
            this.scheduleClamp();
        }
    }
    handleMaximize () {
        if (this.props.fullScreen) {
            return;
        }
        if (this.state.maximized) {
            this.restoreMaximized();
        } else {
            this.maximize();
        }
    }
    maximize () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        this.maximizeRestore = {
            size: {width: this.size.width, height: this.size.height},
            offset: {x: this.offset.x, y: this.offset.y}
        };
        this.size = {width: null, height: null};
        this.applySize();
        this.setState({maximized: true}, () => this.applyMaximized());
    }
    applyMaximized () {
        const element = this.contentRef;
        if (!element || !this.state.maximized) {
            return;
        }
        // Fill the space below the menu bar. Using fixed positioning means the
        // window keeps filling the viewport when it is resized or goes full
        // screen, and the top inset is refreshed by handleBoundaryChange.
        element.style.position = 'fixed';
        element.style.top = `${getMenuBarBottom()}px`;
        element.style.left = '0';
        element.style.right = '0';
        element.style.bottom = '0';
        element.style.width = 'auto';
        element.style.height = 'auto';
        element.style.maxWidth = 'none';
        element.style.maxHeight = 'none';
        element.style.margin = '0';
        element.style.transform = 'none';
    }
    restoreMaximized () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        element.style.position = '';
        element.style.top = '';
        element.style.left = '';
        element.style.right = '';
        element.style.bottom = '';
        element.style.maxWidth = '';
        element.style.maxHeight = '';
        element.style.margin = '';
        const restore = this.maximizeRestore;
        if (restore) {
            this.size = {width: restore.size.width, height: restore.size.height};
            this.offset = {x: restore.offset.x, y: restore.offset.y};
        }
        this.maximizeRestore = null;
        this.setState({maximized: false}, () => {
            this.applySize();
            this.applyTransform();
            this.scheduleClamp();
        });
    }
    storeState () {
        if (!this.props.id) {
            return;
        }
        storeState(this.props.id, {
            x: this.offset.x,
            y: this.offset.y,
            width: this.size.width,
            height: this.size.height
        });
    }
    scheduleClamp () {
        if (!this.mounted) {
            return;
        }
        if (this.clampFrame) {
            cancelAnimationFrame(this.clampFrame);
        }
        this.clampFrame = requestAnimationFrame(() => {
            this.clampFrame = null;
            this.clampToViewport();
            this.applyTransform();
        });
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
            if (this.mounted) {
                this.scheduleClamp();
            } else {
                this.applyTransform();
            }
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
    applySize () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        // rect width/height include the window border. With border-box the style
        // width already includes it; with content-box it has to be added.
        const borderX = element.offsetWidth - element.clientWidth;
        const borderY = element.offsetHeight - element.clientHeight;
        const borderBox = getComputedStyle(element).boxSizing === 'border-box';
        element.style.width = this.size.width ? `${this.size.width - (borderBox ? 0 : borderX)}px` : '';
        element.style.height = this.size.height ? `${this.size.height - (borderBox ? 0 : borderY)}px` : '';
        // Window classes cap their size so they fit on screen by default; once the
        // user resizes the window those caps must not stop it reaching the edges.
        element.style.maxWidth = (this.size.width || this.size.height) ? 'none' : '';
        element.style.maxHeight = (this.size.width || this.size.height) ? 'none' : '';
    }
    clampSize () {
        if (!this.size.width && !this.size.height) {
            return;
        }
        if (this.size.width) {
            this.size.width = clamp(this.size.width, this.props.minWidth, window.innerWidth);
        }
        if (this.size.height) {
            this.size.height = clamp(this.size.height, this.props.minHeight, window.innerHeight);
        }
    }
    clampToViewport () {
        const element = this.contentRef;
        if (!element) {
            return;
        }
        this.clampSize();
        this.applySize();
        const bounds = this.getBounds(element.getBoundingClientRect());
        this.offset.x = this.clampOffset(this.offset.x, bounds.minX, bounds.maxX);
        this.offset.y = this.clampOffset(this.offset.y, bounds.minY, bounds.maxY);
    }
    // Bounds that keep the whole window inside the page, below the menu bar.
    getBounds (rect) {
        return {
            minX: -rect.left,
            maxX: window.innerWidth - rect.right,
            minY: getMenuBarBottom() - rect.top,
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
        if (this.props.fullScreen || !this.props.draggable || this.state.maximized) {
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
            this.storeState();
        }
    }
    handleResizePointerDown (event) {
        if (this.props.fullScreen || !this.props.resizable || this.state.maximized) {
            return;
        }
        if (event.pointerType === 'mouse' && event.button !== 0) {
            return;
        }
        const element = this.contentRef;
        if (!element) {
            return;
        }
        const direction = event.currentTarget.getAttribute('data-direction');
        if (!direction) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        const rect = element.getBoundingClientRect();
        this.resize = {
            direction,
            pointerId: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            startWidth: rect.width,
            startHeight: rect.height,
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom
        };
        document.addEventListener('pointermove', this.handleResizePointerMove);
        document.addEventListener('pointerup', this.handleResizePointerUp);
        document.addEventListener('pointercancel', this.handleResizePointerUp);
        try {
            element.setPointerCapture(event.pointerId);
        } catch (e) {
            // Some browsers throw when the pointer is no longer active.
        }
        document.body.style.cursor = getComputedStyle(event.currentTarget).cursor;
        document.body.style.userSelect = 'none';
        this.raiseWindow();
    }
    handleResizePointerMove (event) {
        const resize = this.resize;
        if (!resize || event.pointerId !== resize.pointerId) {
            return;
        }
        this.resizePointerX = event.clientX;
        this.resizePointerY = event.clientY;
        if (this.resizeFrame === null) {
            this.resizeFrame = window.requestAnimationFrame(this.applyResizeFrame);
        }
    }
    applyResizeFrame () {
        this.resizeFrame = null;
        const resize = this.resize;
        if (!resize) {
            return;
        }
        const direction = resize.direction;
        const deltaX = this.resizePointerX - resize.startX;
        const deltaY = this.resizePointerY - resize.startY;
        // The opposite edge stays fixed while the window is resized; the modal
        // is centered by auto margins, so fixing the offset afterwards keeps
        // that edge from drifting.
        const barBottom = getMenuBarBottom();
        let width = resize.startWidth;
        let height = resize.startHeight;
        let left = resize.left;
        let top = resize.top;
        if (direction.indexOf('e') !== -1) {
            width = clamp(resize.startWidth + deltaX, this.props.minWidth, window.innerWidth - resize.left);
        } else if (direction.indexOf('w') !== -1) {
            width = clamp(resize.startWidth - deltaX, this.props.minWidth, resize.right);
            left = resize.right - width;
        }
        if (direction.indexOf('s') !== -1) {
            height = clamp(resize.startHeight + deltaY, this.props.minHeight, window.innerHeight - resize.top);
        } else if (direction.indexOf('n') !== -1) {
            height = clamp(resize.startHeight - deltaY, this.props.minHeight, resize.bottom - barBottom);
            top = resize.bottom - height;
        }
        width = Math.round(width);
        height = Math.round(height);
        left = Math.round(left);
        top = Math.round(top);
        this.size = {width, height};
        this.applySize();
        const rect = this.contentRef.getBoundingClientRect();
        this.offset.x = Math.round(this.offset.x + (left - rect.left));
        this.offset.y = Math.round(this.offset.y + (top - rect.top));
        this.applyTransform();
    }
    handleResizePointerUp () {
        if (this.resizeFrame !== null) {
            window.cancelAnimationFrame(this.resizeFrame);
            this.resizeFrame = null;
            this.applyResizeFrame();
        }
        this.stopResizing();
        if (this.props.id) {
            this.storeState();
        }
    }
    stopResizing () {
        const resize = this.resize;
        this.resize = null;
        if (resize && this.contentRef) {
            try {
                this.contentRef.releasePointerCapture(resize.pointerId);
            } catch (e) {
                // The capture may already be gone; nothing to clean up.
            }
        }
        if (this.resizeFrame !== null) {
            window.cancelAnimationFrame(this.resizeFrame);
            this.resizeFrame = null;
        }
        document.removeEventListener('pointermove', this.handleResizePointerMove);
        document.removeEventListener('pointerup', this.handleResizePointerUp);
        document.removeEventListener('pointercancel', this.handleResizePointerUp);
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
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
                    [styles.fullScreen]: this.props.fullScreen,
                    [styles.maximized]: this.state.maximized
                })}
                contentLabel={this.props.contentLabel}
                contentRef={this.setContentRef}
                parentSelector={this.props.parentSelector}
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
                                <React.Fragment>
                                    {this.props.resizable ? (
                                        <button
                                            aria-label="Toggle full screen"
                                            className={styles.maximizeButton}
                                            onClick={this.handleMaximize}
                                            title={this.state.maximized ? 'Restore' : 'Full screen'}
                                            type="button"
                                        >
                                            {this.state.maximized ? (
                                                <Minimize
                                                    aria-hidden="true"
                                                    strokeWidth={1.5}
                                                />
                                            ) : (
                                                <Maximize
                                                    aria-hidden="true"
                                                    strokeWidth={1.5}
                                                />
                                            )}
                                        </button>
                                    ) : null}
                                    <CloseButton
                                        size={CloseButton.SIZE_LARGE}
                                        onClick={this.props.onRequestClose}
                                    />
                                </React.Fragment>
                            )}
                        </div>
                    </div>
                    {this.props.children}
                    {this.props.resizable && !this.props.fullScreen && !this.state.maximized ? (
                        <React.Fragment>
                            {Object.keys(RESIZE_DIRECTIONS).map(direction => (
                                <div
                                    className={classNames(styles.resizeZone, styles[RESIZE_DIRECTIONS[direction]])}
                                    data-direction={direction}
                                    key={direction}
                                    onPointerDown={this.handleResizePointerDown}
                                />
                            ))}
                        </React.Fragment>
                    ) : null}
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
    defaultHeight: PropTypes.number,
    defaultWidth: PropTypes.number,
    draggable: PropTypes.bool,
    parentSelector: PropTypes.func,
    fullScreen: PropTypes.bool,
    headerClassName: PropTypes.string,
    headerImage: PropTypes.string,
    id: PropTypes.string,
    isRtl: PropTypes.bool,
    minHeight: PropTypes.number,
    minWidth: PropTypes.number,
    rememberSize: PropTypes.bool,
    onHelp: PropTypes.func,
    onRequestClose: PropTypes.func,
    resizable: PropTypes.bool
};

ModalComponent.defaultProps = {
    draggable: true,
    minHeight: 200,
    minWidth: 320,
    rememberSize: true,
    resizable: true
};

export default ModalComponent;
