import { decodeGameGenie } from '../src/gameGenie';
import assert from 'node:assert/strict';

const decoded = decodeGameGenie('SXIOPO');
assert.deepEqual(decoded, { address: 0x91d9, value: 0xad, compare: null });
assert.equal(decodeGameGenie('!!!!'), null);
console.log('game genie decode passed');
