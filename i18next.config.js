const locales = require('./i18next-locales');

module.exports = {
    locales,
    extract: {
        input: 'src/**/*.{ts,tsx}',
        output: 'src/locales/{{language}}.json',
        defaultNS: false,
        removeUnusedKeys: false,
        indentation: 4,
        sort: true,
        nsSeparator: ':::',
        keySeparator: '::',
        pluralSeparator: '__',
        contextSeparator: '__',
    },
};
