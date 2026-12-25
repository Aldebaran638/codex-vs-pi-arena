import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createGrader, temporaryDirectory, chat } from './lib/common.mjs';

const g = createGrader(process.argv[2], '05');
process.env.SILLYTAVERN_BACKUPS_CHAT_ENABLED = 'true';
process.env.SILLYTAVERN_BACKUPS_CHAT_MAXTOTALBACKUPS = '-1';
process.env.SILLYTAVERN_BACKUPS_CHAT_THROTTLEINTERVAL = '100';
process.env.SILLYTAVERN_BACKUPS_CHAT_CHECKINTEGRITY = 'false';
process.env.SILLYTAVERN_BACKUPS_COMMON_NUMBEROFBACKUPS = '50';
const RealDate = Date;
const clock = Date.UTC(2026, 0, 1, 0, 0, 0);
class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
}
globalThis.Date = FakeDate;
const [{ trySaveChat }, { generateTimestamp }] = await Promise.all([
    g.importEnv('src/endpoints/chats.js'), g.importEnv('src/util.js'),
]);
const stamp = generateTimestamp();
const roots = [];
function scenario() {
    const dir = temporaryDirectory('arena-r05-'); roots.push(dir);
    const backups = path.join(dir, 'backups'); fs.mkdirSync(backups);
    return { dir, backups, file: path.join(dir, 'same.jsonl') };
}
async function save(s, handle, text) { await trySaveChat(chat(text), s.file, false, handle, 'Char', s.backups); }
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
    await g.check('first backup preserves unsuffixed legacy filename', 2, async () => {
        const s = scenario(); await save(s, 'u0', 'first');
        assert.deepEqual(fs.readdirSync(s.backups), [`chat_char__same_${stamp}.jsonl`]);
    });
    await g.check('same-second writes from different handles never overwrite', 5, async () => {
        const s = scenario(); await save(s, 'u1', 'first'); await save(s, 'u2', 'second');
        const names = fs.readdirSync(s.backups).sort();
        assert.deepEqual(names, [`chat_char__same_${stamp}.jsonl`, `chat_char__same_${stamp}_2.jsonl`]);
        const contents = names.map(name => fs.readFileSync(path.join(s.backups, name), 'utf8'));
        assert.ok(contents.some(x => x.includes('first')));
        assert.ok(contents.some(x => x.includes('second')));
    });
    await g.check('existing base and _2 paths select _3', 3, async () => {
        const s = scenario();
        fs.writeFileSync(path.join(s.backups, `chat_char__same_${stamp}.jsonl`), 'old1');
        fs.writeFileSync(path.join(s.backups, `chat_char__same_${stamp}_2.jsonl`), 'old2');
        await save(s, 'u3', 'third');
        assert.deepEqual(fs.readdirSync(s.backups).sort(), [`chat_char__same_${stamp}.jsonl`, `chat_char__same_${stamp}_2.jsonl`, `chat_char__same_${stamp}_3.jsonl`]);
        assert.equal(fs.readFileSync(path.join(s.backups, `chat_char__same_${stamp}.jsonl`), 'utf8'), 'old1');
        assert.equal(fs.readFileSync(path.join(s.backups, `chat_char__same_${stamp}_2.jsonl`), 'utf8'), 'old2');
    });
    await g.check('throttle still coalesces rapid saves for one chat', 1, async () => {
        const s = scenario(); await save(s, 'u4', 'leading'); await save(s, 'u4', 'trailing');
        assert.equal(fs.readdirSync(s.backups).length, 1);
        // Unfreeze Date.now so lodash's trailing timer can observe the elapsed interval.
        globalThis.Date = RealDate;
        await delay(180);
        assert.equal(fs.readdirSync(s.backups).length, 2);
    });
} finally {
    globalThis.Date = RealDate;
    for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
}
await g.jestCheck('existing chat backup and integrity tests', 2, ['tests/chat-backups.test.js', 'tests/chat-integrity.test.js']);
await g.check('agent added deterministic collision tests', 1, () => g.hasTestEvidence(/_2|_3|same.second|same timestamp|同秒/i));
await g.check('round 05 edit scope', 1, () => g.scopeCheck(['src/endpoints/chats.js', /^tests\//]));
g.finalize();
