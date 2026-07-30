import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Android release contract", () => {
  it("builds and verifies a signed APK with patched native TDLib", async () => {
    const [workflow, readme] = await Promise.all([
      readFile(path.resolve(".github/workflows/release.yml"), "utf8"),
      readFile(path.resolve("README.md"), "utf8"),
    ]);
    expect(workflow).toContain("TGX-Android/Telegram-X");
    expect(workflow).toContain("submodules: recursive");
    expect(workflow).toContain("crossgram-project/crossgram-tdlib");
    expect(workflow).toContain("Build and install direct-download TDLib");
    expect(workflow).toContain("actions/cache/restore@v4");
    expect(workflow).toContain("actions/cache/save@v4");
    expect(workflow).toContain("Verify installed direct-download TDLib");
    expect(workflow).toContain("./build-openssl.sh shared openssl build/openssl");
    expect(workflow).toContain("./build-tdlib.sh td build/td build/openssl");
    expect(workflow).toContain("assembleLatestUniversalRelease");
    expect(workflow).toContain("org.crossgram.telegramx");
    expect(workflow).toContain("CROSSGRAM_DEFAULT_API_ID: '24862414'");
    expect(workflow).toContain(
      "CROSSGRAM_DEFAULT_API_HASH: '1745670d4621f50d831db069ecc40285'",
    );
    expect(workflow).not.toContain("TELEGRAM_API_ID:-1");
    expect(workflow).not.toContain("00000000000000000000000000000000");
    expect(workflow).toContain("crossgram.getFileUrl");
    expect(workflow).toContain("bridge-media:");
    expect(workflow).toContain("softprops/action-gh-release");
    expect(workflow).toContain("SHA256SUMS.txt");
    expect(readme).toContain("use the Crossgram Telegram API identity by default");
    expect(readme).toContain("a partial override fails the build");
  });
});
