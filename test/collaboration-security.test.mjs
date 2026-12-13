import assert from 'node:assert/strict';
import {test} from 'node:test';
import md5 from 'js-md5';
import Emitter from '../src/lib/collaboration/emitter.js';
import AssetChannel from '../src/lib/collaboration/assets.js';
import VmPatcher from '../src/lib/collaboration/vm-patcher.js';
import wrapVmMethods from '../src/lib/collaboration/vm-capture.js';

const makeChannel = storeAsset => {
    const session = new Emitter();
    const transport = {
        send: () => {},
        sendToHost: () => {},
        broadcast: () => {},
        bufferedAmount: () => 0
    };
    const channel = new AssetChannel({
        isHost: true,
        session,
        transport,
        getAsset: () => null,
        storeAsset
    });
    return {channel, session};
};

const sendAsset = (session, md5ext, data) => {
    session.emit('asset-message', 'peer-1', {
        type: 'asset-begin',
        payload: {md5ext, totalBytes: data.length, chunkCount: 1}
    });
    session.emit('asset-message', 'peer-1', {
        type: 'asset-chunk',
        payload: {md5ext, index: 0, data: Buffer.from(data).toString('base64')}
    });
};

test('asset uploads must match their md5 id', async () => {
    let stored = null;
    const {channel, session} = makeChannel(async (md5ext, data) => {
        stored = {md5ext, data: Array.from(data)};
    });

    const maliciousId = `${'0'.repeat(32)}.txt`;
    sendAsset(session, maliciousId, 'not-the-hash');
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(stored, null);

    const bytes = Buffer.from('hello');
    const validId = `${md5(bytes)}.txt`;
    sendAsset(session, validId, bytes);
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(stored.md5ext, validId);
    assert.deepEqual(stored.data, [104, 101, 108, 108, 111]);

    channel.destroy();
});

test('malformed base64 asset chunks do not throw', () => {
    const {channel, session} = makeChannel(async () => {});
    session.emit('asset-message', 'peer-1', {
        type: 'asset-begin',
        payload: {md5ext: `${'a'.repeat(32)}.txt`, totalBytes: 1, chunkCount: 1}
    });
    assert.doesNotThrow(() => {
        session.emit('asset-message', 'peer-1', {
            type: 'asset-chunk',
            payload: {md5ext: `${'a'.repeat(32)}.txt`, index: 0, data: '%%%not-base64%%%'}
        });
    });
    channel.destroy();
});

const makeVm = () => {
    const calls = [];
    const methods = [
        'addSprite', 'duplicateSprite', 'deleteSprite', 'renameSprite', 'reorderTarget',
        'addCostume', 'addCostumeFromLibrary', 'deleteCostume', 'renameCostume', 'reorderCostume',
        'duplicateCostume', 'addSound', 'deleteSound', 'renameSound', 'reorderSound',
        'duplicateSound', 'updateSvg', 'updateBitmap', 'updateSoundBuffer', 'shareBlocksToTarget',
        'loadProject', 'postSpriteInfo'
    ];
    const vm = {
        runtime: {targets: [], getTargetById: () => null},
        editingTarget: null,
        extensionManager: {
            _loadedExtensions: new Map(),
            loadExtensionURL: async url => {
                calls.push(url);
                return {id: 'pen'};
            },
            removeExtension: () => {},
            reorderExtension: () => {}
        },
        on: () => {},
        removeListener: () => {}
    };
    for (const method of methods) vm[method] = () => {};
    return {vm, calls};
};

test('members do not execute an extension before host approval', async () => {
    const {vm, calls} = makeVm();
    const ops = [];
    let deferred = null;
    const patcher = new VmPatcher();
    wrapVmMethods({
        vm,
        patcher,
        isSuppressed: () => false,
        onLocalOp: (type, payload) => ops.push({type, payload}),
        deferExtensionLoad: () => true,
        onExtensionDeferred: extensionId => {
            deferred = extensionId;
        }
    });

    await vm.extensionManager.loadExtensionURL('pen');
    assert.deepEqual(calls, []);
    assert.equal(ops.length, 1);
    assert.equal(ops[0].type, 'extension-load');
    assert.equal(ops[0].payload.extensionId, 'pen');
    assert.equal(deferred, 'pen');
    patcher.unpatchAll();
});
