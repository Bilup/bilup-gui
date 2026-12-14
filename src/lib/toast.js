import styles from './toast.css';

let container = null;
const items = [];
let sequence = 0;

const getContainer = () => {
    if (!container) {
        container = document.createElement('div');
        container.className = styles.container;
        document.body.appendChild(container);
    }
    return container;
};

const orderToasts = () => {
    if (!container) return;
    const regular = items
        .filter(item => !item.persistent)
        .sort((a, b) => b.sequence - a.sequence);
    const persistent = items
        .filter(item => item.persistent)
        .sort((a, b) => b.sequence - a.sequence);
    regular.concat(persistent).forEach(item => container.appendChild(item.toast));
};

/**
 * Show a notification in the bottom-centre toast stack. Regular toasts
 * auto-dismiss; persistent toasts stay until dismissed and are ordered
 * below regular toasts. Within each group, older toasts are below newer ones.
 * @param {object} options toast options
 * @param {string} options.text text to display
 * @param {string} [options.textColor] CSS color for the text
 * @param {string} [options.backgroundColor] CSS color for the toast background
 * @param {string} [options.image] image URL or data URI to display alongside the text
 * @param {number} [options.duration] seconds before automatically dismissing; 0 keeps it open
 * @param {boolean} [options.persistent] Whether the toast is persistent
 * @param {Function} [options.onClick] Called when the toast body is clicked
 * @param {Function} [options.onTimeout] Called when the timeout expires
 * @param {Array.<object>} [options.buttons] Compact action buttons
 * @returns {{dismiss: function, addButton: function}} handle for the toast
 */
const showToast = ({
    text = '',
    textColor,
    backgroundColor,
    image,
    duration,
    persistent = false,
    onClick,
    onTimeout,
    buttons = []
} = {}) => {
    const toast = document.createElement('div');
    toast.className = `${styles.toast}${persistent ? ` ${styles.persistent}` : ''}`;
    toast.setAttribute('role', 'status');
    if (backgroundColor) toast.style.backgroundColor = backgroundColor;

    if (text) {
        const textElement = document.createElement('div');
        textElement.className = styles.message;
        textElement.textContent = text;
        if (textColor) textElement.style.color = textColor;
        toast.appendChild(textElement);
    }

    if (image) {
        const imageElement = document.createElement('img');
        imageElement.className = styles.image;
        imageElement.src = image;
        imageElement.alt = '';
        imageElement.draggable = false;
        toast.appendChild(imageElement);
    }

    const actionRow = document.createElement('div');
    actionRow.className = styles.actions;

    let dismissed = false;
    let timer = null;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        clearTimeout(timer);
        toast.classList.remove(styles.visible);
        toast.classList.add(styles.leaving);
        const index = items.findIndex(item => item.toast === toast);
        if (index !== -1) items.splice(index, 1);
        setTimeout(() => {
            toast.remove();
            if (container && items.length === 0) {
                container.remove();
                container = null;
            } else {
                orderToasts();
            }
        }, 200);
    };

    const addButton = (button, primary = false) => {
        if (!actionRow.parentNode) toast.appendChild(actionRow);
        const buttonElement = document.createElement('button');
        buttonElement.className = primary ? styles.actionPrimary : styles.action;
        buttonElement.type = 'button';
        buttonElement.textContent = button.label;
        buttonElement.addEventListener('click', event => {
            event.stopPropagation();
            if (button.onClick) button.onClick();
            if (button.dismiss !== false) dismiss();
        });
        actionRow.appendChild(buttonElement);
        return buttonElement;
    };

    buttons.forEach((button, index) => addButton(button, index === 0));

    toast.addEventListener('click', () => {
        if (onClick) onClick();
        // Persistent cards are dismissed via their explicit actions.
        if (!persistent) dismiss();
    });

    const item = {toast, persistent, sequence: ++sequence};
    items.push(item);
    getContainer().appendChild(toast);
    orderToasts();
    requestAnimationFrame(() => toast.classList.add(styles.visible));

    const effectiveDuration = typeof duration === 'number' ? duration : (persistent ? 0 : 3);
    if (effectiveDuration > 0) {
        timer = setTimeout(() => {
            if (onTimeout) onTimeout();
            dismiss();
        }, effectiveDuration * 1000);
    }

    return {
        dismiss,
        addButton: (button, primary = false) => addButton(button, primary)
    };
};

export default showToast;
