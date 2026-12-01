import babelParser from '@babel/eslint-parser'

// No rules are enabled, as before: linting only checks that the source parses.
export default [
  {
    files: ['src/**/*.js'],
    languageOptions: {
      parser: babelParser,
    },
  },
]
