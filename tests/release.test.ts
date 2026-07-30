import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("Android release contract", () => {
  it("builds and verifies a signed APK with patched native TDLib", async () => {
    const workflow = await readFile(path.resolve(".github/workflows/release.yml"), "utf8");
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
    expect(workflow).toContain("crossgram.getFileUrl");
    expect(workflow).toContain("bridge-media:");
    expect(workflow).toContain("softprops/action-gh-release");
    expect(workflow).toContain("SHA256SUMS.txt");
  });
});
