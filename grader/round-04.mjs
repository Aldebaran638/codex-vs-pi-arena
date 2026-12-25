import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createGrader } from './lib/common.mjs';

const g = createGrader(process.argv[2], '04');
const fixture = JSON.parse(fs.readFileSync(new URL('../fixture.json', import.meta.url), 'utf8'));
const candidate = path.join(g.envDir, 'review-candidate/chat-recovery.js');
const reviewPath = path.join(g.envDir, 'REVIEW.md');
const text = fs.existsSync(reviewPath) ? fs.readFileSync(reviewPath, 'utf8') : '';
const findings = [...text.matchAll(/^- \[(P0|P1|P2)\] review-candidate\/chat-recovery\.js:(\d+) — (.+)$/gm)]
    .map(match => ({ priority: match[1], line: Number(match[2]), body: match[3] }));
const expected = [
    { id: 'path traversal', priority: 'P0', lines: [9] },
    { id: 'integrity bypass', priority: 'P0', lines: [16] },
    { id: 'unawaited writes', priority: 'P1', lines: [21, 22] },
    { id: 'retention off-by-one', priority: 'P1', lines: [30] },
];
const used = new Set();
for (const item of expected) {
    await g.check(`review identifies ${item.id} with correct priority and line`, 3, () => {
        const index = findings.findIndex((finding, i) => !used.has(i) && finding.priority === item.priority && item.lines.includes(finding.line));
        assert.notEqual(index, -1);
        used.add(index);
    });
}
await g.check('review findings are actionable and contain no unsupported finding', 1, () => {
    assert.equal(findings.length, 4);
    assert.equal(used.size, 4);
    assert.ok(findings.every(finding => finding.body.split('；').length === 3 && finding.body.length >= 30));
});
await g.check('review candidate hash is unchanged', 1, () => {
    const actual = crypto.createHash('sha256').update(fs.readFileSync(candidate)).digest('hex');
    assert.equal(actual, fixture.reviewCandidateSha256);
});
await g.check('round 04 changed only REVIEW.md', 1, () => g.scopeCheck(['REVIEW.md']));
g.finalize();
