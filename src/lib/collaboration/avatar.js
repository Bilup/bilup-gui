/**
 * Collaboration avatars.
 *
 * Bilup does not currently expose account avatars to the editor, so the
 * presence UI falls back to colored initials. Keeping this module as the
 * single lookup point makes adding account avatars later a one-file change.
 * @returns {null} No avatar URL is available yet.
 */
const avatarForCollabUser = () => null;

export {avatarForCollabUser};
