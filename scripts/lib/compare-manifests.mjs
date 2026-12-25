#!/usr/bin/env node
import fs from 'node:fs';
const [aPath, bPath] = process.argv.slice(2);
if (!aPath || !bPath) {
    console.error('Usage: compare-manifests.mjs A.json B.json');
    process.exit(2);
}
const a = JSON.parse(fs.readFileSync(aPath, 'utf8'));
const b = JSON.parse(fs.readFileSync(bPath, 'utf8'));
const differences = [];
for (const name of new Set([...Object.keys(a.files), ...Object.keys(b.files)])) {
    if (JSON.stringify(a.files[name]) !== JSON.stringify(b.files[name])) {
        differences.push(name);
        if (differences.length >= 30) break;
    }
}
if (differences.length) {
    console.error(`Manifests differ (${differences.length} shown):\n${differences.join('\n')}`);
    process.exit(1);
}
console.log(`Identical: ${a.fileCount} files, tree-sha256 ${a.hash}`);
