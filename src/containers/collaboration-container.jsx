import PropTypes from 'prop-types';
import React from 'react';
import {connect} from 'react-redux';

import CollaborationModal from '../components/collaboration-modal/collaboration-modal.jsx';
import CollaborationService from '../lib/collaboration/index.js';
import showToast from '../lib/toast';

import {
    closeCollaborationModal,
    openCollaborationModal,
    resetCollaboration,
    setCollaborationConnected,
    setCollaborationConnecting,
    setCollaborationError,
    setCollaborationRoom,
    setCollaborationUsers
} from '../reducers/collaboration';

class CollaborationContainer extends React.Component {
    constructor (props) {
        super(props);
        this.service = CollaborationService.getInstance();
        this.mounted = true;
        this.initialRoomCode = new URLSearchParams(window.location.search).get('room') || '';

        this.handleConnected = this.handleConnected.bind(this);
        this.handleDisconnected = this.handleDisconnected.bind(this);
        this.handleUsers = this.handleUsers.bind(this);
        this.handleError = this.handleError.bind(this);
        this.handleKicked = this.handleKicked.bind(this);
        this.handleHostLeft = this.handleHostLeft.bind(this);
        this.handleReconnecting = this.handleReconnecting.bind(this);
        this.handleCreate = this.handleCreate.bind(this);
        this.handleJoin = this.handleJoin.bind(this);
        this.handleLeave = this.handleLeave.bind(this);
    }

    componentDidMount () {
        this.service.on('connected-to-host', this.handleConnected);
        this.service.on('room-created', this.handleConnected);
        this.service.on('join-approved', this.handleConnected);
        this.service.on('users-updated', this.handleUsers);
        this.service.on('user-joined', this.handleUsers);
        this.service.on('user-left', this.handleUsers);
        this.service.on('disconnected', this.handleDisconnected);
        this.service.on('connection-failed', this.handleError);
        this.service.on('join-denied', this.handleError);
        this.service.on('transport-error', this.handleError);
        this.service.on('kicked-from-room', this.handleKicked);
        this.service.on('host-left', this.handleHostLeft);
        this.service.on('reconnecting', this.handleReconnecting);
        this.service.on('reconnected', this.handleConnected);
        this.syncFromService();
        if (this.initialRoomCode) this.props.onOpen();
    }

    componentWillUnmount () {
        this.mounted = false;
        this.service.off('connected-to-host', this.handleConnected);
        this.service.off('room-created', this.handleConnected);
        this.service.off('join-approved', this.handleConnected);
        this.service.off('users-updated', this.handleUsers);
        this.service.off('user-joined', this.handleUsers);
        this.service.off('user-left', this.handleUsers);
        this.service.off('disconnected', this.handleDisconnected);
        this.service.off('connection-failed', this.handleError);
        this.service.off('join-denied', this.handleError);
        this.service.off('transport-error', this.handleError);
        this.service.off('kicked-from-room', this.handleKicked);
        this.service.off('host-left', this.handleHostLeft);
        this.service.off('reconnecting', this.handleReconnecting);
        this.service.off('reconnected', this.handleConnected);
    }

    syncFromService () {
        if (!this.mounted) return;
        if (this.service.isConnected) {
            this.props.onSetRoom(this.service.roomId);
            this.props.onSetConnected(true, this.service.isHost);
            this.props.onSetUsers(this.service.getConnectedUsers());
        }
    }

    handleConnected () {
        if (!this.mounted) return;
        this.props.onSetRoom(this.service.roomId);
        this.props.onSetConnected(true, this.service.isHost);
        this.props.onSetUsers(this.service.getConnectedUsers());
    }

    handleUsers () {
        if (!this.mounted) return;
        this.props.onSetUsers(this.service.getConnectedUsers());
    }

    handleDisconnected () {
        if (!this.mounted) return;
        this.props.onReset();
    }

    handleError (payload) {
        if (!this.mounted) return;
        const error = payload && payload.error ? payload.error : payload;
        this.props.onReset();
        this.props.onSetError(error && error.message ? error.message : String(error || 'Connection failed'));
    }

    handleKicked (payload) {
        if (!this.mounted) return;
        const reason = payload && payload.reason ? payload.reason : 'You were removed from the room.';
        showToast({text: reason, textColor: '#ff6b6b', duration: 4});
        this.props.onReset();
    }

    handleHostLeft () {
        if (!this.mounted) return;
        showToast({text: 'The host left the room.', textColor: '#ff6b6b', duration: 4});
        this.props.onReset();
    }

    handleReconnecting (info) {
        if (!this.mounted) return;
        showToast({
            text: `Reconnecting to collaboration… (attempt ${info.attempt})`,
            duration: 2
        });
    }

    async handleCreate (roomId, username) {
        await this.connect(roomId, username, true);
    }

    async handleJoin (roomId, username) {
        await this.connect(roomId, username, false);
    }

    async connect (roomId, username, isHost) {
        this.props.onSetConnecting(true);
        this.props.onSetError(null);
        try {
            await this.service.connectToRoom(roomId, username, isHost);
            this.handleConnected();
        } catch (error) {
            this.props.onSetError(error && error.message ? error.message : String(error));
        }
    }

    handleLeave () {
        this.service.disconnect();
        this.props.onReset();
    }

    render () {
        return (
            <CollaborationModal
                defaultUsername={this.props.username}
                error={this.props.error}
                isConnected={this.props.isConnected}
                isConnecting={this.props.isConnecting}
                isHost={this.props.isHost}
                initialRoomCode={this.initialRoomCode}
                roomId={this.props.roomId}
                users={this.props.users}
                visible={this.props.visible}
                onClose={this.props.onClose}
                onCreate={this.handleCreate}
                onJoin={this.handleJoin}
                onLeave={this.handleLeave}
            />
        );
    }
}

CollaborationContainer.propTypes = {
    username: PropTypes.string,
    visible: PropTypes.bool,
    isConnected: PropTypes.bool,
    isConnecting: PropTypes.bool,
    isHost: PropTypes.bool,
    roomId: PropTypes.string,
    users: PropTypes.array,
    error: PropTypes.string,
    onClose: PropTypes.func,
    onOpen: PropTypes.func,
    onSetConnecting: PropTypes.func,
    onSetConnected: PropTypes.func,
    onSetUsers: PropTypes.func,
    onSetError: PropTypes.func,
    onSetRoom: PropTypes.func,
    onReset: PropTypes.func
};

const mapStateToProps = state => {
    const collaboration = state.scratchGui.collaboration;
    return {
        visible: collaboration.modalVisible,
        isConnected: collaboration.isConnected,
        isConnecting: collaboration.isConnecting,
        isHost: collaboration.isHost,
        roomId: collaboration.roomId,
        users: collaboration.users,
        error: collaboration.error,
        username: state.scratchGui.tw && state.scratchGui.tw.username
    };
};

const mapDispatchToProps = dispatch => ({
    onClose: () => dispatch(closeCollaborationModal()),
    onOpen: () => dispatch(openCollaborationModal()),
    onSetConnecting: connecting => dispatch(setCollaborationConnecting(connecting)),
    onSetConnected: (connected, isHost) => dispatch(setCollaborationConnected(connected, isHost)),
    onSetUsers: users => dispatch(setCollaborationUsers(users)),
    onSetError: error => dispatch(setCollaborationError(error)),
    onSetRoom: roomId => dispatch(setCollaborationRoom(roomId)),
    onReset: () => dispatch(resetCollaboration())
});

export default connect(mapStateToProps, mapDispatchToProps)(CollaborationContainer);
