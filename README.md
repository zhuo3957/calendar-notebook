# 📅 日历记事本

一个支持农历、二十四节气、法定节假日与事件分类统计的日历记事本。现已放弃网页版 / PWA，改为直接提供 **Windows 安装包（EXE）** 与 **Android 安装包（APK）** 下载。

## 📥 下载

前往 [Releases 页面](https://github.com/zhuo3957/calendar-notebook/releases/latest) 直接下载：

| 平台 | 文件 | 说明 |
| --- | --- | --- |
| Windows | `calendar-notebook-setup-x64.exe` | 安装版（可选择安装目录、创建桌面快捷方式） |
| Windows | `calendar-notebook-windows-x64-portable.zip` | 便携版，解压后运行 `日历记事本.exe` |
| Android | `calendar-notebook-android.apk` | 可直接安装（debug 签名） |

> 安装包未做代码签名：Windows 首次运行可能提示 SmartScreen，Android 安装时需允许「安装未知来源应用」。

## ✨ 功能

- 公历日历 + 农历 / 二十四节气 / 法定节假日（含调休标记）
- 事件记录：标题、分类、日期、备注，支持分类管理与左滑 / 长按手势
- 年度统计：各分类事件次数与占比
- 数据导入 / 导出（JSON 文件）
- 完全离线可用；「设置 → 节假日数据 → 检查更新」可联网更新最新节假日数据
- 桌面端与 Android 端数据各自保存在本机，跨设备可通过导出 / 导入 JSON 迁移

## 📁 项目结构

```
.
├─ .github/workflows/release.yml   # 打 tag 自动构建并发布 EXE + APK 到 GitHub Releases
├─ client/                         # Windows / Android 客户端
│  ├─ www/                         # 日历前端源码（HTML / CSS / JS / 内置农历库）
│  ├─ electron/                    # Electron 主进程与 preload（Windows 桌面端）
│  ├─ build/                       # 桌面端图标
│  ├─ android/                     # Capacitor Android 工程（含原生导出接口）
│  ├─ capacitor.config.json
│  └─ package.json
├─ src/                            # VS Code 扩展版源码（保留）
└─ package.json                    # VS Code 扩展清单
```

## 🛠 本地开发与构建

### Windows 桌面版（Electron）

```bash
cd client
npm install
npm start            # 启动开发版
npm run build:exe    # 构建安装版与便携版，输出到 client/dist/
```

### Android 版（Capacitor）

需要 JDK 21 与 Android SDK（编译使用 SDK 37）：

```bash
cd client
npm install
npx cap sync android
cd android
./gradlew assembleDebug
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

## 🚀 发布新版本

1. 修改 `client/package.json` 的 `version` 与 `client/android/app/build.gradle` 的 `versionName`（例如 `2.1.0`）
2. 提交并打 tag 推送：

```bash
git tag v2.1.0
git push origin v2.1.0
```

推送 tag 后 GitHub Actions 会自动构建 Windows 与 Android 安装包，并发布到 GitHub Releases。

## VS Code 扩展版

仓库根目录仍保留原有 VS Code 扩展源码（`src/`），使用 `npm run compile` 编译。
