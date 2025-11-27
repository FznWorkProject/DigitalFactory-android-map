/**
 * 更多插件参考：https://juejin.im/post/5dedd6c8f265da33d15884bf
 * npm customize-cra: https://www.npmjs.com/package/customize-cra
 */
const path = require('path');
const chalk = require('chalk');
const {
  override,
  overrideDevServer,
  fixBabelImports,
  addLessLoader,
  addWebpackAlias,
  addDecoratorsLegacy,
  addBabelPlugin,
  addWebpackExternals,
} = require('customize-cra');
const ProgressBarPlugin = require('progress-bar-webpack-plugin');
// const AntdDayjsWebpackPlugin = require('@jd/find-react-dayjs-webpack-plugin');
const LodashModuleReplacementPlugin = require('lodash-webpack-plugin');
const {
  BundleAnalyzerPlugin
} = require('webpack-bundle-analyzer');
const CopyPlugin = require('copy-webpack-plugin');
const CONFIG_FILE = process.env.CONFIG_FILE || 'development';

const myPlugins = [
  new ProgressBarPlugin({
    format: `  progress [:bar]  ${chalk.green.bold(
      ':percent',
    )} (:elapsed seconds)`,
    clear: false,
    width: 60,
  }),
  new LodashModuleReplacementPlugin({
    shorthands: true,
  }), // lodash
  new CopyPlugin({
    patterns: [{
        from: path.resolve(__dirname, `./static/config.${CONFIG_FILE}.js`),
        to: `./${process.env.REACT_APP_CONFIG_PATH}`,
      },
      // {
      //   from: path.resolve(__dirname, `./node_modules/@jd/find-react/dist/@jd/find-react.css`),
      //   to: `./${process.env.REACT_APP_LIGHT}`
      // },
      // {
      //   from: path.resolve(__dirname, `./node_modules/@jd/find-react/dist/@jd/find-react.dark.css`),
      //   to: `./${process.env.REACT_APP_DARK}`
      // },
    ],
  }),
  // new AntdDayjsWebpackPlugin(),
  process.env.REACT_APP_ENV === 'report' &&
  new BundleAnalyzerPlugin({
    analyzerMode: 'static',
  }),
].filter(Boolean);

const addCustomize = () => (config) => {
  if (process.env.NODE_ENV === 'production') {
    config.devtool = false;
  }
  config.plugins = [...config.plugins, ...myPlugins];

  // 1.修改、添加loader 配置 :
  // 所有的loaders规则是在config.module.rules(数组)的第二项
  // 即：config.module.rules[2].oneof  (如果不是，具体可以打印 一下是第几项目)
  // 修改 less-loader 配置 ，规则 loader 在第7项
  const loaders = config.module.rules.find((rule) =>
    Array.isArray(rule.oneOf),
  ).oneOf;
  // *.less 也会有css Module
  // loaders[7].use[1].options.modules = true;

  // style-resources-loader 使用less变量的less文件不用每次输入 @import ‘～variable.less’了
  loaders[7].use.push({
    loader: 'style-resources-loader',
    options: {
      patterns: [path.resolve(__dirname, 'src/styles/theme/variable.less')],
    },
  });
  loaders[1].test = /\.(png|jpe?g|gif|svg)$/;
  loaders[1].options.limit = 5000000;
  loaders[1].options.publicPath = "/";
  loaders[1].options.esModule = false;
  return config;
};

module.exports = {
  webpack: override(
    addDecoratorsLegacy(),

    // 去掉find-react样式,直接使用light/dark.css
    fixBabelImports('antd', {
      libraryDirectory: 'es',
      style: true,
    }),
    fixBabelImports('lodash', {
      libraryDirectory: '',
      camel2DashComponentName: false,
    }),

    addBabelPlugin([
      'transform-imports',
      {
        'uc-fun': {
          // eslint-disable-next-line
          transform: 'uc-fun/src/${member}',
          preventFullImport: true,
        },
      },
    ]),

    addLessLoader({
      javascriptEnabled: true,
      modifyVars: {
        hack: `true;@import "${path.resolve(
          __dirname,
          'src/styles/theme/variable.less',
        )}";`,
      },
      localIdentName: process.env.NODE_ENV === 'production' ?
        '[local]__[hash:base64:10]' : '[path][name]__[local]__[hash:base64:5]', // 自定义 CSS Modules 的 localIdentName
    }),

    addWebpackAlias({
      '@': path.resolve(__dirname, 'src'),
      src: path.resolve(__dirname, 'src'),
      common: path.resolve(__dirname, 'src/components'),
    }),

    addWebpackExternals({
      envSetting: 'GLOBAL_CONFIG',
    }),

    addCustomize(),
  ),

  devServer: overrideDevServer((configFunction) => {
    // 配置跨域
    configFunction.sockHost = 'localhost';
    configFunction.proxy = {
      '/leador/': {
        //登录接口 本地开发用
        target: 'https://prod.com/',
        changeOrigin: true,
        headers: {
          username: 'IljMO9NIhhOwZWnQR418fw==',
        },
      },
      '/api/**': {
        target: 'http://192.168.9.30:30923/',
        changeOrigin: true,
      }
    };

    return configFunction;
  }),
};