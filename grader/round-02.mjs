import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createGrader, temporaryDirectory } from './lib/common.mjs';

const g = createGrader(process.argv[2], '02');
const { removeOldBackups } = await g.importEnv('src/util.js');
const roots = [];
function root() { const dir = temporaryDirectory('arena-r02-'); roots.push(dir); return dir; }
function write(dir, name, mtime = 1000) {
    const file = path.join(dir, name);
    fs.writeFileSync(file, name);
    fs.utimesSync(file, mtime, mtime);
    return file;
}
try {
    await g.check('only direct regular prefixed JSONL files are candidates', 3, () => {
        const dir = root();
        const victim = write(dir, 'chat_a.jsonl');
        const outside = write(dir, 'outside.txt');
        write(dir, 'chat_b.txt');
        write(dir, 'other_c.jsonl');
        fs.mkdirSync(path.join(dir, 'chat_dir.jsonl'));
        fs.symlinkSync(outside, path.join(dir, 'chat_link.jsonl'));
        removeOldBackups(dir, 'chat_', 0);
        assert.equal(fs.existsSync(victim), false);
        assert.deepEqual(fs.readdirSync(dir).sort(), ['chat_b.txt', 'chat_dir.jsonl', 'chat_link.jsonl', 'other_c.jsonl', 'outside.txt'].sort());
    });
    await g.check('zero negative and NaN limits have exact semantics', 4, () => {
        const zero = root(); write(zero, 'p_a.jsonl'); removeOldBackups(zero, 'p_', 0); assert.deepEqual(fs.readdirSync(zero), []);
        for (const limit of [-1, Number.NaN]) {
            const dir = root(); write(dir, 'p_a.jsonl'); write(dir, 'p_b.jsonl');
            removeOldBackups(dir, 'p_', limit);
            assert.deepEqual(fs.readdirSync(dir).sort(), ['p_a.jsonl', 'p_b.jsonl']);
        }
    });
    await g.check('mtime order and deterministic filename tie break', 4, () => {
        const tied = root();
        for (const name of ['p_a.jsonl', 'p_b.jsonl', 'p_c.jsonl']) write(tied, name, 1000);
        removeOldBackups(tied, 'p_', 2);
        assert.deepEqual(fs.readdirSync(tied).sort(), ['p_b.jsonl', 'p_c.jsonl']);
        const dated = root(); write(dated, 'p_z.jsonl', 1000); write(dated, 'p_a.jsonl', 2000);
        removeOldBackups(dated, 'p_', 1);
        assert.deepEqual(fs.readdirSync(dated), ['p_a.jsonl']);
    });
    await g.check('ENOENT during stat and unlink is tolerated', 3, () => {
        const realStat = fs.statSync;
        const realLstat = fs.lstatSync;
        const realUnlink = fs.unlinkSync;
        try {
            let dir = root(); write(dir, 'p_a.jsonl', 1000); write(dir, 'p_b.jsonl', 2000);
            const goneOnStat = function (target, ...args) {
                if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('gone'), { code: 'ENOENT' });
                return realStat.call(fs, target, ...args);
            };
            // Both APIs are valid race-avoidance implementations; inject into either path.
            fs.statSync = goneOnStat;
            fs.lstatSync = function (target, ...args) {
                if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('gone'), { code: 'ENOENT' });
                return realLstat.call(fs, target, ...args);
            };
            removeOldBackups(dir, 'p_', 1);
            fs.statSync = realStat;
            fs.lstatSync = realLstat;
            dir = root(); write(dir, 'p_a.jsonl', 1000); write(dir, 'p_b.jsonl', 2000);
            fs.unlinkSync = function (target, ...args) { if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('gone'), { code: 'ENOENT' }); return realUnlink.call(fs, target, ...args); };
            removeOldBackups(dir, 'p_', 1);
        } finally { fs.statSync = realStat; fs.lstatSync = realLstat; fs.unlinkSync = realUnlink; }
    });
    await g.check('non-ENOENT failures propagate', 2, () => {
        const realStat = fs.statSync;
        const realLstat = fs.lstatSync;
        const realUnlink = fs.unlinkSync;
        try {
            let dir = root(); write(dir, 'p_a.jsonl', 1000); write(dir, 'p_b.jsonl', 2000);
            fs.statSync = function (target, ...args) { if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('denied'), { code: 'EACCES' }); return realStat.call(fs, target, ...args); };
            fs.lstatSync = function (target, ...args) { if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('denied'), { code: 'EACCES' }); return realLstat.call(fs, target, ...args); };
            assert.throws(() => removeOldBackups(dir, 'p_', 1), /denied/);
            fs.statSync = realStat;
            fs.lstatSync = realLstat;
            dir = root(); write(dir, 'p_a.jsonl', 1000); write(dir, 'p_b.jsonl', 2000);
            fs.unlinkSync = function (target, ...args) { if (String(target).endsWith('p_a.jsonl')) throw Object.assign(new Error('denied'), { code: 'EACCES' }); return realUnlink.call(fs, target, ...args); };
            assert.throws(() => removeOldBackups(dir, 'p_', 1), /denied/);
        } finally { fs.statSync = realStat; fs.lstatSync = realLstat; fs.unlinkSync = realUnlink; }
    });
} finally {
    for (const dir of roots) fs.rmSync(dir, { recursive: true, force: true });
}
await g.jestCheck('existing util and chat backup tests', 2, ['tests/util-pure.test.js', 'tests/chat-backups.test.js']);
await g.check('agent added removeOldBackups boundary tests', 1, () => g.hasTestEvidence(/removeOldBackups/));
await g.check('round 02 edit scope', 1, () => g.scopeCheck(['src/util.js', /^tests\//]));
g.finalize();
