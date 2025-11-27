const { resolve } = require;

const OFF = 0;
const ERROR = 2;

module.exports = {
  env: {
    browser: true,
    es6: true,
    node: true,
  },
  extends: [
    'airbnb',
    'airbnb/hooks',
    'plugin:react/recommended',
    'plugin:@typescript-eslint/recommended',
    'prettier',
    // 专门支持了 eslint-plugin-react
    'prettier/react',
    // 专门支持了 @typescript-eslint/eslint-plugin
    'prettier/@typescript-eslint',
  ],
  globals: {
    Atomics: 'readonly',
    SharedArrayBuffer: 'readonly',
  },
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 2018,
    sourceType: 'module',
  },
  plugins: ['react', '@typescript-eslint'],
  rules: {
    'import/extensions': [
      ERROR,
      'ignorePackages',
      {
        ts: 'never',
        tsx: 'never',
        // json: 'never',
        js: 'never',
      },
    ],
    'linebreak-style': OFF,
    '@typescript-eslint/explicit-function-return-type': OFF,
    '@typescript-eslint/no-explicit-any': OFF,
    '@typescript-eslint/no-non-null-assertion': OFF,
    '@typescript-eslint/no-use-before-define': OFF,
    '@typescript-eslint/no-useless-constructor': ERROR,

    'react/jsx-filename-extension': [ERROR, { extensions: ['.tsx', '.jsx', '.js'] }],
    'react/jsx-indent-props': [ERROR, 2],
    'react/jsx-indent': [ERROR, 2],
    'react/require-default-props': OFF,
    'react/destructuring-assignment': OFF,

    'func-names': OFF,
    'lines-between-class-members': OFF,
    'max-classes-per-file': OFF,
    'no-console': ERROR,
    'no-empty': OFF,
    'no-param-reassign': OFF,
    'no-plusplus': OFF,
    'no-underscore-dangle': OFF,
    // 'no-unused-expressions': OFF,
    'no-use-before-define': OFF,
    'no-useless-constructor': OFF,

    'import/prefer-default-export': OFF,
    '@typescript-eslint/ban-ts-comment': OFF,
    '@typescript-eslint/explicit-module-boundary-types': OFF,
    'react/prefer-stateless-function': OFF,
    'react/prop-types': OFF,
    'react/no-array-index-key': OFF,
    'react/jsx-props-no-spreading': OFF,
    'unicorn/no-reduce': OFF,
    '@typescript-eslint/no-unused-vars': ERROR,
    'consistent-return': OFF,
    'import/no-unresolved': [OFF, { ignore: ['^@/'] }],
    'prefer-destructuring': OFF,
    'promise/no-promise-in-callback': OFF,
    'promise/catch-or-return': OFF,
    'import/no-cycle': OFF,
    'global-require': OFF,
    'react/display-name': OFF,
    'jsx-a11y/no-static-element-interactions': OFF,
    'jsx-a11y/click-events-have-key-events': OFF,
    'jsx-a11y/no-noninteractive-element-interactions': OFF,
    '@typescript-eslint/no-empty-function': OFF,
    // '@typescript-eslint/no-unused-expressions': OFF,
    'jsx-a11y/anchor-is-valid': OFF,
    '@typescript-eslint/no-unused-expressions': OFF,
    'no-unused-expressions': OFF,
    '@typescript-eslint/ban-ts-ignore': OFF,
    'no-nested-ternary': OFF,
    '@typescript-eslint/no-empty-interface': OFF,
    '@typescript-eslint/no-inferrable-types': OFF,
    'import/no-extraneous-dependencies': OFF,
    'no-multiple-empty-lines': ERROR,
    'no-trailing-spaces': ERROR,
    'no-multi-spaces': ERROR,
    'semi': ['error', 'always'],
    '@typescript-eslint/camelcase': OFF,
    'quotes': ['error', 'single'],
    'react/jsx-no-bind': OFF,
    'no-shadow':OFF,
    '@typescript-eslint/no-shadow': ERROR
  },
  settings: {
    'import/resolver': {
      node: {
        // 指定 eslint-plugin-import 解析的后缀名
        extensions: ['.ts', '.tsx', '.js', '.json'],
      },
      typescript: {
        // 配置 eslint-import-resolver-typescript 读取 tsconfig.json 的路径
        project: [resolve('./tsconfig.json')],
      },
    },
  },
  overrides: [
    {
      files: ['**/*.d.ts'],
      rules: {
        'import/no-duplicates': OFF,
      },
    },
    {
      files: ['scripts/**/*.ts'],
      rules: {
        'import/no-extraneous-dependencies': OFF,
      },
    },
  ],
};
