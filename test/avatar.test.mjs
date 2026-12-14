import assert from 'node:assert/strict';
import test from 'node:test';

import {avatarColor} from '../src/lib/collaboration/avatar.js';

test('avatar colors are deterministic per username and vary across users', () => {
    assert.equal(avatarColor('player1234'), avatarColor('player1234'));
    assert.match(avatarColor('player1234'), /^hsl\(\d{1,3}, 62%, 45%\)$/);
    assert.notEqual(avatarColor('player1234'), avatarColor('player5678'));
    assert.match(avatarColor(''), /^hsl\(\d{1,3}, 62%, 45%\)$/);
});
