import styles from './toast.css';

let container = null;

const getContainer = () => {
    if (!container) {
        container = document.createElement('div');
        container.className = styles.container;
        document.body.appendChild(container);
    }
    return container;
};

/**
 * Show a notification in the bottom right corner.
 * @param {object} options toast options
 * @param {string} options.text text to display
 * @param {string} [options.textColor] CSS color for the text
 * @param {string} [options.image] image URL or data URI to display alongside the text
 * @param {number} [options.duration] seconds before automatically dismissing; 0 keeps it open
 * @returns {{dismiss: function}} function that dismisses the toast
 */
const showToast = ({text = '', textColor, image, duration = 3} = {}) => {
    const toast = document.createElement('div');
    toast.className = styles.toast;
    toast.setAttribute('role', 'status');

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

    let dismissed = false;
    let timer = null;
    const dismiss = () => {
        if (dismissed) return;
        dismissed = true;
        clearTimeout(timer);
        toast.classList.remove(styles.visible);
        toast.classList.add(styles.leaving);
        setTimeout(() => {
            toast.remove();
            if (container && container.childElementCount === 0) {
                container.remove();
                container = null;
            }
        }, 200);
    };

    toast.addEventListener('click', dismiss);

    getContainer().appendChild(toast);
    requestAnimationFrame(() => toast.classList.add(styles.visible));

    if (typeof duration === 'number' && duration > 0) {
        timer = setTimeout(dismiss, duration * 1000);
    }

    return {dismiss};
};

export default showToast;
