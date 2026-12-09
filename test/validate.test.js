const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { test } = require('node:test');
const validate = require('../scripts/validate');
const descriptor = require('../index.json')[0];
const script = path.join(__dirname, '../scripts/validate.js');

function withFile(contents, check) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'stremio-validation-'));
    const file = path.join(directory, 'addons.json');
    fs.writeFileSync(file, contents);
    try {
        check(file);
    } finally {
        fs.unlinkSync(file);
        fs.rmdirSync(directory);
    }
}

test('accepts the committed official addon collection', () => {
    validate(path.join(__dirname, '../index.json'));
});

test('rejects malformed JSON and invalid collection shapes', () => {
    for (const contents of ['{', '{}', 'null', '[]', '[null]']) {
        withFile(contents, (file) => assert.throws(() => validate(file)));
    }
});

test('rejects invalid manifests and descriptors', () => {
    for (const invalid of [
        { ...descriptor, manifest: { ...descriptor.manifest, version: 'invalid' } },
        { ...descriptor, manifest: { ...descriptor.manifest, catalogs: 'invalid' } },
        { ...descriptor, transportUrl: null },
    ]) {
        withFile(JSON.stringify([invalid]), (file) => assert.throws(() => validate(file)));
    }
});

test('validates every descriptor, not only the first', () => {
    withFile(JSON.stringify([descriptor, { ...descriptor, manifest: {} }]), (file) => {
        assert.throws(() => validate(file), /manifest\.id/);
    });
});

test('CLI fails with a filename and validation error', () => {
    withFile(JSON.stringify([{ ...descriptor, manifest: {} }]), (file) => {
        const result = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
        assert.equal(result.status, 1);
        assert.ok(result.stderr.includes(file));
        assert.match(result.stderr, /manifest\.id/);
    });
});

test('CLI succeeds for valid JSON without modifying the artifact', () => {
    const contents = JSON.stringify([descriptor]);
    withFile(contents, (file) => {
        const result = spawnSync(process.execPath, [script, file], { encoding: 'utf8' });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(fs.readFileSync(file, 'utf8'), contents);
    });
});

test('npm workspace prepublish hook rejects invalid JSON', { skip: !process.env.npm_execpath }, () => {
    withFile('{', (file) => {
        const result = spawnSync(process.execPath, [
            process.env.npm_execpath,
            'run', 'prepublishOnly', '--workspace', 'stremio-official-addons', '--', file,
        ], { cwd: path.join(__dirname, '..'), encoding: 'utf8' });
        assert.equal(result.status, 1, result.stdout + result.stderr);
        assert.ok(result.stderr.includes(file));
    });
});
