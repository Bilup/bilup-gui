const OPEN_COLLABORATION_MODAL = 'scratch-gui/collaboration/OPEN_COLLABORATION_MODAL';
const CLOSE_COLLABORATION_MODAL = 'scratch-gui/collaboration/CLOSE_COLLABORATION_MODAL';
const SET_COLLABORATION_CONNECTING = 'scratch-gui/collaboration/SET_COLLABORATION_CONNECTING';
const SET_COLLABORATION_CONNECTED = 'scratch-gui/collaboration/SET_COLLABORATION_CONNECTED';
const SET_COLLABORATION_USERS = 'scratch-gui/collaboration/SET_COLLABORATION_USERS';
const SET_COLLABORATION_ERROR = 'scratch-gui/collaboration/SET_COLLABORATION_ERROR';
const SET_COLLABORATION_ROOM = 'scratch-gui/collaboration/SET_COLLABORATION_ROOM';
const RESET_COLLABORATION = 'scratch-gui/collaboration/RESET_COLLABORATION';

const initialState = {
    modalVisible: false,
    isConnecting: false,
    isConnected: false,
    isHost: false,
    roomId: null,
    users: [],
    error: null
};

const reducer = (state = initialState, action) => {
    switch (action.type) {
    case OPEN_COLLABORATION_MODAL:
        return Object.assign({}, state, {modalVisible: true, error: null});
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
            error: action.connected ? null : state.error
        });
    case SET_COLLABORATION_USERS:
        return Object.assign({}, state, {users: action.users || []});
    case SET_COLLABORATION_ERROR:
        return Object.assign({}, state, {error: action.error, isConnecting: false});
    case SET_COLLABORATION_ROOM:
        return Object.assign({}, state, {roomId: action.roomId});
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
const setCollaborationError = error => ({type: SET_COLLABORATION_ERROR, error});
const setCollaborationRoom = roomId => ({type: SET_COLLABORATION_ROOM, roomId});
const resetCollaboration = () => ({type: RESET_COLLABORATION});

export {
    OPEN_COLLABORATION_MODAL,
    CLOSE_COLLABORATION_MODAL,
    SET_COLLABORATION_CONNECTING,
    SET_COLLABORATION_CONNECTED,
    SET_COLLABORATION_USERS,
    SET_COLLABORATION_ERROR,
    SET_COLLABORATION_ROOM,
    RESET_COLLABORATION,
    initialState as collaborationInitialState,
    openCollaborationModal,
    closeCollaborationModal,
    setCollaborationConnecting,
    setCollaborationConnected,
    setCollaborationUsers,
    setCollaborationError,
    setCollaborationRoom,
    resetCollaboration
};

export default reducer;
