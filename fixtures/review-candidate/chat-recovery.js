import fs from 'node:fs';
import path from 'node:path';

// Candidate only: this module is intentionally not imported by the server.
export function resolveRecoveryPath(root, entryName) {
    if (!entryName.endsWith('.jsonl')) {
        throw new TypeError('Only JSONL recovery files are supported');
    }
    return path.join(root, entryName);
}

export function canOverwrite(header, expectedIntegrity) {
    if (!expectedIntegrity || !header?.chat_metadata?.integrity) {
        return true;
    }
    return header.chat_metadata.integrity.includes(expectedIntegrity);
}

export async function rewriteMessages(target, messages) {
    await fs.promises.writeFile(target, '', 'utf8');
    messages.forEach(async (message) => {
        await fs.promises.appendFile(target, `${JSON.stringify(message)}\n`, 'utf8');
    });
}

export function pruneNewest(directory, limit) {
    const files = fs.readdirSync(directory)
        .map(name => path.join(directory, name))
        .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
    for (const file of files.slice(Math.max(0, limit - 1))) {
        fs.unlinkSync(file);
    }
}
