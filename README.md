## introduction

- react-template

## Project setup

```
npm install
```

### development

```
npm start
```

##　开发环境:

- node: 10.14.1
- npm: 6.4.1
- react: 16.13.1
- antd: antd 组件库: https://ant.design/docs/react/getting-started-cn

## 项目说明:

本项目是react项目模板，包含了路由、全局状态管理、api封装、mock数据等
## 部署:

### 环境说明:

static 文件下, 不同文件对应不同的环境,针对不同的项目，对环境域名进行调整

- **development** 本地开发环境(http://build.com)
- **build** 开发环境(http://build.com)
- **test** 测试环境(http://test.com)
- **production** 生产环境(http://prod.com)


### 环境变量说明

所有项目配置抽离到 static/config.\*.js 文件

> 为了兼容以前的 env 文件, 全部变量都是 string 类型

之后不同环境, 只需要修改 build/config.js 文件就可以不同环境直接部署了.

| 变量名                     | 说明                 | 默认值               | 示例                                  |
| -------------------------- | -------------------- | -------------------- | ------------------------------------- |
| **REACT_APP_API_BASE_URL** | 接口的 host          | window.location.host | 'http://test.jd.com',                 |

### 测试环境

可以参考`pub-test.sh`脚本

### 生产环境

TODO

## 目录结构

```bash
- static  # 静态文件
  - js
  - css
  - images
- public
  - favicon.ico
  - index.html  # 入口html
- src   # 业务代码
  - assets  # 图片，字体等资源
  - api # 接口交互模块
  - components  # 公共组件
  - config  # 业务组件配置, 公共静态变量
  - router   # react router
  - store   # mobx
  - styles   # 主题模块,重置样式，全局样式
  - utils  # 常用工具函数
  - views   # 视图组件

  - App.js
  - index.js   # 入口js
- .env.[mode] # 环境变量
- .gitlab-ci.yml # cicd 配置文件
- README.MD
```

## 命名规范

- 文件名：见[Airbnb React/JSX 编码规范](https://github.com/JasonBoy/javascript/tree/master/react)
  - _.js 结尾的文件及与其对应的 _.js \*.styl 使用大驼峰　——　`HelloWorld.js; HelloWorld.js; HelloWorld.styl`
  - 其他文件使用小驼峰 —— `main.js`
  - 应用 css module 的 less 文件, 命名为 \*.module.less ,例如'HelloWorld.module.less',否则 css module 无效
- 变量命名：小驼峰　——　`userName`

## 分支结构

- `master` 生产分支，只允许从 `test`、`hotfix/<bugName>` 分支合并；
- 开发新功能, 切`feature/<name>`分支, 开发完后,合并 dev
- dev 只用于联调和开发人员自测
- 在 test 分支上测出的历史 bug，在 test 切`fixbug/<bugname>`，修复完提交 merge request 到 test,dev
- 在 master 分支测出的历史 bug，切`hotfix/<bugname>`，修复完提交 merge request 到 master,并 cherry-pick 到 dev,test
- 所有 bug 修复完成，准备上线，合并 `test` 到 master

## 分支权限

| 分支名                   | 别名 | 是否保护 | push 权限 | merge 权限 |
| ------------------------ | ---- | -------- | --------- | ---------- |
| `master`                 | 生产 | 是       | no one    | master     |
| `test`                   | 测试 | 是       | no one    | master     |
| `dev`                    | 开发 | 是       | no one    | master     |
| `feature/<feature name>` | -    | 否       |
| `fix/<fix name>` | -    | 否       |
| `hotfix/<bug>`           | -    | 否       |

## 代码审核

- 向 `dev`,`test` 合并代码需要提交 merge request，assign 给其他人审核
- 尽量避免自己提交 merge request； 自己合并



## 代码规范

1. 及时删除无用代码
2. 函数前面尽量写注释,关键代码也要写注释.
3. 业务代码尽量不要耦合技术实现
4. 类型声明尽量少使用 any 和 as

## 打包部署
