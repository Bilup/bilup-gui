const OPEN_COLLABORATION_MODAL = 'scratch-gui/collaboration/OPEN_COLLABORATION_MODAL';
const CLOSE_COLLABORATION_MODAL = 'scratch-gui/collaboration/CLOSE_COLLABORATION_MODAL';
const SET_COLLABORATION_CONNECTING = 'scratch-gui/collaboration/SET_COLLABORATION_CONNECTING';
const SET_COLLABORATION_CONNECTED = 'scratch-gui/collaboration/SET_COLLABORATION_CONNECTED';
const SET_COLLABORATION_USERS = 'scratch-gui/collaboration/SET_COLLABORATION_USERS';
const SET_COLLABORATION_ERROR = 'scratch-gui/collaboration/SET_COLLABORATION_ERROR';
const SET_COLLABORATION_ROOM = 'scratch-gui/collaboration/SET_COLLABORATION_ROOM';
const SET_COLLABORATION_PRIVACY = 'scratch-gui/collaboration/SET_COLLABORATION_PRIVACY';
const SET_COLLABORATION_WAITING = 'scratch-gui/collaboration/SET_COLLABORATION_WAITING';
const SET_COLLABORATION_PENDING_REQUESTS = 'scratch-gui/collaboration/SET_COLLABORATION_PENDING_REQUESTS';
const SET_COLLABORATION_EXTENSION_REQUESTS = 'scratch-gui/collaboration/SET_COLLABORATION_EXTENSION_REQUESTS';
const SET_COLLABORATION_EDIT_LOCKS = 'scratch-gui/collaboration/SET_COLLABORATION_EDIT_LOCKS';
const SET_COLLABORATION_SELF_ID = 'scratch-gui/collaboration/SET_COLLABORATION_SELF_ID';
const SET_COLLABORATION_FOLLOWING = 'scratch-gui/collaboration/SET_COLLABORATION_FOLLOWING';
const SET_COLLABORATION_LOCK_TRANSFER_ASKS = 'scratch-gui/collaboration/SET_COLLABORATION_LOCK_TRANSFER_ASKS';
const SET_COLLABORATION_LOCK_TRANSFER_PENDING = 'scratch-gui/collaboration/SET_COLLABORATION_LOCK_TRANSFER_PENDING';
const RESET_COLLABORATION = 'scratch-gui/collaboration/RESET_COLLABORATION';

const initialState = {
    modalVisible: false,
    isConnecting: false,
    isConnected: false,
    isHost: false,
    roomId: null,
    users: [],
    error: null,
    errorCode: null,
    privacy: 'public',
    waitingForApproval: false,
    pendingRequests: [],
    extensionRequests: [],
    editLocks: [],
    selfId: null,
    followingUserId: null,
    lockTransferAsks: [],
    lockTransferPendingKey: null
};

const reducer = (state = initialState, action) => {
    switch (action.type) {
    case OPEN_COLLABORATION_MODAL:
        return Object.assign({}, state, {modalVisible: true, error: null, errorCode: null});
    case CLOSE_COLLABORATION_MODAL:
        return Object.assign({}, state, {modalVisible: false});
    case SET_COLLABORATION_CONNECTING:
        return Object.assign({}, state, {
            isConnecting: action.connecting,
            error: action.connecting ? null : state.error
        });
    case SET_COLLABORATION_CONNECTED:
        return Object.assign({}, state, {
            isConnected: action.connected,
            isConnecting: false,
            isHost: action.connected ? action.isHost : false,
            waitingForApproval: action.connected ? false : state.waitingForApproval,
            error: action.connected ? null : state.error,
            errorCode: action.connected ? null : state.errorCode
        });
    case SET_COLLABORATION_USERS:
        return Object.assign({}, state, {users: action.users || []});
    case SET_COLLABORATION_ERROR:
        return Object.assign({}, state, {
            error: action.error,
            errorCode: typeof action.code === 'number' ? action.code : null,
            isConnecting: false
        });
    case SET_COLLABORATION_ROOM:
        return Object.assign({}, state, {roomId: action.roomId});
    case SET_COLLABORATION_PRIVACY:
        return Object.assign({}, state, {privacy: action.privacy || 'public'});
    case SET_COLLABORATION_WAITING:
        return Object.assign({}, state, {waitingForApproval: Boolean(action.waiting)});
    case SET_COLLABORATION_PENDING_REQUESTS:
        return Object.assign({}, state, {pendingRequests: action.requests || []});
    case SET_COLLABORATION_EXTENSION_REQUESTS:
        return Object.assign({}, state, {extensionRequests: action.requests || []});
    case SET_COLLABORATION_EDIT_LOCKS:
        return Object.assign({}, state, {editLocks: action.locks || []});
    case SET_COLLABORATION_SELF_ID:
        return Object.assign({}, state, {selfId: action.selfId});
    case SET_COLLABORATION_FOLLOWING:
        return Object.assign({}, state, {followingUserId: action.userId});
    case SET_COLLABORATION_LOCK_TRANSFER_ASKS:
        return Object.assign({}, state, {lockTransferAsks: action.asks || []});
    case SET_COLLABORATION_LOCK_TRANSFER_PENDING:
        return Object.assign({}, state, {lockTransferPendingKey: action.key});
    case RESET_COLLABORATION:
        return Object.assign({}, initialState, {modalVisible: state.modalVisible});
    default:
        return state;
    }
};

const openCollaborationModal = () => ({type: OPEN_COLLABORATION_MODAL});
const closeCollaborationModal = () => ({type: CLOSE_COLLABORATION_MODAL});
const setCollaborationConnecting = connecting => ({
    type: SET_COLLABORATION_CONNECTING,
    connecting
});
const setCollaborationConnected = (connected, isHost = false) => ({
    type: SET_COLLABORATION_CONNECTED,
    connected,
    isHost
});
const setCollaborationUsers = users => ({type: SET_COLLABORATION_USERS, users});
const setCollaborationError = (error, code = null) => ({
    type: SET_COLLABORATION_ERROR,
    error,
    code
});
const setCollaborationRoom = roomId => ({type: SET_COLLABORATION_ROOM, roomId});
const setCollaborationPrivacy = privacy => ({type: SET_COLLABORATION_PRIVACY, privacy});
const setCollaborationWaiting = waiting => ({type: SET_COLLABORATION_WAITING, waiting});
const setCollaborationPendingRequests = requests => ({
    type: SET_COLLABORATION_PENDING_REQUESTS,
    requests
});
const setCollaborationExtensionRequests = requests => ({
    type: SET_COLLABORATION_EXTENSION_REQUESTS,
    requests
});
const setCollaborationEditLocks = locks => ({type: SET_COLLABORATION_EDIT_LOCKS, locks});
const setCollaborationSelfId = selfId => ({type: SET_COLLABORATION_SELF_ID, selfId});
const setCollaborationFollowing = userId => ({
    type: SET_COLLABORATION_FOLLOWING,
    userId
});
const setCollaborationLockTransferAsks = asks => ({
    type: SET_COLLABORATION_LOCK_TRANSFER_ASKS,
    asks
});
const setCollaborationLockTransferPending = key => ({
    type: SET_COLLABORATION_LOCK_TRANSFER_PENDING,
    key
});
const resetCollaboration = () => ({type: RESET_COLLABORATION});

export {
    OPEN_COLLABORATION_MODAL,
    CLOSE_COLLABORATION_MODAL,
    SET_COLLABORATION_CONNECTING,
    SET_COLLABORATION_CONNECTED,
    SET_COLLABORATION_USERS,
    SET_COLLABORATION_ERROR,
    SET_COLLABORATION_ROOM,
    SET_COLLABORATION_PRIVACY,
    SET_COLLABORATION_WAITING,
    SET_COLLABORATION_PENDING_REQUESTS,
    SET_COLLABORATION_EXTENSION_REQUESTS,
    SET_COLLABORATION_EDIT_LOCKS,
    SET_COLLABORATION_SELF_ID,
    SET_COLLABORATION_FOLLOWING,
    SET_COLLABORATION_LOCK_TRANSFER_ASKS,
    SET_COLLABORATION_LOCK_TRANSFER_PENDING,
    RESET_COLLABORATION,
    initialState as collaborationInitialState,
    openCollaborationModal,
    closeCollaborationModal,
    setCollaborationConnecting,
    setCollaborationConnected,
    setCollaborationUsers,
    setCollaborationError,
    setCollaborationRoom,
    setCollaborationPrivacy,
    setCollaborationWaiting,
    setCollaborationPendingRequests,
    setCollaborationExtensionRequests,
    setCollaborationEditLocks,
    setCollaborationSelfId,
    setCollaborationFollowing,
    setCollaborationLockTransferAsks,
    setCollaborationLockTransferPending,
    resetCollaboration
};

export default reducer;
