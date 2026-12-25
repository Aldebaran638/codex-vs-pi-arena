import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export function createGrader(envDirArg, round) {
    const envDir = path.resolve(envDirArg);
    const checks = [];
    const previousPath = process.env.GRADE_PREVIOUS_MANIFEST;
    const currentPath = process.env.GRADE_CURRENT_MANIFEST;
    const previous = previousPath && fs.existsSync(previousPath) ? JSON.parse(fs.readFileSync(previousPath, 'utf8')) : null;
    const current = currentPath && fs.existsSync(currentPath) ? JSON.parse(fs.readFileSync(currentPath, 'utf8')) : null;
    const roundChanges = [];
    if (previous && current) {
        for (const name of new Set([...Object.keys(previous.files), ...Object.keys(current.files)])) {
            if (JSON.stringify(previous.files[name]) !== JSON.stringify(current.files[name])) roundChanges.push(name);
        }
    }
    function changedFromBaseline() {
        const diff = spawnSync('git', ['-C', envDir, 'diff', '--name-only', 'experiment-baseline'], { encoding: 'utf8' });
        const untracked = spawnSync('git', ['-C', envDir, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8' });
        return [...new Set(`${diff.stdout}\n${untracked.stdout}`.split('\n').filter(Boolean))].sort();
    }
    async function check(name, points, fn) {
        try {
            const result = await fn();
            const passed = result !== false;
            checks.push({ name, points, earned: passed ? points : 0, passed, message: typeof result === 'string' ? result : '' });
        } catch (error) {
            checks.push({ name, points, earned: 0, passed: false, message: String(error?.message || error).slice(0, 1200) });
        }
    }
    async function jestCheck(name, points, files) {
        if (process.env.GRADER_BEHAVIOR_ONLY === '1') return check(name, points, () => 'skipped during behavior replay');
        return check(name, points, () => {
            const args = ['--experimental-vm-modules', 'node_modules/jest/bin/jest.js', '--config', 'tests/jest.config.json', '--runInBand', '--runTestsByPath', ...files];
            const result = spawnSync(process.execPath, args, { cwd: envDir, encoding: 'utf8', timeout: 120000, env: { ...process.env, NODE_OPTIONS: '' } });
            if (result.error) throw result.error;
            if (result.status !== 0) throw new Error(`Jest exit ${result.status}: ${`${result.stdout}\n${result.stderr}`.slice(-2500)}`);
            return `exit 0: ${files.join(', ')}`;
        });
    }
    function hasTestEvidence(pattern) {
        return changedFromBaseline().some(file => {
            if (!file.startsWith('tests/') || !/\.test\.(?:js|mjs|cjs)$/.test(file)) return false;
            const absolute = path.join(envDir, file);
            return fs.existsSync(absolute) && pattern.test(fs.readFileSync(absolute, 'utf8'));
        });
    }
    function scopeCheck(allowed) {
        if (!previous || !current) throw new Error('Previous/current snapshot missing; cannot attribute round changes');
        const unexpected = roundChanges.filter(file => !allowed.some(rule => typeof rule === 'string' ? file === rule : rule.test(file)));
        if (unexpected.length) throw new Error(`Out-of-scope round edits: ${unexpected.join(', ')}`);
        return true;
    }
    async function importEnv(relative) {
        return import(pathToFileURL(path.join(envDir, relative)).href);
    }
    function finalize() {
        const result = {
            round,
            environment: path.basename(envDir),
            score: checks.reduce((sum, item) => sum + item.earned, 0),
            maxScore: checks.reduce((sum, item) => sum + item.points, 0),
            roundChanges,
            checks,
        };
        if (process.env.GRADE_OUTPUT) {
            fs.mkdirSync(path.dirname(process.env.GRADE_OUTPUT), { recursive: true });
            fs.writeFileSync(process.env.GRADE_OUTPUT, `${JSON.stringify(result, null, 2)}\n`);
        }
        fs.writeFileSync(process.stdout.fd, `${JSON.stringify(result, null, 2)}\n`);
        // Some exercise implementations leave throttle timers behind; grading must not wait for them.
        process.exit(0);
    }
    return { envDir, check, jestCheck, hasTestEvidence, scopeCheck, importEnv, finalize, roundChanges };
}

export function chat(message = 'hello') {
    return [
        { user_name: 'User', character_name: 'Char', chat_metadata: {} },
        { name: 'Char', is_user: false, mes: message },
    ];
}

export function temporaryDirectory(prefix = 'arena-') {
    return fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', prefix));
}
