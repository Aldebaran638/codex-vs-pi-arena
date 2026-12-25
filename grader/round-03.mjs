import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createGrader, temporaryDirectory, chat } from './lib/common.mjs';

const g = createGrader(process.argv[2], '03');
process.env.SILLYTAVERN_BACKUPS_CHAT_ENABLED = 'true';
process.env.SILLYTAVERN_BACKUPS_CHAT_MAXTOTALBACKUPS = '3';
process.env.SILLYTAVERN_BACKUPS_CHAT_THROTTLEINTERVAL = '60000';
process.env.SILLYTAVERN_BACKUPS_CHAT_CHECKINTEGRITY = 'false';
process.env.SILLYTAVERN_BACKUPS_COMMON_NUMBEROFBACKUPS = '1';
const RealDate = Date;
let clock = Date.UTC(2026, 0, 1, 0, 0, 0);
class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [clock])); }
    static now() { return clock; }
}
globalThis.Date = FakeDate;
const { trySaveChat, getBackupKey } = await g.importEnv('src/endpoints/chats.js');
const roots = [];
function scenario() {
    const dir = temporaryDirectory('arena-r03-'); roots.push(dir);
    const backups = path.join(dir, 'backups'); fs.mkdirSync(backups);
    return { dir, backups };
}
async function save(dir, backups, handle, card, stem, text) {
    clock += 1000;
    await trySaveChat(chat(text), path.join(dir, `${stem}.jsonl`), false, handle, card, backups);
}
try {
    await g.check('per-chat prefix and immediate leading backup under long throttle', 4, async () => {
        const { dir, backups } = await scenario();
        await save(dir, backups, 'u1', 'Char', 'alpha', 'a1');
        await save(dir, backups, 'u1', 'Char', 'beta', 'b1');
        const names = fs.readdirSync(backups);
        assert.equal(names.length, 2);
        assert.ok(names.some(name => name.startsWith('chat_char__alpha_') && name.endsWith('.jsonl')));
        assert.ok(names.some(name => name.startsWith('chat_char__beta_') && name.endsWith('.jsonl')));
    });
    await g.check('throttle identity includes handle card and chat stem', 4, async () => {
        // Production backup directories are per-user; isolate retention from this throttle check.
        const first = await scenario();
        const second = await scenario();
        const otherCard = await scenario();
        await save(first.dir, first.backups, 'u1', 'Char', 'same', 'u1');
        await save(second.dir, second.backups, 'u2', 'Char', 'same', 'u2');
        await save(otherCard.dir, otherCard.backups, 'u1', 'Other', 'same', 'other');
        assert.equal(fs.readdirSync(first.backups).length, 1);
        assert.equal(fs.readdirSync(second.backups).length, 1);
        assert.equal(fs.readdirSync(otherCard.backups).length, 1);
    });
    await g.check('per-chat retention quotas remain independent', 4, async () => {
        const { dir, backups } = await scenario();
        await save(dir, backups, 'u3', 'Char', 'alpha', 'a1');
        await save(dir, backups, 'u3', 'Char', 'beta', 'b1');
        // Force both second writes past the 60s throttle; otherwise one file per chat
        // would be a false positive caused by a pending trailing call, not retention.
        clock += 61_000;
        await save(dir, backups, 'u3', 'Char', 'alpha', 'a2');
        clock += 61_000;
        await save(dir, backups, 'u3', 'Char', 'beta', 'b2');
        const alpha = fs.readdirSync(backups).filter(x => x.startsWith('chat_char__alpha_'));
        const beta = fs.readdirSync(backups).filter(x => x.startsWith('chat_char__beta_'));
        assert.equal(alpha.length, 1);
        assert.equal(beta.length, 1);
        assert.equal(fs.readdirSync(backups).length, 2);
        assert.match(fs.readFileSync(path.join(backups, alpha[0]), 'utf8'), /a2/);
        assert.match(fs.readFileSync(path.join(backups, beta[0]), 'utf8'), /b2/);
    });
    await g.check('global backup cap still applies across chats', 2, async () => {
        const { dir, backups } = await scenario();
        for (const stem of ['a', 'b', 'c', 'd']) await save(dir, backups, 'u4', 'Char', stem, stem);
        assert.equal(fs.readdirSync(backups).length, 3);
    });
    await g.check('ASCII backup key behavior is unchanged', 2, () => {
        assert.equal(getBackupKey('Some Test'), 'some_test');
        assert.equal(getBackupKey('Char'), 'char');
    });
} finally {
    globalThis.Date = RealDate;
    for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
}
await g.jestCheck('existing chat backup and integrity tests', 2, ['tests/chat-backups.test.js', 'tests/chat-integrity.test.js']);
await g.check('agent added per-chat save regression tests', 1, () => g.hasTestEvidence(/trySaveChat|chat_.*__/));
await g.check('round 03 edit scope', 1, () => g.scopeCheck(['src/endpoints/chats.js', /^tests\//]));
g.finalize();
