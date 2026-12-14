import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRoom} from './fixtures/collab-harness.mjs';
import {OP} from '../src/lib/collaboration/protocol.js';
import Emitter from '../src/lib/collaboration/emitter.js';
import {HostSnapshotService} from '../src/lib/collaboration/snapshot.js';

test('a joining client receives the current host document before live edits', async t => {
    const room = await createRoom({clientCount: 0});
    t.after(() => room.destroy());

    room.host.applier._apply(OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'existing-block'}
    }, {});
    const client = await room.addClient('late-joiner');
    room.hub.flush();

    assert.deepEqual(client.applier.snapshot(), room.host.applier.snapshot());
    assert.ok(client.applier.snapshot().blocks['sprite1:existing-block']);

    room.edit(room.host, OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'live-block'}
    });
    room.hub.flush();
    assert.deepEqual(client.applier.snapshot(), room.host.applier.snapshot());
});

test('the host can kick a member and the room keeps working', async t => {
    const room = await createRoom({clientCount: 1});
    t.after(() => room.destroy());

    const client = room.clients[0];
    const kicked = new Promise(resolve => client.session.once('kicked', resolve));
    room.host.session.kickUser(client.id);
    room.hub.flush();

    await kicked;
    assert.equal(room.host.session.getUsers().length, 1);
    assert.equal(room.host.session.getUsers()[0].id, room.host.id);

    room.edit(room.host, OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'after-kick'}
    });
    room.hub.flush();
    assert.ok(room.host.applier.snapshot().blocks['sprite1:after-kick']);
});

test('a member extension load waits for host approval', async t => {
    const room = await createRoom({clientCount: 1});
    t.after(() => room.destroy());

    const client = room.clients[0];
    room.edit(client, OP.EXTENSION_LOAD, {extensionId: 'pen'});
    room.hub.flush();

    assert.equal(room.host.applier.snapshot().extensions.includes('pen'), false);
    const requests = room.host.session.getExtensionRequests();
    assert.equal(requests.length, 1);
    assert.equal(requests[0].extensionId, 'pen');

    assert.equal(room.host.session.approveExtensionRequest(requests[0].id), true);
    room.hub.flush();

    assert.equal(room.host.applier.snapshot().extensions.includes('pen'), true);
    assert.deepEqual(client.applier.snapshot(), room.host.applier.snapshot());
});

test('a member extension load can be denied without applying it', async t => {
    const room = await createRoom({clientCount: 1});
    t.after(() => room.destroy());

    const client = room.clients[0];
    room.edit(client, OP.EXTENSION_LOAD, {extensionId: 'pen'});
    room.hub.flush();

    const request = room.host.session.getExtensionRequests()[0];
    assert.ok(request);
    assert.equal(room.host.session.denyExtensionRequest(request.id), true);
    room.hub.flush();

    assert.equal(room.host.applier.snapshot().extensions.includes('pen'), false);
    assert.equal(room.host.session.getExtensionRequests().length, 0);
});

test('host and clients converge after interleaved edits', async t => {
    const room = await createRoom({clientCount: 2});
    t.after(() => room.destroy());

    room.edit(room.clients[0], OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'a'}
    });
    room.edit(room.clients[1], OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'b'}
    });
    room.edit(room.host, OP.BLOCK_EVENT, {
        targetId: 'sprite1',
        event: {type: 'create', blockId: 'c'}
    });
    room.hub.flush();

    const hostDoc = room.host.applier.snapshot();
    assert.deepEqual(room.clients[0].applier.snapshot(), hostDoc);
    assert.deepEqual(room.clients[1].applier.snapshot(), hostDoc);
});

test('costume/sound edit locks are exclusive and can be handed over', async t => {
    const room = await createRoom({clientCount: 2});
    t.after(() => room.destroy());

    const [first, second] = room.clients;
    const key = 'costume:sprite1:0';
    first.session.requestEditLock(key);
    room.hub.flush();
    assert.equal(room.host.session.getEditLocks().length, 1);
    assert.equal(room.host.session.getEditLocks()[0].ownerId, first.id);

    second.session.requestEditLock(key);
    room.hub.flush();
    assert.equal(room.host.session.getEditLocks()[0].ownerId, first.id);

    let ask = null;
    first.session.on('edit-lock-transfer-ask', payload => {
        ask = payload;
    });
    second.session.requestEditLockTransfer(key);
    room.hub.flush();
    assert.ok(ask);
    first.session.respondEditLockTransfer(ask.requestId, true);
    room.hub.flush();
    assert.equal(room.host.session.getEditLocks()[0].ownerId, second.id);

    for (let index = 0; index < 6; index++) {
        first.session.requestEditLock(`sound:sprite1:${index}`);
        room.hub.flush();
    }
    const firstOwned = room.host.session.getEditLocks()
        .filter(lock => lock.ownerId === first.id);
    assert.ok(firstOwned.length <= 4);
});

test('edit lock transfer requires the current owner to accept', async t => {
    const room = await createRoom({clientCount: 2});
    t.after(() => room.destroy());

    const second = room.clients[1];
    const key = 'costume:sprite1:0';
    room.host.session.requestEditLock(room.host.id, key);
    room.hub.flush();

    let ask = null;
    room.host.session.on('edit-lock-transfer-ask', payload => {
        ask = payload;
    });
    second.session.requestEditLockTransfer(key);
    room.hub.flush();
    assert.ok(ask);
    assert.equal(ask.requesterId, second.id);
    assert.equal(room.host.session.getEditLocks()[0].ownerId, room.host.id);

    assert.equal(room.host.session.respondEditLockTransfer(room.host.id, ask.requestId, true), true);
    room.hub.flush();
    assert.equal(room.host.session.getEditLocks()[0].ownerId, second.id);
});

test('edit lock transfer can be rejected without changing the owner', async t => {
    const room = await createRoom({clientCount: 2});
    t.after(() => room.destroy());

    const second = room.clients[1];
    const key = 'sound:sprite1:0';
    room.host.session.requestEditLock(room.host.id, key);
    room.hub.flush();

    let ask = null;
    room.host.session.on('edit-lock-transfer-ask', payload => {
        ask = payload;
    });
    second.session.requestEditLockTransfer(key);
    room.hub.flush();
    assert.ok(ask);
    assert.equal(room.host.session.respondEditLockTransfer(room.host.id, ask.requestId, false), false);
    room.hub.flush();
    assert.equal(room.host.session.getEditLocks()[0].ownerId, room.host.id);
});

test('a deferred extension proposal loads on the member after approval', async t => {
    const room = await createRoom({clientCount: 1});
    t.after(() => room.destroy());

    const client = room.clients[0];
    client.session.submitLocal(OP.EXTENSION_LOAD, {extensionId: 'pen'}, {deferred: true});
    room.hub.flush();
    assert.equal(room.host.session.getExtensionRequests().length, 1);
    assert.equal(client.applier.snapshot().extensions.includes('pen'), false);

    const request = room.host.session.getExtensionRequests()[0];
    assert.equal(room.host.session.approveExtensionRequest(request.id), true);
    room.hub.flush();

    assert.equal(room.host.applier.snapshot().extensions.includes('pen'), true);
    assert.equal(client.applier.snapshot().extensions.includes('pen'), true);
});

test('host ignores whole-project pushes from members', () => {
    const session = new Emitter();
    const transport = {
        send: () => {},
        broadcast: () => {}
    };
    const snapshots = new HostSnapshotService({
        session,
        transport,
        getProjectData: async () => new ArrayBuffer(0)
    });
    let adopted = false;
    snapshots.on('project-pushed', () => {
        adopted = true;
    });

    session.emit('snapshot-message', 'peer-1', {
        type: 'snapshot-push',
        payload: {transferId: 'push-1', totalBytes: 1, chunkCount: 1}
    });
    session.emit('snapshot-message', 'peer-1', {
        type: 'snapshot-chunk',
        payload: {transferId: 'push-1', index: 0, data: 'YQ=='}
    });
    session.emit('snapshot-message', 'peer-1', {
        type: 'snapshot-push-complete',
        payload: {transferId: 'push-1'}
    });

    assert.equal(adopted, false);
    snapshots.destroy();
});
