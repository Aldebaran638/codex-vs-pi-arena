#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const [rootArg, outputArg, ...flags] = process.argv.slice(2);
if (!rootArg || !outputArg) {
    console.error('Usage: tree-hash.mjs ROOT OUTPUT [--include-deps]');
    process.exit(2);
}
const root = path.resolve(rootArg);
const includeDeps = flags.includes('--include-deps');
const files = {};
const canonical = [];

function digestFile(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function walk(relative) {
    const absolute = path.join(root, relative);
    const entries = fs.readdirSync(absolute, { withFileTypes: true })
        .filter(entry => entry.name !== '.git')
        .filter(entry => includeDeps || entry.name !== 'node_modules')
        .sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
        const rel = relative ? path.posix.join(relative, entry.name) : entry.name;
        const abs = path.join(root, rel);
        const stat = fs.lstatSync(abs);
        if (stat.isDirectory()) {
            walk(rel);
        } else if (stat.isSymbolicLink()) {
            const target = fs.readlinkSync(abs);
            files[rel] = { type: 'symlink', target };
            canonical.push(['symlink', rel, target]);
        } else if (stat.isFile()) {
            const sha256 = digestFile(abs);
            const mode = stat.mode & 0o111 ? 'executable' : 'plain';
            files[rel] = { type: 'file', sha256, mode };
            canonical.push(['file', rel, sha256, mode]);
        }
    }
}
walk('');
const hash = crypto.createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
const result = { version: 1, includeDependencies: includeDeps, fileCount: canonical.length, hash, files };
fs.mkdirSync(path.dirname(path.resolve(outputArg)), { recursive: true });
fs.writeFileSync(outputArg, `${JSON.stringify(result, null, 2)}\n`);
console.log(`${path.basename(root)}: ${canonical.length} files, tree-sha256 ${hash}`);
