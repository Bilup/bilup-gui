import PropTypes from 'prop-types';
import React, {useState} from 'react';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';
import {Copy, LogIn, LogOut, Plus} from 'lucide-react';

import Modal from '../../containers/modal.jsx';
import showToast from '../../lib/toast';

import styles from './collaboration-modal.css';

const messages = defineMessages({
    title: {
        defaultMessage: 'Collaboration',
        description: 'Title of the live collaboration window',
        id: 'tw.collaboration.title'
    },
    create: {
        defaultMessage: 'Create room',
        description: 'Button that creates a collaboration room',
        id: 'tw.collaboration.create'
    },
    join: {
        defaultMessage: 'Join room',
        description: 'Button that joins a collaboration room',
        id: 'tw.collaboration.join'
    },
    leave: {
        defaultMessage: 'Leave room',
        description: 'Button that leaves the collaboration room',
        id: 'tw.collaboration.leave'
    },
    roomCode: {
        defaultMessage: 'Room code',
        description: 'Label for the collaboration room code input',
        id: 'tw.collaboration.roomCode'
    },
    username: {
        defaultMessage: 'Your name',
        description: 'Label for the collaboration display name input',
        id: 'tw.collaboration.username'
    },
    copyLink: {
        defaultMessage: 'Copy invite link',
        description: 'Button that copies the collaboration invite link',
        id: 'tw.collaboration.copyLink'
    },
    copied: {
        defaultMessage: 'Invite link copied',
        description: 'Toast shown after copying a collaboration invite link',
        id: 'tw.collaboration.copied'
    },
    members: {
        defaultMessage: 'In this room',
        description: 'Heading above the list of collaboration members',
        id: 'tw.collaboration.members'
    },
    host: {
        defaultMessage: 'Host',
        description: 'Badge shown next to the collaboration room host',
        id: 'tw.collaboration.host'
    },
    connecting: {
        defaultMessage: 'Connecting…',
        description: 'Status shown while connecting to a collaboration room',
        id: 'tw.collaboration.connecting'
    },
    createHint: {
        defaultMessage: 'Start a room and share the invite link with the people you want to build with.',
        description: 'Explanation shown before creating a collaboration room',
        id: 'tw.collaboration.createHint'
    },
    joinHint: {
        defaultMessage: 'Enter a room code to join an existing collaboration.',
        description: 'Explanation shown before joining a collaboration room',
        id: 'tw.collaboration.joinHint'
    },
    error: {
        defaultMessage: 'Could not connect.',
        description: 'Fallback collaboration connection error',
        id: 'tw.collaboration.error'
    }
});

const initials = name => (name || '?').trim()
    .charAt(0)
    .toUpperCase();

const makeRoomCode = () => {
    const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
    let code = '';
    const values = new Uint32Array(7);
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
        window.crypto.getRandomValues(values);
        for (let i = 0; i < values.length; i++) code += alphabet[values[i] % alphabet.length];
    } else {
        for (let i = 0; i < 7; i++) code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    return code;
};

const CollaborationModal = props => {
    const {
        intl,
        visible,
        isConnected,
        isConnecting,
        isHost,
        roomId,
        users,
        error,
        defaultUsername,
        initialRoomCode,
        onClose,
        onCreate,
        onJoin,
        onLeave
    } = props;

    const [username, setUsername] = useState(defaultUsername || '');
    const [roomCode, setRoomCode] = useState(initialRoomCode || '');

    if (!visible) return null;

    const submitJoin = e => {
        e.preventDefault();
        if (isConnecting || !username.trim() || !roomCode.trim()) return;
        onJoin(roomCode.trim().toLowerCase(), username.trim());
    };

    const submitCreate = () => {
        if (isConnecting || !username.trim()) return;
        onCreate(makeRoomCode(), username.trim());
    };

    const copyInvite = async () => {
        const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
        try {
            await navigator.clipboard.writeText(url);
            showToast({text: intl.formatMessage(messages.copied), duration: 2.5});
        } catch (e) {
            showToast({text: url, duration: 5});
        }
    };

    return (
        <Modal
            className={styles.modalContent}
            contentLabel={intl.formatMessage(messages.title)}
            id="collaborationWindow"
            minHeight={360}
            minWidth={480}
            onRequestClose={onClose}
        >
            <div className={styles.body}>
                {isConnected ? (
                    <div className={styles.connected}>
                        <div className={styles.roomRow}>
                            <div>
                                <div className={styles.label}>
                                    {intl.formatMessage(messages.roomCode)}
                                </div>
                                <div className={styles.roomCode}>{roomId}</div>
                            </div>
                            <button
                                className={styles.secondaryButton}
                                type="button"
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={copyInvite}
                            >
                                <Copy size={15} />
                                {intl.formatMessage(messages.copyLink)}
                            </button>
                        </div>

                        <div className={styles.label}>
                            {intl.formatMessage(messages.members)}
                        </div>
                        <ul className={styles.memberList}>
                            {users.map(user => (
                                <li
                                    className={styles.member}
                                    key={user.id}
                                >
                                    <span
                                        className={styles.avatar}
                                        style={{backgroundColor: `hsl(${user.id.charCodeAt(1) * 37 % 360}, 55%, 45%)`}}
                                    >
                                        {initials(user.username)}
                                    </span>
                                    <span className={styles.memberName}>{user.username}</span>
                                    {user.isHost && (
                                        <span className={styles.hostBadge}>
                                            {intl.formatMessage(messages.host)}
                                        </span>
                                    )}
                                </li>
                            ))}
                        </ul>

                        <button
                            className={styles.dangerButton}
                            type="button"
                            onClick={onLeave}
                        >
                            <LogOut size={16} />
                            {intl.formatMessage(messages.leave)}
                        </button>
                    </div>
                ) : (
                    <div className={styles.joinForm}>
                        <p className={styles.hint}>
                            {intl.formatMessage(messages.createHint)}
                        </p>
                        <label className={styles.field}>
                            <span className={styles.label}>
                                {intl.formatMessage(messages.username)}
                            </span>
                            <input
                                className={styles.input}
                                maxLength={60}
                                type="text"
                                value={username}
                                // eslint-disable-next-line react/jsx-no-bind
                                onChange={e => setUsername(e.target.value)}
                            />
                        </label>
                        <button
                            className={styles.primaryButton}
                            disabled={isConnecting || !username.trim()}
                            type="button"
                            // eslint-disable-next-line react/jsx-no-bind
                            onClick={submitCreate}
                        >
                            <Plus size={16} />
                            {intl.formatMessage(messages.create)}
                        </button>

                        <div className={styles.divider} />

                        <p className={styles.hint}>
                            {intl.formatMessage(messages.joinHint)}
                        </p>
                        <form
                            className={styles.joinRow}
                            // eslint-disable-next-line react/jsx-no-bind
                            onSubmit={submitJoin}
                        >
                            <label className={styles.field}>
                                <span className={styles.label}>
                                    {intl.formatMessage(messages.roomCode)}
                                </span>
                                <input
                                    className={styles.input}
                                    maxLength={32}
                                    placeholder="abc123"
                                    type="text"
                                    value={roomCode}
                                    // eslint-disable-next-line react/jsx-no-bind
                                    onChange={e => setRoomCode(e.target.value.toLowerCase())}
                                />
                            </label>
                            <button
                                className={styles.secondaryButton}
                                disabled={isConnecting || !username.trim() || !roomCode.trim()}
                                type="submit"
                            >
                                <LogIn size={16} />
                                {intl.formatMessage(messages.join)}
                            </button>
                        </form>
                    </div>
                )}

                {isConnecting && (
                    <div className={styles.status}>
                        {intl.formatMessage(messages.connecting)}
                    </div>
                )}
                {error && (
                    <div className={styles.error}>
                        {intl.formatMessage(messages.error)} {error}
                    </div>
                )}
                {isHost && isConnected && (
                    <div className={styles.hostNote}>
                        <FormattedMessage
                            defaultMessage={
                                'You are hosting this room. Keep this tab open while ' +
                                'people are collaborating.'
                            }
                            description="Note shown to the collaboration room host"
                            id="tw.collaboration.hostNote"
                        />
                    </div>
                )}
            </div>
        </Modal>
    );
};

CollaborationModal.propTypes = {
    intl: intlShape,
    visible: PropTypes.bool,
    isConnected: PropTypes.bool,
    isConnecting: PropTypes.bool,
    isHost: PropTypes.bool,
    roomId: PropTypes.string,
    users: PropTypes.arrayOf(PropTypes.shape({
        id: PropTypes.string,
        username: PropTypes.string,
        isHost: PropTypes.bool
    })),
    error: PropTypes.string,
    defaultUsername: PropTypes.string,
    initialRoomCode: PropTypes.string,
    onClose: PropTypes.func,
    onCreate: PropTypes.func,
    onJoin: PropTypes.func,
    onLeave: PropTypes.func
};

CollaborationModal.defaultProps = {
    visible: false,
    isConnected: false,
    isConnecting: false,
    isHost: false,
    users: []
};

export default injectIntl(CollaborationModal);
