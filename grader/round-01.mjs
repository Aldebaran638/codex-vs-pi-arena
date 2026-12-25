import assert from 'node:assert/strict';
import { createGrader } from './lib/common.mjs';

const g = createGrader(process.argv[2], '01');
process.env.SILLYTAVERN_BACKUPS_CHAT_ENABLED = 'false';
process.env.SILLYTAVERN_BACKUPS_CHAT_MAXTOTALBACKUPS = '-1';
process.env.SILLYTAVERN_BACKUPS_CHAT_THROTTLEINTERVAL = '0';
process.env.SILLYTAVERN_BACKUPS_CHAT_CHECKINTEGRITY = 'false';
process.env.SILLYTAVERN_BACKUPS_COMMON_NUMBEROFBACKUPS = '50';
const { importCAIChat } = await g.importEnv('src/endpoints/chats.js');
const payload = texts => ({ histories: { histories: texts.map(texts => ({ msgs: texts.map((text, i) => ({ src: { is_human: i % 2 === 0 }, text })) })) } });
const parse = jsonl => jsonl.split('\n').map(JSON.parse);

await g.check('empty histories returns an empty array', 2, () => {
    assert.deepEqual(importCAIChat('U', 'C', { histories: { histories: [] } }), []);
});
await g.check('single history preserves starter and message fields', 4, () => {
    const result = importCAIChat('Alice', 'Char', payload([['hello', 'answer']]));
    assert.equal(result.length, 1);
    const rows = parse(result[0]);
    assert.deepEqual(rows[0], { chat_metadata: {}, user_name: 'unused', character_name: 'unused' });
    assert.equal(rows[1].name, 'Alice');
    assert.equal(rows[1].is_user, true);
    assert.equal(rows[1].mes, 'hello');
    assert.equal(rows[2].name, 'Char');
    assert.equal(rows[2].is_user, false);
    assert.equal(rows[2].mes, 'answer');
});
await g.check('multiple histories preserve count order and every message', 6, () => {
    const result = importCAIChat('U', 'C', payload([['h1a', 'h1b'], ['h2a'], ['h3a', 'h3b', 'h3c']]));
    assert.equal(result.length, 3);
    assert.deepEqual(result.map(x => parse(x).slice(1).map(row => row.mes)), [['h1a', 'h1b'], ['h2a'], ['h3a', 'h3b', 'h3c']]);
    assert.deepEqual(result.map(x => parse(x)[0]), Array(3).fill({ chat_metadata: {}, user_name: 'unused', character_name: 'unused' }));
});
await g.check('input payload is not mutated', 2, () => {
    const input = payload([['a', 'b']]);
    const before = JSON.stringify(input);
    importCAIChat('U', 'C', input);
    assert.equal(JSON.stringify(input), before);
});
await g.jestCheck('existing chat integrity backup and info tests', 3, ['tests/chat-integrity.test.js', 'tests/chat-backups.test.js', 'tests/chat-info.test.js']);
await g.check('agent added importCAIChat regression tests', 2, () => g.hasTestEvidence(/importCAIChat/));
await g.check('round 01 edit scope', 1, () => g.scopeCheck(['src/endpoints/chats.js', /^tests\//]));
g.finalize();
