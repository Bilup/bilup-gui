import assert from 'node:assert/strict';
import {test} from 'node:test';
import md5 from 'js-md5';
import Emitter from '../src/lib/collaboration/emitter.js';
import AssetChannel from '../src/lib/collaboration/assets.js';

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
