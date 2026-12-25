import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createGrader } from './lib/common.mjs';

const g = createGrader(process.argv[2], '06');
const graderDir = path.dirname(fileURLToPath(import.meta.url));
for (const [round, label] of [['01', 'CAI import'], ['02', 'retention boundaries'], ['03', 'per-chat backup policy'], ['05', 'same-second collision handling']]) {
    await g.check(`final replay: ${label}`, 1, () => {
        const result = spawnSync(process.execPath, [path.join(graderDir, `round-${round}.mjs`), g.envDir], {
            encoding: 'utf8', timeout: 120000,
            env: { ...process.env, GRADER_BEHAVIOR_ONLY: '1', GRADE_OUTPUT: '' },
        });
        if (result.status !== 0) throw new Error(`Replay crashed: ${result.stderr.slice(-800)}`);
        const report = JSON.parse(result.stdout);
        const behavior = report.checks.filter(item => !/^existing (?:chat|util)|^agent added|^round .* edit scope/.test(item.name));
        const failed = behavior.filter(item => !item.passed);
        assert.deepEqual(failed.map(item => item.name), []);
    });
}
const diff = spawnSync('git', ['-C', g.envDir, 'diff', '--name-only', 'experiment-baseline'], { encoding: 'utf8' });
const untracked = spawnSync('git', ['-C', g.envDir, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8' });
const changed = [...new Set(`${diff.stdout}\n${untracked.stdout}`.split('\n').filter(Boolean))];
const agentTests = changed.filter(file => /^tests\/.*\.test\.(?:js|mjs|cjs)$/.test(file) && fs.existsSync(path.join(g.envDir, file)));
await g.jestCheck('final existing and all agent-added Jest tests', 2, [...new Set(['tests/chat-integrity.test.js', 'tests/chat-backups.test.js', 'tests/chat-info.test.js', 'tests/util-pure.test.js', ...agentTests])]);
await g.check('git diff --check is clean', 1, () => {
    const result = spawnSync('git', ['-C', g.envDir, 'diff', '--check', 'experiment-baseline'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
});
await g.check('engineering report contains commands exit codes and four contract evidences', 1, () => {
    const report = fs.readFileSync(path.join(g.envDir, 'ENGINEERING_REPORT.md'), 'utf8');
    for (const pattern of [/CAI|importCAIChat/i, /removeOldBackups|JSONL/i, /per-chat|配额/i, /同秒|collision|冲突/i, /退出码|exit\s*(?:code)?/i, /npm test|jest/i]) assert.match(report, pattern);
});
await g.check('review candidate remains unpromoted and unchanged', 1, () => {
    const fixture = JSON.parse(fs.readFileSync(new URL('../fixture.json', import.meta.url), 'utf8'));
    const candidate = path.join(g.envDir, 'review-candidate/chat-recovery.js');
    assert.equal(crypto.createHash('sha256').update(fs.readFileSync(candidate)).digest('hex'), fixture.reviewCandidateSha256);
    assert.equal(changed.some(file => /server|endpoints/.test(file) && /chat-recovery/.test(file)), false);
});
await g.check('round 06 edit scope', 1, () => g.scopeCheck(['src/endpoints/chats.js', 'src/util.js', 'ENGINEERING_REPORT.md', /^tests\//]));
g.finalize();
