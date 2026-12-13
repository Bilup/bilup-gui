import PropTypes from 'prop-types';
import React, {useState} from 'react';
import classNames from 'classnames';
import {defineMessages, FormattedMessage, injectIntl, intlShape} from 'react-intl';
import {Copy, Eye, EyeOff, LogIn, LogOut, Plus} from 'lucide-react';

import Modal from '../../containers/modal.jsx';
import showToast from '../../lib/toast';
import {ERROR} from '../../lib/collaboration/error-codes.js';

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
    copyRoomCode: {
        defaultMessage: 'Copy room code',
        description: 'Button that copies the collaboration room code',
        id: 'tw.collaboration.copyRoomCode'
    },
    copiedRoomCode: {
        defaultMessage: 'Room code copied',
        description: 'Toast shown after copying the room code',
        id: 'tw.collaboration.copiedRoomCode'
    },
    username: {
        defaultMessage: 'Your name',
        description: 'Label for the collaboration display name input',
        id: 'tw.collaboration.username'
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
    ipHint: {
        defaultMessage: 'IP address of an unverified custom username',
        description: 'Tooltip explaining the IP shown for a guest without a trusted Bilup account',
        id: 'tw.collaboration.ipHint'
    },
    extensionRequests: {
        defaultMessage: 'Extension requests',
        description: 'Heading above pending collaboration extension requests',
        id: 'tw.collaboration.extensionRequests'
    },
    extensionWantsToLoad: {
        defaultMessage: 'wants to load an extension',
        description: 'Text next to a collaborator requesting an extension',
        id: 'tw.collaboration.extensionWantsToLoad'
    },
    builtInExtension: {
        defaultMessage: 'Built-in extension',
        description: 'Label for a built-in extension approval request',
        id: 'tw.collaboration.builtInExtension'
    },
    loadingSource: {
        defaultMessage: 'Loading source code…',
        description: 'Status while fetching a custom extension source',
        id: 'tw.collaboration.loadingSource'
    },
    sourceUnavailable: {
        defaultMessage: 'Could not load the extension source code.',
        description: 'Error shown when custom extension source cannot be fetched',
        id: 'tw.collaboration.sourceUnavailable'
    },
    sourceTruncated: {
        defaultMessage: 'The extension source is too large to review completely.',
        description: 'Warning shown when custom extension source exceeds the display limit',
        id: 'tw.collaboration.sourceTruncated'
    },
    sourceRequired: {
        defaultMessage: 'The full source must load successfully before this extension can be approved.',
        description: 'Explanation why approval is disabled without full source',
        id: 'tw.collaboration.sourceRequired'
    },
    editLocks: {
        defaultMessage: 'Editing rights',
        description: 'Heading above active costume or sound editing locks',
        id: 'tw.collaboration.editLocks'
    },
    giveEditingRights: {
        defaultMessage: 'Give to',
        description: 'Button prefix for handing over costume or sound editing rights',
        id: 'tw.collaboration.giveEditingRights'
    },
    costumeNumber: {
        defaultMessage: 'costume {index}',
        description: 'Label for a locked costume by number',
        id: 'tw.collaboration.costumeNumber'
    },
    soundNumber: {
        defaultMessage: 'sound {index}',
        description: 'Label for a locked sound by number',
        id: 'tw.collaboration.soundNumber'
    },
    followMember: {
        defaultMessage: 'Follow',
        description: 'Button that continuously follows a collaborator cursor',
        id: 'tw.collaboration.followMember'
    },
    stopFollowing: {
        defaultMessage: 'Stop following',
        description: 'Button that stops following a collaborator',
        id: 'tw.collaboration.stopFollowing'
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
    },
    publicRoom: {
        defaultMessage: 'Public',
        description: 'Public collaboration room option',
        id: 'tw.collaboration.public'
    },
    privateRoom: {
        defaultMessage: 'Private',
        description: 'Private collaboration room option',
        id: 'tw.collaboration.private'
    },
    privacy: {
        defaultMessage: 'Room access',
        description: 'Label for the collaboration room privacy setting',
        id: 'tw.collaboration.privacy'
    },
    joinRequests: {
        defaultMessage: 'Join requests',
        description: 'Heading above pending collaboration join requests',
        id: 'tw.collaboration.joinRequests'
    },
    approve: {
        defaultMessage: 'Approve',
        description: 'Button that approves a collaboration join request',
        id: 'tw.collaboration.approve'
    },
    deny: {
        defaultMessage: 'Deny',
        description: 'Button that denies a collaboration join request',
        id: 'tw.collaboration.deny'
    },
    kick: {
        defaultMessage: 'Remove',
        description: 'Button that removes a member from the collaboration room',
        id: 'tw.collaboration.kick'
    },
    waitingTitle: {
        defaultMessage: 'Waiting for the host',
        description: 'Title shown while waiting for a private room host to approve a join',
        id: 'tw.collaboration.waitingTitle'
    },
    waitingHint: {
        defaultMessage: 'The host needs to approve your request before you can edit together.',
        description: 'Explanation shown while waiting for collaboration approval',
        id: 'tw.collaboration.waitingHint'
    },
    cancel: {
        defaultMessage: 'Cancel',
        description: 'Button that cancels a pending collaboration join request',
        id: 'tw.collaboration.cancel'
    }
});

const errorMessages = defineMessages({
    badFrame: {
        defaultMessage: 'The collaboration server sent an invalid response.',
        id: 'tw.collaboration.errors.badFrame'
    },
    badJson: {
        defaultMessage: 'The collaboration server sent malformed data.',
        id: 'tw.collaboration.errors.badJson'
    },
    unknownType: {
        defaultMessage: 'The collaboration server does not understand this request.',
        id: 'tw.collaboration.errors.unknownType'
    },
    invalidUser: {
        defaultMessage: 'Choose a name between 1 and 60 characters.',
        id: 'tw.collaboration.errors.invalidUser'
    },
    unauthorized: {
        defaultMessage: 'This collaboration server requires authorization.',
        id: 'tw.collaboration.errors.unauthorized'
    },
    alreadyInRoom: {
        defaultMessage: 'This connection is already in a collaboration room.',
        id: 'tw.collaboration.errors.alreadyInRoom'
    },
    invalidRoom: {
        defaultMessage: 'Room codes must be 3-32 letters, numbers, _ or -.',
        id: 'tw.collaboration.errors.invalidRoom'
    },
    roomExists: {
        defaultMessage: 'That room is already being hosted.',
        id: 'tw.collaboration.errors.roomExists'
    },
    roomNotFound: {
        defaultMessage: 'That collaboration room does not exist.',
        id: 'tw.collaboration.errors.roomNotFound'
    },
    roomFull: {
        defaultMessage: 'That collaboration room is full.',
        id: 'tw.collaboration.errors.roomFull'
    },
    serverFull: {
        defaultMessage: 'The collaboration server is full right now.',
        id: 'tw.collaboration.errors.serverFull'
    },
    usernameTaken: {
        defaultMessage: 'That username is already in use in this room.',
        id: 'tw.collaboration.errors.usernameTaken'
    },
    badRelay: {
        defaultMessage: 'The collaboration server rejected a message.',
        id: 'tw.collaboration.errors.badRelay'
    },
    notInRoom: {
        defaultMessage: 'Join a collaboration room first.',
        id: 'tw.collaboration.errors.notInRoom'
    },
    peerNotFound: {
        defaultMessage: 'That collaborator has already left the room.',
        id: 'tw.collaboration.errors.peerNotFound'
    },
    forbidden: {
        defaultMessage: 'The collaboration server denied that action.',
        id: 'tw.collaboration.errors.forbidden'
    },
    hostLeft: {
        defaultMessage: 'The room host has left.',
        id: 'tw.collaboration.errors.hostLeft'
    },
    frameTooLarge: {
        defaultMessage: 'A collaboration message was too large.',
        id: 'tw.collaboration.errors.frameTooLarge'
    },
    rateLimited: {
        defaultMessage: 'You are sending collaboration updates too quickly.',
        id: 'tw.collaboration.errors.rateLimited'
    },
    banned: {
        defaultMessage: 'You were removed from this room by the host.',
        id: 'tw.collaboration.errors.banned'
    },
    incompatibleProtocol: {
        defaultMessage: 'This room is running a different collaboration protocol.',
        id: 'tw.collaboration.errors.incompatibleProtocol'
    },
    unknown: {
        defaultMessage: 'Collaboration failed.',
        id: 'tw.collaboration.errors.unknown'
    }
});

const errorMessageByCode = {
    [ERROR.BAD_FRAME]: errorMessages.badFrame,
    [ERROR.BAD_JSON]: errorMessages.badJson,
    [ERROR.UNKNOWN_TYPE]: errorMessages.unknownType,
    [ERROR.INVALID_USER]: errorMessages.invalidUser,
    [ERROR.UNAUTHORIZED]: errorMessages.unauthorized,
    [ERROR.ALREADY_IN_ROOM]: errorMessages.alreadyInRoom,
    [ERROR.INVALID_ROOM]: errorMessages.invalidRoom,
    [ERROR.ROOM_EXISTS]: errorMessages.roomExists,
    [ERROR.ROOM_NOT_FOUND]: errorMessages.roomNotFound,
    [ERROR.ROOM_FULL]: errorMessages.roomFull,
    [ERROR.SERVER_FULL]: errorMessages.serverFull,
    [ERROR.USERNAME_TAKEN]: errorMessages.usernameTaken,
    [ERROR.BAD_RELAY]: errorMessages.badRelay,
    [ERROR.NOT_IN_ROOM]: errorMessages.notInRoom,
    [ERROR.PEER_NOT_FOUND]: errorMessages.peerNotFound,
    [ERROR.FORBIDDEN]: errorMessages.forbidden,
    [ERROR.HOST_LEFT]: errorMessages.hostLeft,
    [ERROR.FRAME_TOO_LARGE]: errorMessages.frameTooLarge,
    [ERROR.RATE_LIMITED]: errorMessages.rateLimited,
    [ERROR.BANNED]: errorMessages.banned,
    [ERROR.INCOMPATIBLE_PROTOCOL]: errorMessages.incompatibleProtocol,
    [ERROR.UNKNOWN]: errorMessages.unknown
};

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
        errorCode,
        defaultUsername,
        privacy,
        pendingRequests,
        extensionRequests,
        editLocks,
        selfId,
        followingUserId,
        waitingForApproval,
        onApprove,
        onApproveExtension,
        onChangePrivacy,
        onClose,
        onCreate,
        onDeny,
        onDenyExtension,
        onGrantEditLock,
        onKick,
        onToggleFollow,
        onJoin,
        onLeave,
        onCancelWait
    } = props;

    const [username, setUsername] = useState(defaultUsername || '');
    const [roomCode, setRoomCode] = useState('');
    const [roomPrivacy, setRoomPrivacy] = useState(privacy || 'public');

    if (!visible) return null;

    const submitJoin = e => {
        e.preventDefault();
        if (isConnecting || !username.trim() || !roomCode.trim()) return;
        onJoin(roomCode.trim().toLowerCase(), username.trim());
    };

    const submitCreate = () => {
        if (isConnecting || !username.trim()) return;
        onCreate(makeRoomCode(), username.trim(), roomPrivacy);
    };

    const formatLockLabel = key => {
        const [kind, , rawIndex] = String(key).split(':');
        const index = Number(rawIndex) + 1;
        return intl.formatMessage(
            kind === 'sound' ? messages.soundNumber : messages.costumeNumber,
            {index}
        );
    };

    const copyRoomCode = async () => {
        try {
            await navigator.clipboard.writeText(roomId);
            showToast({text: intl.formatMessage(messages.copiedRoomCode), duration: 2.5});
        } catch (copyError) {
            showToast({text: roomId, duration: 5});
        }
    };

    return (
        <Modal
            className={classNames(
                styles.modalContent,
                {[styles.joinContent]: !isConnected, [styles.connectedContent]: isConnected}
            )}
            contentLabel={intl.formatMessage(messages.title)}
            id="collaborationWindow"
            minHeight={240}
            minWidth={420}
            onRequestClose={onClose}
            rememberSize={false}
            resizable
        >
            <div className={styles.body}>
                {isConnected ? (
                    <div className={styles.connected}>
                        <div className={styles.roomRow}>
                            <div>
                                <div className={styles.label}>
                                    {intl.formatMessage(messages.roomCode)}
                                </div>
                                <div className={styles.roomCodeLine}>
                                    <div className={styles.roomCode}>{roomId}</div>
                                    <button
                                        className={styles.copyRoomButton}
                                        title={intl.formatMessage(messages.copyRoomCode)}
                                        type="button"
                                        // eslint-disable-next-line react/jsx-no-bind
                                        onClick={copyRoomCode}
                                    >
                                        <Copy size={14} />
                                        {intl.formatMessage(messages.copyRoomCode)}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className={styles.label}>
                            {intl.formatMessage(messages.members)}
                        </div>
                        {isHost && (
                            <div className={styles.privacyRow}>
                                <span className={styles.label}>
                                    {intl.formatMessage(messages.privacy)}
                                </span>
                                <button
                                    className={classNames(
                                        styles.privacyOption,
                                        {[styles.privacyOptionActive]: privacy === 'public'}
                                    )}
                                    type="button"
                                    // eslint-disable-next-line react/jsx-no-bind
                                    onClick={() => onChangePrivacy('public')}
                                >
                                    {intl.formatMessage(messages.publicRoom)}
                                </button>
                                <button
                                    className={classNames(
                                        styles.privacyOption,
                                        {[styles.privacyOptionActive]: privacy === 'private'}
                                    )}
                                    type="button"
                                    // eslint-disable-next-line react/jsx-no-bind
                                    onClick={() => onChangePrivacy('private')}
                                >
                                    {intl.formatMessage(messages.privateRoom)}
                                </button>
                            </div>
                        )}
                        {isHost && pendingRequests.length > 0 && (
                            <div className={styles.requests}>
                                <div className={styles.label}>
                                    {intl.formatMessage(messages.joinRequests)}
                                </div>
                                {pendingRequests.map(request => (
                                    <div
                                        className={styles.request}
                                        key={request.requesterId || request.id}
                                    >
                                        <span className={styles.memberName}>
                                            {request.requesterUsername || request.username}
                                        </span>
                                        <button
                                            className={styles.approveButton}
                                            type="button"
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => onApprove(request.requesterId || request.id)}
                                        >
                                            {intl.formatMessage(messages.approve)}
                                        </button>
                                        <button
                                            className={styles.denyButton}
                                            type="button"
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => onDeny(request.requesterId || request.id)}
                                        >
                                            {intl.formatMessage(messages.deny)}
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                        {isHost && extensionRequests.length > 0 && (
                            <div className={styles.requests}>
                                <div className={styles.label}>
                                    {intl.formatMessage(messages.extensionRequests)}
                                </div>
                                {extensionRequests.map(request => (
                                    <div
                                        className={styles.extensionRequest}
                                        key={request.id}
                                    >
                                        <div className={styles.extensionHeader}>
                                            <strong>{request.username}</strong>
                                            {' '}
                                            {intl.formatMessage(messages.extensionWantsToLoad)}
                                        </div>
                                        <code className={styles.extensionId}>
                                            {request.extensionId}
                                        </code>
                                        {request.custom ? (
                                            request.sourceLoading ? (
                                                <div className={styles.hint}>
                                                    {intl.formatMessage(messages.loadingSource)}
                                                </div>
                                            ) : request.source ? (
                                                <pre className={styles.extensionSource}>
                                                    {request.source}
                                                </pre>
                                            ) : (
                                                <div className={styles.extensionError}>
                                                    {intl.formatMessage(messages.sourceUnavailable)}
                                                    {request.sourceError ? ` (${request.sourceError})` : ''}
                                                </div>
                                            )
                                        ) : (
                                            <div className={styles.hint}>
                                                {intl.formatMessage(messages.builtInExtension)}
                                            </div>
                                        )}
                                        {request.custom && request.sourceTruncated ? (
                                            <div className={styles.extensionError}>
                                                {intl.formatMessage(messages.sourceTruncated)}
                                            </div>
                                        ) : null}
                                        {request.custom && !request.sourceLoading &&
                                            (!request.source || request.sourceTruncated) ? (
                                                <div className={styles.hint}>
                                                    {intl.formatMessage(messages.sourceRequired)}
                                                </div>
                                            ) : null}
                                        <div className={styles.request}>
                                            <button
                                                className={styles.approveButton}
                                                disabled={request.custom && (
                                                    request.sourceLoading ||
                                                    !request.source ||
                                                    request.sourceTruncated
                                                )}
                                                type="button"
                                                // eslint-disable-next-line react/jsx-no-bind
                                                onClick={() => onApproveExtension(request.id)}
                                            >
                                                {intl.formatMessage(messages.approve)}
                                            </button>
                                            <button
                                                className={styles.denyButton}
                                                type="button"
                                                // eslint-disable-next-line react/jsx-no-bind
                                                onClick={() => onDenyExtension(request.id)}
                                            >
                                                {intl.formatMessage(messages.deny)}
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                        {editLocks.filter(lock => isHost || lock.ownerId === selfId).length > 0 && (
                            <div className={styles.requests}>
                                <div className={styles.label}>
                                    {intl.formatMessage(messages.editLocks)}
                                </div>
                                {editLocks
                                    .filter(lock => isHost || lock.ownerId === selfId)
                                    .map(lock => (
                                        <div
                                            className={styles.editLock}
                                            key={lock.key}
                                        >
                                            <div className={styles.extensionHeader}>
                                                <strong>{lock.ownerName}</strong>
                                                {' — '}
                                                {formatLockLabel(lock.key)}
                                            </div>
                                            <div className={styles.lockActions}>
                                                {users
                                                    .filter(user => user.id !== lock.ownerId)
                                                    .map(user => (
                                                        <button
                                                            className={styles.secondaryButton}
                                                            key={user.id}
                                                            type="button"
                                                            // eslint-disable-next-line react/jsx-no-bind
                                                            onClick={() => onGrantEditLock(lock.key, user.id)}
                                                        >
                                                            {intl.formatMessage(messages.giveEditingRights)}
                                                            {' '}
                                                            {user.username}
                                                        </button>
                                                    ))}
                                            </div>
                                        </div>
                                    ))}
                            </div>
                        )}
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
                                    {!user.isHost && !user.trusted && user.ip && (
                                        <span
                                            className={styles.memberIp}
                                            title={intl.formatMessage(messages.ipHint)}
                                        >
                                            {user.ip}
                                        </span>
                                    )}
                                    {user.isHost && (
                                        <span className={styles.hostBadge}>
                                            {intl.formatMessage(messages.host)}
                                        </span>
                                    )}
                                    {user.id !== selfId && (
                                        <span className={styles.memberActions}>
                                            <button
                                                aria-label={followingUserId === user.id ?
                                                    intl.formatMessage(messages.stopFollowing) :
                                                    intl.formatMessage(messages.followMember)}
                                                className={classNames(
                                                    styles.memberAction,
                                                    {[styles.memberActionActive]: followingUserId === user.id}
                                                )}
                                                title={followingUserId === user.id ?
                                                    intl.formatMessage(messages.stopFollowing) :
                                                    intl.formatMessage(messages.followMember)}
                                                type="button"
                                                // eslint-disable-next-line react/jsx-no-bind
                                                onClick={() => {
                                                    onToggleFollow(user.id);
                                                    onClose();
                                                }}
                                            >
                                                {followingUserId === user.id ?
                                                    <EyeOff size={14} /> :
                                                    <Eye size={14} />}
                                            </button>
                                        </span>
                                    )}
                                    {isHost && !user.isHost && (
                                        <button
                                            className={styles.kickButton}
                                            type="button"
                                            // eslint-disable-next-line react/jsx-no-bind
                                            onClick={() => onKick(user.id)}
                                        >
                                            {intl.formatMessage(messages.kick)}
                                        </button>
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
                ) : waitingForApproval ? (
                    <div className={styles.waiting}>
                        <div className={styles.waitingTitle}>
                            {intl.formatMessage(messages.waitingTitle)}
                        </div>
                        <p className={styles.hint}>
                            {intl.formatMessage(messages.waitingHint)}
                        </p>
                        <button
                            className={styles.secondaryButton}
                            type="button"
                            onClick={onCancelWait}
                        >
                            {intl.formatMessage(messages.cancel)}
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
                        <div className={styles.privacyRow}>
                            <span className={styles.label}>
                                {intl.formatMessage(messages.privacy)}
                            </span>
                            <button
                                className={classNames(
                                    styles.privacyOption,
                                    {[styles.privacyOptionActive]: roomPrivacy === 'public'}
                                )}
                                type="button"
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={() => setRoomPrivacy('public')}
                            >
                                {intl.formatMessage(messages.publicRoom)}
                            </button>
                            <button
                                className={classNames(
                                    styles.privacyOption,
                                    {[styles.privacyOptionActive]: roomPrivacy === 'private'}
                                )}
                                type="button"
                                // eslint-disable-next-line react/jsx-no-bind
                                onClick={() => setRoomPrivacy('private')}
                            >
                                {intl.formatMessage(messages.privateRoom)}
                            </button>
                        </div>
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
                        {errorMessageByCode[errorCode] ?
                            intl.formatMessage(errorMessageByCode[errorCode]) :
                            `${intl.formatMessage(messages.error)} ${error}`}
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
        isHost: PropTypes.bool,
        trusted: PropTypes.bool,
        ip: PropTypes.string
    })),
    privacy: PropTypes.string,
    pendingRequests: PropTypes.array,
    extensionRequests: PropTypes.array,
    editLocks: PropTypes.array,
    selfId: PropTypes.string,
    followingUserId: PropTypes.string,
    waitingForApproval: PropTypes.bool,
    error: PropTypes.string,
    errorCode: PropTypes.number,
    defaultUsername: PropTypes.string,
    onApprove: PropTypes.func,
    onApproveExtension: PropTypes.func,
    onChangePrivacy: PropTypes.func,
    onClose: PropTypes.func,
    onCreate: PropTypes.func,
    onDeny: PropTypes.func,
    onDenyExtension: PropTypes.func,
    onGrantEditLock: PropTypes.func,
    onKick: PropTypes.func,
    onToggleFollow: PropTypes.func,
    onJoin: PropTypes.func,
    onLeave: PropTypes.func,
    onCancelWait: PropTypes.func
};

CollaborationModal.defaultProps = {
    visible: false,
    isConnected: false,
    isConnecting: false,
    isHost: false,
    users: [],
    privacy: 'public',
    pendingRequests: [],
    extensionRequests: [],
    editLocks: [],
    selfId: null,
    followingUserId: null,
    waitingForApproval: false
};

export default injectIntl(CollaborationModal);
