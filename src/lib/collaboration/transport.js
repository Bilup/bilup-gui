import Emitter from './emitter.js';
import {validateEnvelope} from './protocol.js';

const PRODUCTION_WS_URL = 'wss://collab.bilup.org/collab';
const LOCAL_WS_URL = 'ws://127.0.0.1:8787/collab';
const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_BASE_DELAY_MS = 1000;
const RECONNECT_MAX_DELAY_MS = 16000;

const collabError = (code, message) => {
    const error = new Error(message);
    error.collabCode = code;
    return error;
};

const getDefaultUrl = () => {
    if (typeof window !== 'undefined' && window.BILUP_COLLAB_URL) {
        return window.BILUP_COLLAB_URL;
    }
    if (typeof window !== 'undefined' && window.location) {
        const hostname = window.location.hostname;
        if (hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1') {
            return LOCAL_WS_URL;
        }
    }
    return PRODUCTION_WS_URL;
};

const DEPLOYED_COLLAB_TOKEN = 'bilup';

const getDefaultToken = () => {
    if (typeof window !== 'undefined' && window.BILUP_COLLAB_TOKEN) {
        return window.BILUP_COLLAB_TOKEN;
    }
    return DEPLOYED_COLLAB_TOKEN;
};

/**
 * WebSocket transport for the collaboration engine.
 *
 * The public API intentionally mirrors the old PeerJS transport so the
 * HostSession/ClientSession engine can stay unchanged. The server is a relay:
 * it assigns peer ids, keeps rooms, and forwards collaboration envelopes.
 *
 * Events:
 *  - 'connected' ()
 *  - 'peer-connected' (peerId, metadata) (host)
 *  - 'peer-disconnected' (peerId)
 *  - 'message' (peerId, envelope)
 *  - 'reconnecting' ({attempt, delayMs})
 *  - 'reconnected' ()
 *  - 'invalid-message' ({peerId, error})
 *  - 'fatal' ({error})
 */
class Transport extends Emitter {
    constructor (options = {}) {
        super();
        this.url = options.url || getDefaultUrl();
        this.token = typeof options.token === 'string' ? options.token : getDefaultToken();
        this.peer = null;
        this.isHost = false;
        this.roomId = null;
        this.hostPeerId = null;
        this.id = null;
        this.destroyed = false;
        this.isConnected = false;

        this._ws = null;
        this._pendingJoin = null;
        this._joinMetadata = null;
        this._reconnectAttempts = 0;
        this._reconnectTimer = null;
        this._reconnectAborted = false;
        this._intentionalClose = false;
        this._isReconnecting = false;
        this._peers = new Map();
    }

    peers () {
        return Array.from(this._peers.keys());
    }

    getPeerInfo (peerId) {
        return this._peers.get(peerId) || null;
    }

    isOpen (peerId) {
        return Boolean(this._ws && this._ws.readyState === 1 &&
            (this.isHost || peerId === this.hostPeerId));
    }

    bufferedAmount () {
        return this._ws ? this._ws.bufferedAmount : 0;
    }

    host (roomId, metadata = {}) {
        if (!roomId) throw collabError('INVALID_ROOM', 'A room code is required.');
        this.isHost = true;
        this.roomId = roomId;
        this._joinMetadata = {
            username: metadata.username || 'Host',
            handle: metadata.handle || null
        };
        return this._connect(true);
    }

    join (roomId, metadata = {}) {
        if (!roomId) throw collabError('INVALID_ROOM', 'A room code is required.');
        this.isHost = false;
        this.roomId = roomId;
        this._joinMetadata = {
            username: metadata.username || 'Guest',
            handle: metadata.handle || null
        };
        return this._connect(false);
    }

    _openSocket () {
        return new Promise((resolve, reject) => {
            let ws;
            try {
                ws = new WebSocket(this.url);
            } catch (error) {
                reject(collabError('SERVER_UNREACHABLE', error.message));
                return;
            }
            this._ws = ws;
            let settled = false;
            const fail = error => {
                if (settled) return;
                settled = true;
                reject(error);
            };
            ws.addEventListener('open', () => {
                if (settled) return;
                settled = true;
                resolve(ws);
            });
            ws.addEventListener('error', () => {
                fail(collabError('SERVER_UNREACHABLE', 'Could not connect to the collaboration server.'));
            });
            ws.addEventListener('close', event => this._onClose(event));
            ws.addEventListener('message', event => this._onMessage(event));
        });
    }

    _connect (isHost) {
        return new Promise((resolve, reject) => {
            this._intentionalClose = false;
            this._reconnectAborted = false;
            this._pendingJoin = {resolve, reject, isReconnect: this._isReconnecting};
            this._openSocket()
                .then(ws => {
                    const frameType = isHost ? 'create-room' : 'join-room';
                    const frame = {
                        type: frameType,
                        roomId: this.roomId,
                        user: this._joinMetadata,
                        protocolVersion: 1
                    };
                    if (this.token) frame.token = this.token;
                    ws.send(JSON.stringify(frame));
                })
                .catch(error => {
                    const pending = this._pendingJoin;
                    this._pendingJoin = null;
                    if (pending) pending.reject(error);
                    this._handleDisconnected(error);
                });
        });
    }

    _sendFrame (frame) {
        if (!this._ws || this._ws.readyState !== 1) return false;
        try {
            this._ws.send(JSON.stringify(frame));
            return true;
        } catch (e) {
            return false;
        }
    }

    _onMessage (event) {
        let frame;
        try {
            frame = JSON.parse(event.data);
        } catch (e) {
            this.emit('invalid-message', {peerId: null, error: 'invalid JSON'});
            return;
        }
        if (!frame || typeof frame !== 'object') return;

        switch (frame.type) {
        case 'room-joined': {
            this.id = frame.peerId;
            this.hostPeerId = frame.hostPeerId;
            this.isConnected = true;
            if (Array.isArray(frame.users)) {
                for (const user of frame.users) {
                    if (user && user.id && user.id !== this.id) this._peers.set(user.id, user);
                }
            }
            this._reconnectAttempts = 0;
            const pending = this._pendingJoin;
            this._pendingJoin = null;
            if (pending) pending.resolve(this.id);
            if (this._isReconnecting) {
                this._isReconnecting = false;
                this.emit('reconnected');
            } else {
                this.emit('connected');
            }
            break;
        }
        case 'peer-joined': {
            const peer = frame.peer || {};
            if (peer.id) this._peers.set(peer.id, peer);
            this.emit('peer-connected', peer.id, peer);
            break;
        }
        case 'peer-left': {
            this._peers.delete(frame.peerId);
            this.emit('peer-disconnected', frame.peerId);
            break;
        }
        case 'relay': {
            const error = validateEnvelope(frame.envelope);
            if (error) {
                this.emit('invalid-message', {peerId: frame.from, error});
                return;
            }
            this.emit('message', frame.from, frame.envelope);
            break;
        }
        case 'room-closed':
            this._reconnectAborted = true;
            this._fail(collabError('HOST_LEFT', 'The room host has left.'));
            break;
        case 'error': {
            const error = collabError(frame.code || 'COLLAB_ERROR', frame.message || 'Collaboration error');
            const pending = this._pendingJoin;
            if (pending) {
                this._pendingJoin = null;
                pending.reject(error);
            } else {
                this.emit('transport-error', error);
            }
            break;
        }
        case 'pong':
            break;
        default:
            break;
        }
    }

    _onClose () {
        this._ws = null;
        this.isConnected = false;
        if (this.destroyed || this._intentionalClose) return;

        const pending = this._pendingJoin;
        if (pending) {
            this._pendingJoin = null;
            pending.reject(collabError('CONNECTION_CLOSED', 'The collaboration connection closed.'));
        }
        this._handleDisconnected(collabError('CONNECTION_CLOSED', 'The collaboration connection closed.'));
    }

    _handleDisconnected (error) {
        if (this.destroyed || this._intentionalClose) return;
        if (this.isHost) {
            this._fail(error);
            return;
        }
        const hostId = this.hostPeerId;
        if (hostId) this.emit('peer-disconnected', hostId);
        this._scheduleReconnect();
    }

    _scheduleReconnect () {
        if (this._reconnectAborted || this._reconnectTimer) return;
        if (this._reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
            this._fail(collabError('RECONNECT_FAILED', 'Could not reconnect to the collaboration room.'));
            return;
        }
        this._reconnectAttempts++;
        const delay = Math.min(
            RECONNECT_BASE_DELAY_MS * Math.pow(2, this._reconnectAttempts - 1),
            RECONNECT_MAX_DELAY_MS
        );
        this.emit('reconnecting', {attempt: this._reconnectAttempts, delayMs: delay});
        this._reconnectTimer = setTimeout(() => {
            this._reconnectTimer = null;
            if (this._reconnectAborted || this.destroyed) return;
            this._isReconnecting = true;
            this._connect(false).catch(() => {
                if (this._reconnectAborted || this.destroyed) return;
                this._scheduleReconnect();
            });
        }, delay);
    }

    _fail (error) {
        this._reconnectAborted = true;
        if (this._reconnectTimer) {
            clearTimeout(this._reconnectTimer);
            this._reconnectTimer = null;
        }
        const pending = this._pendingJoin;
        if (pending) {
            this._pendingJoin = null;
            pending.reject(error);
        }
        this.emit('fatal', {error});
    }

    _sendRelay (to, envelope) {
        const frame = {type: 'relay', envelope};
        if (to) frame.to = to;
        return this._sendFrame(frame);
    }

    send (peerId, envelope) {
        return this._sendRelay(peerId, envelope);
    }

    sendToHost (envelope) {
        if (this.isHost || !this.hostPeerId) return false;
        return this._sendRelay(this.hostPeerId, envelope);
    }

    broadcast (envelope, exceptPeerId) {
        if (!this.isHost) return this.sendToHost(envelope);
        const frame = {type: 'relay', envelope};
        if (exceptPeerId) frame.except = exceptPeerId;
        return this._sendFrame(frame);
    }

    closeConnection (peerId) {
        if (!this.isHost) return;
        this._sendFrame({type: 'close-peer', peerId});
    }

    abortReconnect () {
        this._reconnectAborted = true;
        if (this._reconnectTimer) {
            clearTimeout(this._reconnectTimer);
            this._reconnectTimer = null;
        }
    }

    destroy () {
        this.destroyed = true;
        this._intentionalClose = true;
        this.abortReconnect();
        this._pendingJoin = null;
        if (this._ws) {
            try {
                this._ws.close(1000, 'disconnected');
            } catch (e) {
                // Already closed.
            }
            this._ws = null;
        }
        this.removeAllListeners();
    }
}

export {Transport};
export default Transport;
