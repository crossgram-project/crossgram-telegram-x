# Crossgram Telegram X patcher

`crossgram-telegram-x` semantically adds per-account Crossgram server selection
and direct `bridge-media:` downloads to
[Telegram X](https://github.com/TGX-Android/Telegram-X). The native protocol
implementation is shared with Unigram and Mithka through
[crossgram-tdlib](https://github.com/crossgram-project/crossgram-tdlib).

## Behavior

- A visible **Server** button on the welcome page opens a multiline JSON editor.
- **Apply** validates and persists a custom server for the current Telegram X
  account slot; **Official Telegram** clears only that slot's selection.
- Missing DC IDs 1–5 inherit the top-level host and port.
- The Java normalizer creates the same deterministic ID and database namespace
  as crossgram-tdlib and the other clients.
- Official Telegram, different custom servers, and different account slots do
  not reuse a TDLib database or files directory.
- Telegram X sends `x_crossgram_server_configuration` and waits for `ok` before
  `setTdlibParameters`. Rejection fails closed.
- Changing the selection closes and recreates the current TDLib client.
- With a custom server selected, documents and photos whose file reference is
  `bridge-media:<id>` are resolved through `crossgram.getFileUrl` and fetched
  with validated HTTP byte ranges. Resolver, metadata, HTTP, or range failures
  retry the same part through relay `upload.getFile`.

## Server JSON

```json
{
  "name": "Local Crossgram",
  "enable_special_config": false,
  "host": "192.168.1.100",
  "port": 4430,
  "rsa_key": "-----BEGIN RSA PUBLIC KEY-----\n...\n-----END RSA PUBLIC KEY-----",
  "dcs": [
    { "id": 2, "ip": "192.168.1.102", "port": 4430 }
  ]
}
```

`name`, `host`, `port`, and `rsa_key` are required. Hosts must be numeric IPv4
or IPv6 addresses, ports must be 1–65535, DC IDs must be unique, and the key
must use the PKCS#1 `BEGIN RSA PUBLIC KEY` PEM envelope. An explicit `id` is
optional; `enable_special_config` defaults to `true`.

## Patch Telegram X

Initialize Telegram X's prebuilt TDLib submodule first:

```bash
git -C /src/Telegram-X submodule update --init --depth 1 tdlib
corepack enable
yarn install --immutable
yarn patch:source --source /src/Telegram-X
```

Patch application is idempotent and fails when a required semantic anchor is
missing or ambiguous.

## Build native TDLib

Telegram X builds TDLib from `tdlib/source/td`. Initialize that nested submodule
and point the existing build script at a crossgram-tdlib checkout:

```bash
git -C /src/Telegram-X/tdlib submodule update --init --depth 1 source/td
export CROSSGRAM_TDLIB_PATCHER=/src/crossgram-tdlib
cd /src/Telegram-X/tdlib/source
./build-tdlib.sh
```

The patched build script applies crossgram-tdlib before TDLib source generation
and CMake configuration. It skips an already patched source tree and refuses to
build silently without the shared patcher. This supplies both server switching
and direct media downloads; there is no separate client-side HTTP patch.

## Releases

The release workflow pins a real Telegram X upstream revision, initializes all
native submodules, rebuilds TDLib after applying crossgram-tdlib, and produces a
signed universal APK with the independent package ID `org.crossgram.telegramx`.
It verifies `crossgram.getFileUrl` and `bridge-media:` in the packaged
`libtdjni.so` before publishing the APK and its SHA-256 checksum.

Release APKs use the Crossgram Telegram API identity by default. Maintainers
may override it by setting both `CROSSGRAM_TELEGRAM_API_ID` and
`CROSSGRAM_TELEGRAM_API_HASH`; a partial override fails the build.

## Verification

```bash
yarn check
CROSSGRAM_TELEGRAM_X_SOURCE=/src/Telegram-X yarn e2e:source
gradle -p tests/java test
```

The suite covers semantic edits, idempotency, the shared hash vector, malformed
configuration rejection, DC completion, per-account persistence, official and
custom database isolation, and a real-current-source E2E. CI also applies the
current crossgram-tdlib patch to Telegram X's pinned TDLib source and verifies
that the native direct-download implementation and internal resolver RPC are
present.

