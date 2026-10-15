# Crossgram Telegram X Patcher

向 [Telegram X](https://github.com/TGX-Android/Telegram-X) 注入按账号槽位隔离的 Crossgram 服务器切换与 `bridge-media:` 直连下载能力，底层原生协议通过 [crossgram-tdlib](https://github.com/crossgram-project/crossgram-tdlib) 实现。

## 行为特性

- 欢迎页提供 **Server** 按钮，支持按当前账号槽位保存自定义服务器 JSON 或恢复 **Official Telegram**。
- 官方服务器、不同自定义服务器与不同账号槽位各自使用独立的 TDLib 数据库与文件目录。
- 在 `setTdlibParameters` 前发送 `x_crossgram_server_configuration`；切换服务器时自动关闭并重建当前 TDLib 客户端。
- 对 `bridge-media:<id>` 文档与图片先通过 `crossgram.getFileUrl` 解析直链并以 HTTP `Range` 下载，失败时自动回退至 `upload.getFile`。

## 服务器配置 JSON

```json
{
  "name": "Local Crossgram",
  "enable_special_config": false,
  "host": "192.168.1.100",
  "port": 4430,
  "rsa_key": "-----BEGIN RSA PUBLIC KEY-----\n...\n-----END RSA PUBLIC KEY-----",
  "dcs": [
    { "id": 1, "ip": "192.168.1.100", "port": 4430 }
  ]
}
```

`name`、`host`（IPv4/IPv6 字面量）、`port`（1–65535）与 `rsa_key`（PKCS#1 `BEGIN RSA PUBLIC KEY` PEM）必填；未列出的 DC 1–5 自动继承顶层 `host` 与 `port`。

## 打补丁与构建

1. 初始化 Telegram X 的 `tdlib` 子模块并应用应用层补丁：
   ```bash
   git -C /src/Telegram-X submodule update --init --depth 1 tdlib
   corepack enable
   yarn install --immutable
   yarn patch:source --source /src/Telegram-X
   ```
2. 初始化 `tdlib/source/td` 子模块并编译注入了 `crossgram-tdlib` 的原生库：
   ```bash
   git -C /src/Telegram-X/tdlib submodule update --init --depth 1 source/td
   export CROSSGRAM_TDLIB_PATCHER=/src/crossgram-tdlib
   cd /src/Telegram-X/tdlib/source
   ./build-tdlib.sh
   ```

## 发布与凭据

发布 APK 默认使用 Crossgram 项目的 Telegram API 凭据；可通过同时设置 `CROSSGRAM_TELEGRAM_API_ID` 与 `CROSSGRAM_TELEGRAM_API_HASH` 覆盖（仅设置其中一项会使构建失败）。

## 测试与验证

```bash
yarn check
CROSSGRAM_TELEGRAM_X_SOURCE=/src/Telegram-X yarn e2e:source
gradle -p tests/java test
```
