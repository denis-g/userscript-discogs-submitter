import userscripts from 'eslint-plugin-userscripts';
import globals from 'globals';
import pkg from './package.json' with { type: 'json' };

export default [
  {
    files: [pkg.main],
    plugins: {
      userscripts: {
        rules: userscripts.rules,
      },
    },
    languageOptions: {
      sourceType: 'script',
      globals: {
        ...globals.browser,
        ...globals.es2024,
        ...globals.greasemonkey,
      },
    },
    rules: {
      ...userscripts.configs.recommended.rules,
      'indent': ['error', 4],
      // Tampermonkey rules
      // https://github.com/Tampermonkey/tampermonkey/issues/1686#issuecomment-1403657330
      'curly': [1, 'multi-line'],
      'dot-notation': [1, { allowKeywords: true }],
      'no-caller': 1,
      'no-case-declarations': 2,
      'no-empty-pattern': 2,
      'no-eval': 1,
      'no-extra-bind': 1,
      'no-fallthrough': 1,
      'no-global-assign': 1,
      'no-implicit-globals': 2,
      'no-implied-eval': 1,
      'no-lone-blocks': 1,
      'no-loop-func': 1,
      'no-multi-spaces': 1,
      'no-multi-str': 1,
      'no-octal-escape': 2,
      'no-octal': 2,
      'no-proto': 1,
      'no-redeclare': 2,
      'no-return-assign': 1,
      'no-sequences': 1,
      'no-undef': 1,
      'no-useless-call': 1,
      'no-useless-concat': 1,
      'no-with': 1,
    },
  },
];
