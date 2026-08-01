import { copyFile, mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { patchTelegramX } from "../src/patch.js";

const sourceRoot = process.env.CROSSGRAM_TELEGRAM_X_SOURCE;
const fixtureFiles = [
  "app/src/main/java/org/thunderdog/challegram/telegram/Tdlib.java",
  "app/src/main/java/org/thunderdog/challegram/ui/IntroController.java",
  "app/src/main/res/values/ids.xml",
  "tdlib/source/build-openssl.sh",
  "tdlib/source/build-tdlib.sh",
];

describe.skipIf(!sourceRoot)("current Telegram X source", () => {
  let fixtureRoot: string;

  beforeAll(async () => {
    fixtureRoot = await mkdtemp(path.join(os.tmpdir(), "crossgram-telegram-x-"));
    for (const relative of fixtureFiles) {
      await mkdir(path.dirname(path.join(fixtureRoot, relative)), { recursive: true });
      await copyFile(path.join(sourceRoot!, relative), path.join(fixtureRoot, relative));
    }
  });

  afterAll(async () => {
    await rm(fixtureRoot, { recursive: true, force: true });
  });

  it("patches the real current source and is idempotent", async () => {
    const first = await patchTelegramX(fixtureRoot);
    expect(first.changedFiles).toHaveLength(9);
    expect((await patchTelegramX(fixtureRoot)).changedFiles).toEqual([]);

    const tdlib = await readFile(path.join(fixtureRoot, fixtureFiles[0]), "utf8");
    const option = tdlib.indexOf("CrossgramServerConfiguration.TDLIB_OPTION_NAME");
    const parameters = tdlib.indexOf("client.send(tdlib.parameters", option);
    expect(option).toBeGreaterThan(-1);
    expect(parameters).toBeGreaterThan(option);
    expect(tdlib.slice(option, parameters)).toContain("ignored -> { }");
    expect(tdlib.slice(option, parameters)).not.toContain("optionResult ->");
    expect(tdlib).toContain("deadlocks startup on the Optimizing Database screen");
    expect(tdlib).toContain("CrossgramServerConfigurationStore.databaseDirectory(");
    expect(tdlib).toContain("restartForCrossgramServerChange");

    const intro = await readFile(path.join(fixtureRoot, fixtureFiles[1]), "utf8");
    expect(intro).toContain("serverButton.setId(R.id.btn_crossgram_server)");
    expect(intro).toContain("CrossgramServerDialog.show(this, getTdlib())");

    const opensslBuild = await readFile(path.join(fixtureRoot, fixtureFiles[3]), "utf8");
    expect(opensslBuild).toContain('source "$(pwd)/setup.sh" --full || exit 1');

    const build = await readFile(path.join(fixtureRoot, fixtureFiles[4]), "utf8");
    expect(build).toContain("apply_crossgram_tdlib \"$TDLIB_SOURCE_DIR\"");
    expect(build.indexOf("apply_crossgram_tdlib \"$TDLIB_SOURCE_DIR\""))
      .toBeLessThan(build.indexOf("pushd \"$TDLIB_SOURCE_DIR/example/android\""));
  });
});
