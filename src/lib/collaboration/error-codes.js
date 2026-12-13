/**
 * Numeric codes returned by the collaboration server. The server never sends
 * user-facing messages; these are localized in the GUI.
 *
 * Keep in sync with bilup-collab/src/error-codes.js.
 */
const ERROR = {
    BAD_FRAME: 1001,
    BAD_JSON: 1002,
    UNKNOWN_TYPE: 1003,
    INVALID_USER: 1004,
    UNAUTHORIZED: 1005,
    ALREADY_IN_ROOM: 1006,
    INVALID_ROOM: 1010,
    ROOM_EXISTS: 1011,
    ROOM_NOT_FOUND: 1012,
    ROOM_FULL: 1013,
    SERVER_FULL: 1014,
    USERNAME_TAKEN: 1015,
    BAD_RELAY: 1020,
    NOT_IN_ROOM: 1021,
    PEER_NOT_FOUND: 1022,
    FORBIDDEN: 1023,
    HOST_LEFT: 1024,
    FRAME_TOO_LARGE: 1025,
    RATE_LIMITED: 1026,
    BANNED: 1027,
    INCOMPATIBLE_PROTOCOL: 1030,
    UNKNOWN: 1099
};

export {ERROR};
export default ERROR;
