const items = new Map();
const listeners = new Set();

const notify = () => {
    const snapshot = Array.from(items.values())
        .slice()
        .sort((a, b) => (a.order || 0) - (b.order || 0));
    for (const listener of listeners) {
        listener(snapshot);
    }
};

const getAddonMenuItems = () => Array.from(items.values())
    .slice()
    .sort((a, b) => (a.order || 0) - (b.order || 0));

const subscribeAddonMenu = listener => {
    listeners.add(listener);
    listener(getAddonMenuItems());
    return () => listeners.delete(listener);
};

const registerAddonMenuItem = item => {
    items.set(item.id, item);
    notify();
    return {
        remove () {
            items.delete(item.id);
            notify();
        },
        setLabel (label) {
            item.label = label;
            notify();
        }
    };
};

export {
    getAddonMenuItems,
    subscribeAddonMenu,
    registerAddonMenuItem
};
