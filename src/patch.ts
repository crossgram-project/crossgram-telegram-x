import { access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { readUtf8, writeUtf8IfChanged } from "./core/files.js";
import { insertAfterOnce, insertBeforeOnce, replaceOnce } from "./core/text-edit.js";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const featureRoot = path.join(repositoryRoot, "features", "server-switch", "files");

const featureFiles = [
  "app/src/main/java/org/thunderdog/challegram/crossgram/CrossgramServerConfiguration.java",
  "app/src/main/java/org/thunderdog/challegram/crossgram/CrossgramServerConfigurationStore.java",
  "app/src/main/java/org/thunderdog/challegram/crossgram/CrossgramSettingsBackend.java",
  "app/src/main/java/org/thunderdog/challegram/crossgram/CrossgramServerDialog.java",
];

export interface PatchResult {
  changedFiles: string[];
}

async function editFile(
  root: string,
  relative: string,
  changedFiles: string[],
  transform: (source: string) => string,
): Promise<void> {
  const file = path.join(root, relative);
  const original = await readUtf8(file);
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const normalized = original.replaceAll("\r\n", "\n");
  const edited = transform(normalized);
  const output = eol === "\n" ? edited : edited.replaceAll("\n", "\r\n");
  if (await writeUtf8IfChanged(file, output)) changedFiles.push(relative);
}

async function installFeatureFiles(root: string, changedFiles: string[]): Promise<void> {
  for (const relative of featureFiles) {
    const content = await readUtf8(path.join(featureRoot, relative));
    if (await writeUtf8IfChanged(path.join(root, relative), content)) changedFiles.push(relative);
  }
}

export async function patchTelegramX(root: string): Promise<PatchResult> {
  const changedFiles: string[] = [];
  await access(path.join(root, "app", "src", "main", "java", "org", "thunderdog", "challegram", "telegram", "Tdlib.java"));
  await access(path.join(root, "tdlib", "source", "build-openssl.sh"));
  await access(path.join(root, "tdlib", "source", "build-tdlib.sh"));
  await installFeatureFiles(root, changedFiles);

  await editFile(root, "app/src/main/java/org/thunderdog/challegram/telegram/Tdlib.java", changedFiles, (source) => {
    source = insertAfterOnce(
      source,
      "import org.thunderdog.challegram.config.Config;",
      "\nimport org.thunderdog.challegram.crossgram.CrossgramServerConfiguration;\nimport org.thunderdog.challegram.crossgram.CrossgramServerConfigurationStore;\nimport org.thunderdog.challegram.crossgram.CrossgramSettingsBackend;",
      "import org.thunderdog.challegram.crossgram.CrossgramServerConfiguration;",
      "Tdlib.java",
    );
    source = insertAfterOnce(
      source,
      "  private final TdApi.SetTdlibParameters parameters;",
      "\n  private CrossgramServerConfiguration crossgramServerConfiguration;",
      "private CrossgramServerConfiguration crossgramServerConfiguration;",
      "Tdlib.java",
    );
    source = replaceOnce(
      source,
      `      client.send(tdlib.parameters, result -> {
        long elapsed = SystemClock.uptimeMillis() - time;
        TDLib.Tag.td_init("SetTdlibParameters response in %dms, accountId:%d, ok:%b", elapsed, tdlib.accountId, result.getConstructor() == TdApi.Ok.CONSTRUCTOR);
        if (result.getConstructor() == TdApi.Error.CONSTRUCTOR) {
          Tracer.onTdlibFatalError(tdlib, TdApi.SetTdlibParameters.class, (TdApi.Error) result, stackTrace);
        }
        openTimeoutSignal.cancel();
        tdlib.setIsOptimizing(false);
      });`,
      `      TdApi.OptionValue crossgramOptionValue = tdlib.crossgramServerConfiguration == null
        ? new TdApi.OptionValueEmpty()
        : new TdApi.OptionValueString(tdlib.crossgramServerConfiguration.serialize());
      client.send(new TdApi.SetOption(CrossgramServerConfiguration.TDLIB_OPTION_NAME, crossgramOptionValue), optionResult -> {
        if (optionResult.getConstructor() == TdApi.Error.CONSTRUCTOR) {
          openTimeoutSignal.cancel();
          Tracer.onTdlibFatalError(tdlib, TdApi.SetOption.class, (TdApi.Error) optionResult, stackTrace);
          return;
        }
        client.send(tdlib.parameters, result -> {
          long elapsed = SystemClock.uptimeMillis() - time;
          TDLib.Tag.td_init("SetTdlibParameters response in %dms, accountId:%d, ok:%b", elapsed, tdlib.accountId, result.getConstructor() == TdApi.Ok.CONSTRUCTOR);
          if (result.getConstructor() == TdApi.Error.CONSTRUCTOR) {
            Tracer.onTdlibFatalError(tdlib, TdApi.SetTdlibParameters.class, (TdApi.Error) result, stackTrace);
          }
          openTimeoutSignal.cancel();
          tdlib.setIsOptimizing(false);
        });
      });`,
      "CrossgramServerConfiguration.TDLIB_OPTION_NAME",
      "Tdlib.java",
    );
    source = replaceOnce(
      source,
      `    parameters.useTestDc = isDebugInstance();
    parameters.databaseDirectory = TdlibManager.getTdlibDirectory(accountId, false);
    parameters.filesDirectory = TdlibManager.getTdlibDirectory(accountId, !isService);`,
      `    crossgramServerConfiguration = new CrossgramServerConfigurationStore(
      new CrossgramSettingsBackend()).load(accountId);
    parameters.useTestDc = isDebugInstance();
    parameters.databaseDirectory = CrossgramServerConfigurationStore.databaseDirectory(
      TdlibManager.getTdlibDirectory(accountId, false), crossgramServerConfiguration);
    parameters.filesDirectory = CrossgramServerConfigurationStore.databaseDirectory(
      TdlibManager.getTdlibDirectory(accountId, !isService), crossgramServerConfiguration);`,
      "CrossgramServerConfigurationStore.databaseDirectory(",
      "Tdlib.java",
    );
    return insertAfterOnce(
      source,
      `  public int id () {
    return accountId;
  }`,
      `

  public void restartForCrossgramServerChange () {
    synchronized (clientLock) {
      if (client != null && !instancePaused) {
        client.sendClose();
      }
    }
  }`,
      "restartForCrossgramServerChange",
      "Tdlib.java",
    );
  });

  await editFile(root, "app/src/main/java/org/thunderdog/challegram/ui/IntroController.java", changedFiles, (source) => {
    source = insertAfterOnce(
      source,
      "import org.thunderdog.challegram.core.Lang;",
      "\nimport org.thunderdog.challegram.crossgram.CrossgramServerDialog;",
      "import org.thunderdog.challegram.crossgram.CrossgramServerDialog;",
      "IntroController.java",
    );
    source = insertAfterOnce(
      source,
      "    textWrap.addView(button);",
      `

    params = FrameLayoutFix.newParams(ViewGroup.LayoutParams.WRAP_CONTENT, Screen.dp(40f), Gravity.BOTTOM | Gravity.RIGHT);
    params.bottomMargin = Screen.dp(72f);
    params.rightMargin = Screen.dp(16f);
    serverButton = new NoScrollTextView(context);
    serverButton.setId(R.id.btn_crossgram_server);
    serverButton.setTypeface(Fonts.getRobotoMedium());
    serverButton.setTextSize(TypedValue.COMPLEX_UNIT_DIP, 15f);
    serverButton.setGravity(Gravity.CENTER);
    serverButton.setPadding(Screen.dp(16f), 0, Screen.dp(16f), Screen.dp(1f));
    serverButton.setText("Server");
    serverButton.setOnClickListener(this);
    serverButton.setLayoutParams(params);
    serverButton.setTextColor(Theme.getColor(ColorId.textNeutral));
    addThemeTextColorListener(serverButton, ColorId.textNeutral);
    RippleSupport.setSimpleWhiteBackground(serverButton);
    textWrap.addView(serverButton);`,
      "serverButton.setId(R.id.btn_crossgram_server)",
      "IntroController.java",
    );
    source = replaceOnce(
      source,
      `    } else if (viewId == R.id.btn_cancel) {
      requestLogin(true);
    }`,
      `    } else if (viewId == R.id.btn_cancel) {
      requestLogin(true);
    } else if (viewId == R.id.btn_crossgram_server) {
      CrossgramServerDialog.show(this, getTdlib());
    }`,
      "CrossgramServerDialog.show(this, getTdlib())",
      "IntroController.java",
    );
    return replaceOnce(
      source,
      "  private TextView button, continueButton;",
      "  private TextView button, continueButton, serverButton;",
      "button, continueButton, serverButton",
      "IntroController.java",
    );
  });

  await editFile(root, "app/src/main/res/values/ids.xml", changedFiles, (source) =>
    insertBeforeOnce(
      source,
      "</resources>",
      "  <item type=\"id\" name=\"btn_crossgram_server\" />\n",
      "name=\"btn_crossgram_server\"",
      "ids.xml",
    ));

  await editFile(root, "tdlib/source/build-openssl.sh", changedFiles, (source) =>
    replaceOnce(
      source,
      'source "$(pwd)/setup.sh" || exit 1',
      'source "$(pwd)/setup.sh" --full || exit 1',
      'source "$(pwd)/setup.sh" --full || exit 1',
      "tdlib/source/build-openssl.sh",
    ));

  await editFile(root, "tdlib/source/build-tdlib.sh", changedFiles, (source) => {
    source = insertAfterOnce(
      source,
      "#!/usr/bin/env bash",
      `

apply_crossgram_tdlib() {
  local tdlib_source="$1"
  if [[ -f "$tdlib_source/td/telegram/CrossgramServerConfig.cpp" ]]; then
    return
  fi
  if [[ -z "\${CROSSGRAM_TDLIB_PATCHER:-}" ]]; then
    echo "CROSSGRAM_TDLIB_PATCHER must point to a crossgram-tdlib checkout" >&2
    exit 1
  fi
  pushd "$CROSSGRAM_TDLIB_PATCHER" > /dev/null
  corepack yarn install --immutable
  corepack yarn patch:source --source "$tdlib_source"
  popd > /dev/null
}`,
      "apply_crossgram_tdlib()",
      "tdlib/source/build-tdlib.sh",
    );
    return insertAfterOnce(
      source,
      `OPENSSL_INSTALL_DIR="$(cd "$(dirname -- "$OPENSSL_INSTALL_DIR")" >/dev/null; pwd -P)/$(basename -- "$OPENSSL_INSTALL_DIR")"`,
      "\n\napply_crossgram_tdlib \"$TDLIB_SOURCE_DIR\"",
      "apply_crossgram_tdlib \"$TDLIB_SOURCE_DIR\"",
      "tdlib/source/build-tdlib.sh",
    );
  });

  changedFiles.sort();
  return { changedFiles };
}
