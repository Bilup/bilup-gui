import Emitter from './emitter.js';
import {
    PROTOCOL_VERSION,
    KIND,
    CTRL,
    SNAPSHOT,
    makeOp,
    makeReject,
    makeCtrl,
    PRESENCE,
    OP
} from './protocol.js';

const OP_LOG_SIZE = 512;
const MAX_LOCKS_PER_PEER = 4;
const LOCK_TRANSFER_TIMEOUT_MS = 15000;
// How long a kicked peer stays blacklisted. The kicked client stops its own
// redial loop, but the ban backstops the (rare) case where the KICK message
// is lost in the channel close, so the peer cannot silently re-join.
const BAN_DURATION_MS = 60000;

/**
 * The room authority. Runs on the host peer: sequences every operation,
 * relays them (and presence) to all clients, owns join/approval/kick and
 * the users list, and answers gap-replay requests from its op log.
 *
 * All host state changes flow through here exactly once — there is a
 * single relay path.
 *
 * Events:
 *  - 'user-joined' (user) / 'user-left' (user) / 'users-updated' ({users})
 *  - 'join-request-received' ({requesterId, requesterUsername})
 *  - 'join-request-cancelled' ({requesterId, requesterUsername})
 *  - 'snapshot-needed' ({peerId}) — a newly approved client needs the project
 *  - 'snapshot-skipped' ({peerId}) — reconnecting client caught up from the log
 *  - 'snapshot-message' (peerId, envelope) — snapshot channel traffic
 *  - 'asset-message' (peerId, envelope) — asset channel traffic
 *  - 'presence' (peerId, envelope) — presence traffic (also relayed)
 *  - 'op-applied' (envelope) — a client op was sequenced and applied locally
 *  - 'session-ready' () — every approved client finished onboarding
 *  - 'room-privacy-changed' (privacy)
 */
class HostSession extends Emitter {
    /**
     * @param {object} options Options.
     * @param {Transport} options.transport Transport (must not be started yet).
     * @param {OpApplier} options.applier Applies sequenced ops to the host doc.
     * @param {string} options.roomId Room id.
     * @param {string} options.username Host's display name.
     * @param {string} [options.privacy] 'public' or 'private'.
     */
    constructor ({transport, applier, roomId, username, handle, privacy}) {
        super();
        this.transport = transport;
        this.applier = applier;
        this.roomId = roomId;
        this.username = username;
        this.handle = handle || null;
        this.privacy = privacy === 'private' ? 'private' : 'public';

        this.seq = 0;
        this.opLog = [];
        this.users = new Map();
        this.pendingJoinRequests = new Map();
        this.pendingSyncs = new Set();
        this.extensionRequests = new Map();
        this._extensionRequestsByPeer = new Map();
        this.editLocks = new Map();
        this.lockTransferRequests = new Map();
        this._lockTransferCounter = 0;
        this.presenceCache = new Map();
        this._extensionRequestCounter = 0;
        this._proposalQueues = new Map();
        this._clientOpCounter = 0;
        this._started = false;
        // peerId -> expiry timestamp, for peers kicked by the host.
        this._bannedPeers = new Map();

        this._onMessage = this._onMessage.bind(this);
        this._onPeerDisconnected = this._onPeerDisconnected.bind(this);
    }

    /**
     * Register with the broker and start accepting clients.
     * @returns {Promise<string>} Our peer id.
     */
    async start () {
        const id = await this.transport.host(this.roomId, {
            username: this.username,
            handle: this.handle
        });
        this._started = true;
        this.transport.on('message', this._onMessage);
        this.transport.on('peer-disconnected', this._onPeerDisconnected);

        const hostUser = {id, username: this.username, isHost: true};
        if (this.handle) hostUser.handle = this.handle;
        this.users.set(id, hostUser);
        this.emit('user-joined', hostUser);
        this._emitUsersUpdated();
        return id;
    }

    destroy () {
        if (this._started) {
            // Tell clients the room is over; they surface "host left".
            try {
                this.transport.broadcast(makeCtrl(CTRL.USER_LEFT, {id: this.id}));
            } catch (e) {
                // Transport already gone.
            }
        }
        this._started = false;
        this.transport.off('message', this._onMessage);
        this.transport.off('peer-disconnected', this._onPeerDisconnected);
        this.users.clear();
        this.pendingJoinRequests.clear();
        this.pendingSyncs.clear();
        this.extensionRequests.clear();
        this._extensionRequestsByPeer.clear();
        this.editLocks.clear();
        for (const request of this.lockTransferRequests.values()) {
            if (request.timer) clearTimeout(request.timer);
        }
        this.lockTransferRequests.clear();
        this._proposalQueues.clear();
        this._bannedPeers.clear();
        this.removeAllListeners();
    }

    get id () {
        return this.transport.id;
    }

    getUsers () {
        return Array.from(this.users.values());
    }

    getPendingJoinRequests () {
        return Array.from(this.pendingJoinRequests.values())
            .map(({id, username, handle}) => ({id, username, handle}));
    }

    isClientApproved (peerId) {
        return this.users.has(peerId) && peerId !== this.id;
    }

    /**
     * Sequence and broadcast an op that originated on the host itself.
     * The host's own document has already been mutated (capture is
     * post-hoc), so this does not re-apply.
     * @param {string} type Op type.
     * @param {object} payload Op payload.
     * @returns {object} The sequenced op envelope.
     */
    submitLocal (type, payload) {
        this._clientOpCounter++;
        const op = makeOp(type, payload, {
            seq: ++this.seq,
            clientId: this.id,
            clientOpId: this._clientOpCounter
        });
        this._appendToLog(op);
        this.transport.broadcast(op);
        return op;
    }

    /**
     * Broadcast a presence envelope from the host itself.
     * @param {object} envelope Presence envelope (payload.userId is stamped).
     */
    submitLocalPresence (envelope) {
        envelope.payload.userId = this.id;
        this._rememberPresence(this.id, envelope);
        this.transport.broadcast(envelope);
    }

    _rememberPresence (peerId, envelope) {
        if (envelope.type === PRESENCE.CURSOR_LEAVE) {
            const cached = this.presenceCache.get(peerId);
            if (cached) {
                cached.delete(PRESENCE.CURSOR);
                cached.delete(PRESENCE.CURSOR_CHAT);
            }
            return;
        }
        if (envelope.type !== PRESENCE.CURSOR &&
            envelope.type !== PRESENCE.CURSOR_CHAT &&
            envelope.type !== PRESENCE.EDITING_TARGET) {
            return;
        }
        let cached = this.presenceCache.get(peerId);
        if (!cached) {
            cached = new Map();
            this.presenceCache.set(peerId, cached);
        }
        cached.set(envelope.type, envelope);
    }

    _sendCachedPresence (peerId) {
        for (const envelopes of this.presenceCache.values()) {
            for (const envelope of envelopes.values()) {
                this.transport.send(peerId, envelope);
            }
        }
    }

    approveJoinRequest (requesterId) {
        const request = this.pendingJoinRequests.get(requesterId);
        if (!request) return;
        this.pendingJoinRequests.delete(requesterId);
        this._admitClient(requesterId, request.username, request.lastAppliedSeq, request.handle);
    }

    denyJoinRequest (requesterId, reason = 'Host denied your request') {
        const request = this.pendingJoinRequests.get(requesterId);
        // Always tear down the pending connection — even when the request is
        // already gone, the requester must not be left hanging (or redialing).
        this.pendingJoinRequests.delete(requesterId);
        this.transport.send(requesterId, makeCtrl(CTRL.JOIN_DENIED, {reason}));
        this.transport.closeConnection(requesterId);
        if (request) {
            this.emit('join-request-cancelled', {
                requesterId,
                requesterUsername: request.username
            });
        }
    }

    kickUser (peerId, reason = 'You were removed from the room') {
        // Never allow kicking the room owner.
        if (peerId === this.id) return;
        // Ban before closing so a reconnect racing the channel close (or a
        // lost KICK message) cannot re-join.
        this._bannedPeers.set(peerId, Date.now() + BAN_DURATION_MS);
        this.transport.send(peerId, makeCtrl(CTRL.KICK, {reason}));
        this.transport.closeConnection(peerId);
        // If the peer was still awaiting approval (e.g. the host kicked a
        // pending request), drop the pending request as well.
        const request = this.pendingJoinRequests.get(peerId);
        if (request) {
            this.pendingJoinRequests.delete(peerId);
            this.emit('join-request-cancelled', {
                requesterId: peerId,
                requesterUsername: request.username
            });
        }
        // _removeClient no-ops for peers that are not in the users list, so
        // kicking a pending requester is safe.
        this._removeClient(peerId);
    }

    changeRoomPrivacy (privacy) {
        if (privacy !== 'public' && privacy !== 'private') {
            throw new Error('Privacy must be either "public" or "private"');
        }
        this.privacy = privacy;
        this.transport.broadcast(makeCtrl(CTRL.PRIVACY_CHANGED, {privacy}));
        this.emit('room-privacy-changed', privacy);

        // Auto-approve everyone already waiting when the room opens up.
        if (privacy === 'public') {
            Array.from(this.pendingJoinRequests.keys())
                .forEach(requesterId => this.approveJoinRequest(requesterId));
        }
    }

    changeUsername (username) {
        if (this._isUsernameTaken(username, this.id)) return;
        this.username = username;
        const user = this.users.get(this.id);
        if (user) user.username = username;
        this._broadcastUsersList();
        this._emitUsersUpdated();
    }

    /**
     * Mark a client's onboarding as finished (snapshot applied or log
     * replay complete). Fires session-ready once nobody is pending.
     * @param {string} peerId The synced client.
     */
    markClientSynced (peerId) {
        if (!this.pendingSyncs.has(peerId)) return;
        this.pendingSyncs.delete(peerId);
        if (this.pendingSyncs.size === 0) {
            this.transport.broadcast(makeCtrl(CTRL.SESSION_READY, {}));
            this.emit('session-ready');
        }
    }

    /**
     * Ops from the log starting at fromSeq, or null when the log has
     * already aged past it (the client must fully resync).
     * @param {number} fromSeq First wanted sequence number.
     * @returns {Array.<object>|null} Op envelopes, or null.
     */
    opsSince (fromSeq) {
        if (fromSeq > this.seq) return [];
        const oldest = this.opLog.length > 0 ? this.opLog[0].seq : this.seq + 1;
        if (fromSeq < oldest) return null;
        return this.opLog.filter(op => op.seq >= fromSeq);
    }

    _appendToLog (op) {
        this.opLog.push(op);
        if (this.opLog.length > OP_LOG_SIZE) {
            this.opLog.shift();
        }
    }

    _emitUsersUpdated () {
        this.emit('users-updated', {users: this.getUsers()});
    }

    _broadcastUsersList () {
        this.transport.broadcast(makeCtrl(CTRL.USERS_LIST, {users: this.getUsers()}));
    }

    _onMessage (peerId, envelope) {
        switch (envelope.kind) {
        case KIND.CTRL:
            this._onCtrl(peerId, envelope);
            break;
        case KIND.PROPOSE:
            this._onPropose(peerId, envelope);
            break;
        case KIND.PRESENCE:
            this._onPresence(peerId, envelope);
            break;
        case KIND.SNAPSHOT:
            if (!this.isClientApproved(peerId)) return;
            if (envelope.type === SNAPSHOT.COMPLETE) {
                this.markClientSynced(peerId);
            }
            this.emit('snapshot-message', peerId, envelope);
            break;
        case KIND.ASSET:
            if (!this.isClientApproved(peerId)) return;
            this.emit('asset-message', peerId, envelope);
            break;
        default:
            // ops and rejects only ever travel host -> client
            break;
        }
    }

    _onCtrl (peerId, envelope) {
        switch (envelope.type) {
        case CTRL.HELLO:
            this._onHello(peerId, envelope.payload);
            break;
        case CTRL.JOIN_CANCELLED: {
            const request = this.pendingJoinRequests.get(peerId);
            if (request) {
                this.pendingJoinRequests.delete(peerId);
                this.emit('join-request-cancelled', {
                    requesterId: peerId,
                    requesterUsername: request.username
                });
            }
            this.transport.closeConnection(peerId);
            break;
        }
        case CTRL.USERNAME_CHANGE: {
            if (!this.isClientApproved(peerId)) return;
            if (this._isUsernameTaken(envelope.payload.username, peerId)) {
                this.transport.send(peerId, makeCtrl(CTRL.USERS_LIST, {users: this.getUsers()}));
                return;
            }
            const user = this.users.get(peerId);
            if (user) user.username = envelope.payload.username;
            this._broadcastUsersList();
            this._emitUsersUpdated();
            break;
        }
        case CTRL.EDIT_LOCK_REQUEST: {
            if (!this.isClientApproved(peerId)) return;
            this.requestEditLock(peerId, envelope.payload.key);
            break;
        }
        case CTRL.EDIT_LOCK_RELEASE: {
            if (!this.isClientApproved(peerId)) return;
            this.releaseEditLock(peerId, envelope.payload.key);
            break;
        }
        case CTRL.EDIT_LOCK_TRANSFER_REQUEST: {
            if (!this.isClientApproved(peerId)) return;
            this.requestEditLockTransfer(peerId, envelope.payload.key);
            break;
        }
        case CTRL.EDIT_LOCK_TRANSFER_RESPONSE: {
            if (!this.isClientApproved(peerId)) return;
            this.respondEditLockTransfer(
                peerId,
                envelope.payload.requestId,
                envelope.payload.accept
            );
            break;
        }
        case CTRL.OPS_REQUEST: {
            if (!this.isClientApproved(peerId)) return;
            const ops = this.opsSince(envelope.payload.fromSeq);
            if (ops === null) {
                this.transport.send(peerId, makeCtrl(CTRL.RESYNC_REQUIRED, {}));
            } else {
                ops.forEach(op => this.transport.send(peerId, op));
            }
            break;
        }
        default:
            break;
        }
    }

    _isUsernameTaken (username, exceptId) {
        const key = String(username || '')
            .trim()
            .toLowerCase();
        if (!key) return true;
        for (const user of this.users.values()) {
            if (user.id === exceptId) continue;
            if (user.username
                .trim()
                .toLowerCase() === key) return true;
        }
        for (const request of this.pendingJoinRequests.values()) {
            if (request.id === exceptId) continue;
            if (request.username
                .trim()
                .toLowerCase() === key) return true;
        }
        return false;
    }

    _onHello (peerId, payload) {
        if (payload.protocolVersion !== PROTOCOL_VERSION) {
            this.transport.send(peerId, makeCtrl(CTRL.JOIN_DENIED, {
                reason: 'This room is running a different version of the app. ' +
                    'Make sure everyone is on the latest version.'
            }));
            this.transport.closeConnection(peerId);
            return;
        }
        if (this._isBanned(peerId)) {
            // The host kicked this peer; refuse the re-join.
            this.transport.send(peerId, makeCtrl(CTRL.JOIN_DENIED, {
                reason: 'You were removed from the room'
            }));
            this.transport.closeConnection(peerId);
            return;
        }
        if (this._isUsernameTaken(payload.username, peerId)) {
            this.transport.send(peerId, makeCtrl(CTRL.JOIN_DENIED, {
                reason: 'That username is already in use in this room.'
            }));
            this.transport.closeConnection(peerId);
            return;
        }
        if (this.users.has(peerId)) {
            this._admitClient(peerId, payload.username, payload.lastAppliedSeq, payload.handle);
            return;
        }

        if (this.privacy === 'public') {
            this._admitClient(peerId, payload.username, payload.lastAppliedSeq, payload.handle);
        } else {
            this.pendingJoinRequests.set(peerId, {
                id: peerId,
                username: payload.username,
                handle: payload.handle || null,
                lastAppliedSeq: payload.lastAppliedSeq
            });
            this.emit('join-request-received', {
                requesterId: peerId,
                requesterUsername: payload.username
            });
        }
    }

    _admitClient (peerId, username, lastAppliedSeq, handle) {
        const user = {id: peerId, username, isHost: false};
        if (handle) user.handle = handle;
        this.users.set(peerId, user);

        this.transport.send(peerId, makeCtrl(CTRL.JOIN_APPROVED, {hostUsername: this.username}));
        this.transport.send(peerId, makeCtrl(CTRL.USERS_LIST, {users: this.getUsers()}));
        this.transport.send(peerId, makeCtrl(CTRL.EDIT_LOCK_STATE, {locks: this.getEditLocks()}));
        this._sendCachedPresence(peerId);
        this.transport.broadcast(makeCtrl(CTRL.USER_JOINED, {user}), peerId);
        this.emit('user-joined', user);
        this._emitUsersUpdated();

        this.pendingSyncs.add(peerId);

        // A reconnecting client that is still within the op log can catch
        // up from a replay instead of a full snapshot.
        if (typeof lastAppliedSeq === 'number') {
            const ops = this.opsSince(lastAppliedSeq + 1);
            if (ops !== null) {
                ops.forEach(op => this.transport.send(peerId, op));
                this.markClientSynced(peerId);
                this.emit('snapshot-skipped', {peerId});
                return;
            }
        }
        this.emit('snapshot-needed', {peerId});
    }

    getExtensionRequests () {
        return Array.from(this.extensionRequests.values()).map(request => ({
            id: request.id,
            peerId: request.peerId,
            username: request.username,
            extensionId: request.extensionId,
            custom: request.custom
        }));
    }

    getEditLocks () {
        return Array.from(this.editLocks.entries()).map(([key, lock]) => ({
            key,
            ownerId: lock.ownerId,
            ownerName: lock.ownerName
        }));
    }

    _broadcastEditLocks () {
        this.transport.broadcast(makeCtrl(CTRL.EDIT_LOCK_STATE, {locks: this.getEditLocks()}));
        this.emit('edit-locks-updated', {locks: this.getEditLocks()});
    }

    requestEditLock (peerId, key) {
        if (!this.isClientApproved(peerId) && peerId !== this.id) return false;
        const existing = this.editLocks.get(key);
        const user = this.users.get(peerId);
        if (existing) {
            if (existing.ownerId === peerId) return true;
            this.transport.send(peerId, makeCtrl(CTRL.EDIT_LOCK_DENIED, {
                key,
                ownerId: existing.ownerId,
                ownerName: existing.ownerName
            }));
            if (peerId !== this.id) {
                this.transport.send(peerId, makeCtrl(CTRL.EDIT_LOCK_STATE, {locks: this.getEditLocks()}));
            }
            return false;
        }
        const owned = Array.from(this.editLocks.values())
            .filter(lock => lock.ownerId === peerId).length;
        if (owned >= MAX_LOCKS_PER_PEER) return false;
        this.editLocks.set(key, {
            ownerId: peerId,
            ownerName: user ? user.username : ''
        });
        this._broadcastEditLocks();
        return true;
    }

    releaseEditLock (peerId, key) {
        const existing = this.editLocks.get(key);
        if (!existing) return false;
        if (existing.ownerId !== peerId && peerId !== this.id) return false;
        this.editLocks.delete(key);
        this._broadcastEditLocks();
        return true;
    }

    grantEditLock (peerId, key, targetId) {
        const existing = this.editLocks.get(key);
        if (!existing) return false;
        if (existing.ownerId !== peerId && peerId !== this.id) return false;
        const target = this.users.get(targetId);
        if (!target) return false;
        this.editLocks.set(key, {ownerId: targetId, ownerName: target.username});
        this._broadcastEditLocks();
        return true;
    }

    _sendLockTransferResult (request, accepted, reason = '') {
        const payload = {
            requestId: request.requestId,
            key: request.key,
            accepted: Boolean(accepted),
            reason
        };
        if (request.requesterId === this.id) {
            this.emit('edit-lock-transfer-result', Object.assign({
                requesterId: request.requesterId
            }, payload));
        } else {
            this.transport.send(
                request.requesterId,
                makeCtrl(CTRL.EDIT_LOCK_TRANSFER_RESULT, payload)
            );
        }
    }

    requestEditLockTransfer (peerId, key) {
        if (!this.isClientApproved(peerId) && peerId !== this.id) return false;
        const lock = this.editLocks.get(key);
        if (!lock || lock.ownerId === peerId) {
            const requestId = `transfer_${++this._lockTransferCounter}`;
            const request = {
                requestId,
                key,
                requesterId: peerId,
                ownerId: lock ? lock.ownerId : peerId
            };
            this._sendLockTransferResult(
                request,
                false,
                lock ? 'already-owner' : 'not-locked'
            );
            return false;
        }
        for (const existing of this.lockTransferRequests.values()) {
            if (existing.key === key && existing.requesterId === peerId) return true;
        }
        const requester = this.users.get(peerId);
        const requestId = `transfer_${++this._lockTransferCounter}`;
        const expiresAt = Date.now() + LOCK_TRANSFER_TIMEOUT_MS;
        const request = {
            requestId,
            key,
            ownerId: lock.ownerId,
            requesterId: peerId,
            requesterName: requester ? requester.username : '',
            expiresAt,
            timer: null
        };
        request.timer = setTimeout(() => {
            this.respondEditLockTransfer(request.ownerId, requestId, false, 'timeout');
        }, LOCK_TRANSFER_TIMEOUT_MS);
        this.lockTransferRequests.set(requestId, request);
        const ask = {
            requestId,
            key,
            requesterId: peerId,
            requesterName: request.requesterName,
            expiresAt
        };
        if (lock.ownerId === this.id) {
            this.emit('edit-lock-transfer-ask', ask);
        } else {
            this.transport.send(
                lock.ownerId,
                makeCtrl(CTRL.EDIT_LOCK_TRANSFER_ASK, ask)
            );
        }
        return true;
    }

    respondEditLockTransfer (peerId, requestId, accept, reason = '') {
        const request = this.lockTransferRequests.get(requestId);
        if (!request) return false;
        if (peerId !== request.ownerId && peerId !== this.id) return false;
        if (request.timer) clearTimeout(request.timer);
        this.lockTransferRequests.delete(requestId);
        const lock = this.editLocks.get(request.key);
        let accepted = Boolean(accept);
        if (accepted && (!lock || lock.ownerId !== request.ownerId)) {
            accepted = false;
        }
        if (accepted) {
            const target = this.users.get(request.requesterId);
            if (target) {
                this.editLocks.set(request.key, {
                    ownerId: request.requesterId,
                    ownerName: target.username
                });
                this._broadcastEditLocks();
            } else {
                accepted = false;
            }
        }
        this._sendLockTransferResult(
            request,
            accepted,
            accepted ? '' : (reason || 'rejected')
        );
        return accepted;
    }

    _cancelPeerLockTransfers (peerId) {
        for (const request of Array.from(this.lockTransferRequests.values())) {
            if (request.requesterId !== peerId && request.ownerId !== peerId) continue;
            if (request.timer) clearTimeout(request.timer);
            this.lockTransferRequests.delete(request.requestId);
            if (request.ownerId === peerId && request.requesterId !== peerId) {
                this._sendLockTransferResult(request, false, 'owner-left');
            }
        }
    }

    _clearPeerPresence (peerId) {
        this.presenceCache.delete(peerId);
    }

    _clearPeerEditLocks (peerId) {
        let changed = false;
        for (const [key, lock] of this.editLocks) {
            if (lock.ownerId === peerId) {
                this.editLocks.delete(key);
                changed = true;
            }
        }
        if (changed) this._broadcastEditLocks();
    }

    approveExtensionRequest (requestId) {
        const request = this.extensionRequests.get(requestId);
        if (!request) return false;
        this.extensionRequests.delete(requestId);
        this._extensionRequestsByPeer.delete(request.peerId);
        const op = this._applyClientOp(request.peerId, request.envelope);
        if (op) this._drainProposalQueue(request.peerId);
        this.emit('extension-requests-updated', {requests: this.getExtensionRequests()});
        return Boolean(op);
    }

    denyExtensionRequest (requestId, reason = 'The host denied this extension.') {
        const request = this.extensionRequests.get(requestId);
        if (!request) return false;
        this.extensionRequests.delete(requestId);
        this._extensionRequestsByPeer.delete(request.peerId);
        this.transport.send(request.peerId, makeReject(
            request.envelope.clientOpId,
            String(reason).slice(0, 200)
        ));
        this._rejectProposalQueue(request.peerId, reason);
        this.emit('extension-requests-updated', {requests: this.getExtensionRequests()});
        return true;
    }

    _applyClientOp (peerId, envelope) {
        let applied;
        try {
            // Validate/apply first: host order is definitional, and a
            // failing op must not consume a sequence number.
            if (typeof this.applier.validate === 'function') {
                this.applier.validate(envelope.type, envelope.payload);
            }
            applied = this.applier.apply(envelope.type, envelope.payload, {clientId: peerId});
        } catch (error) {
            this.transport.send(peerId, makeReject(
                envelope.clientOpId,
                error && error.message ? error.message.slice(0, 200) : 'rejected'
            ));
            return null;
        }
        const op = makeOp(envelope.type, envelope.payload, {
            seq: ++this.seq,
            clientId: peerId,
            clientOpId: envelope.clientOpId
        });
        this._appendToLog(op);
        this.transport.broadcast(op);
        this.emit('op-applied', op);
        if (op.type === OP.COSTUME_UPDATE || op.type === OP.SOUND_UPDATE) {
            Promise.resolve(applied).then(() => this.emit('asset-applied', op));
        }
        return op;
    }

    _drainProposalQueue (peerId) {
        const queue = this._proposalQueues.get(peerId);
        if (!queue) return;
        while (queue.length > 0) {
            const envelope = queue.shift();
            this._onPropose(peerId, envelope);
            // The next proposal may itself be an extension request. Stop and
            // wait for the host before applying anything after it.
            if (this._extensionRequestsByPeer.has(peerId)) break;
        }
        if (queue.length === 0) this._proposalQueues.delete(peerId);
    }

    _rejectProposalQueue (peerId, reason) {
        const queue = this._proposalQueues.get(peerId);
        if (!queue) return;
        this._proposalQueues.delete(peerId);
        for (const envelope of queue) {
            this.transport.send(peerId, makeReject(
                envelope.clientOpId,
                String(reason || 'rejected').slice(0, 200)
            ));
        }
    }

    _onPropose (peerId, envelope) {
        if (!this.isClientApproved(peerId)) return;

        // An extension request freezes that client's proposal stream. A
        // guest could otherwise load a custom extension and immediately use
        // its blocks before the host approved the script.
        if (this._extensionRequestsByPeer.has(peerId)) {
            if (!this._proposalQueues.has(peerId)) this._proposalQueues.set(peerId, []);
            this._proposalQueues.get(peerId).push(envelope);
            return;
        }

        if (envelope.type === OP.EXTENSION_LOAD) {
            const extensionId = String(envelope.payload.extensionId);
            const user = this.users.get(peerId);
            const request = {
                id: `ext_${++this._extensionRequestCounter}`,
                peerId,
                username: user ? user.username : '',
                extensionId,
                custom: /^(https?:|data:|file:)/i.test(extensionId),
                envelope,
                receivedAt: Date.now()
            };
            this.extensionRequests.set(request.id, request);
            this._extensionRequestsByPeer.set(peerId, request);
            this.emit('extension-request', {
                id: request.id,
                peerId,
                username: request.username,
                extensionId,
                custom: request.custom
            });
            this.emit('extension-requests-updated', {requests: this.getExtensionRequests()});
            return;
        }

        this._applyClientOp(peerId, envelope);
    }

    _onPresence (peerId, envelope) {
        if (!this.isClientApproved(peerId)) return;
        // Stamp the originator; never trust what the client wrote.
        envelope.payload.userId = peerId;
        this._rememberPresence(peerId, envelope);
        this.transport.broadcast(envelope, peerId);
        this.emit('presence', peerId, envelope);
    }

    /**
     * True when the peer was recently kicked; expired bans are dropped lazily.
     * @param {string} peerId Peer id.
     * @returns {boolean} Whether the peer is blacklisted.
     */
    _isBanned (peerId) {
        const expiry = this._bannedPeers.get(peerId);
        if (typeof expiry === 'undefined') return false;
        if (expiry < Date.now()) {
            this._bannedPeers.delete(peerId);
            return false;
        }
        return true;
    }

    _clearPeerExtensionRequests (peerId) {
        const request = this._extensionRequestsByPeer.get(peerId);
        if (request) {
            this.extensionRequests.delete(request.id);
            this._extensionRequestsByPeer.delete(peerId);
            this.emit('extension-requests-updated', {requests: this.getExtensionRequests()});
        }
        this._proposalQueues.delete(peerId);
    }

    _onPeerDisconnected (peerId) {
        this._clearPeerExtensionRequests(peerId);
        this._clearPeerEditLocks(peerId);
        this._clearPeerPresence(peerId);
        this._cancelPeerLockTransfers(peerId);
        const request = this.pendingJoinRequests.get(peerId);
        if (request) {
            this.pendingJoinRequests.delete(peerId);
            this.emit('join-request-cancelled', {
                requesterId: peerId,
                requesterUsername: request.username
            });
            return;
        }
        this._removeClient(peerId);
    }

    _removeClient (peerId) {
        this._clearPeerExtensionRequests(peerId);
        this._clearPeerEditLocks(peerId);
        this._clearPeerPresence(peerId);
        this._cancelPeerLockTransfers(peerId);
        const user = this.users.get(peerId);
        if (!user) return;
        this.users.delete(peerId);
        this.markClientSynced(peerId);
        this.transport.broadcast(makeCtrl(CTRL.USER_LEFT, {id: peerId}));
        this.emit('user-left', user);
        this._emitUsersUpdated();
    }
}

export default HostSession;
