/**
 * Collaboration avatars.
 *
 * Bilup does not currently expose account avatars to the editor, so the
 * presence UI falls back to colored initials. Keeping this module as the
 * single lookup point makes adding account avatars later a one-file change.
 * @returns {null} No avatar URL is available yet.
 */
const avatarForCollabUser = () => null;

/**
 * Deterministic, compact FNV-1a hash for username colors. The same username
 * always gets the same avatar color on every client.
 * @param {string} username Display name.
 * @returns {string} CSS color.
 */
const avatarColor = username => {
    const text = String(username || '');
    let hash = 2166136261;
    for (let index = 0; index < text.length; index++) {
        hash ^= text.charCodeAt(index);
        hash = Math.imul(hash, 16777619);
    }
    const hue = (hash >>> 0) % 360;
    return `hsl(${hue}, 62%, 45%)`;
};

export {avatarForCollabUser, avatarColor};
