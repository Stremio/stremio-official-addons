const fs = require('fs');
const path = require('path');
const linter = require('stremio-addon-linter');

function validate(file) {
    const descriptors = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!Array.isArray(descriptors) || descriptors.length === 0) {
        throw new Error('Expected a non-empty array of addon descriptors');
    }

    descriptors.forEach((descriptor, index) => {
        if (!descriptor || typeof descriptor.transportUrl !== 'string') {
            throw new Error(`Descriptor ${index}: transportUrl must be a string`);
        }
        const result = linter.lintManifest(descriptor.manifest);
        if (!result.valid) {
            throw new Error(`${descriptor.transportUrl}: ${result.errors.map((error) => error.message).join('\n')}`);
        }
    });
}

if (require.main === module) {
    const file = process.argv[2] || path.join(__dirname, '../index.json');
    try {
        validate(file);
        console.log(`${file} is valid`);
    } catch (error) {
        console.error(`${file}: ${error.message}`);
        process.exitCode = 1;
    }
}

module.exports = validate;
