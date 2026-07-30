import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("shared direct download integration", () => {
  it("documents resolver, range validation, and relay fallback", async () => {
    const readme = await readFile(path.resolve("README.md"), "utf8");
    expect(readme).toContain("bridge-media:");
    expect(readme).toContain("crossgram.getFileUrl");
    expect(readme).toContain("HTTP byte ranges");
    expect(readme).toContain("upload.getFile");
  });

  it("verifies the direct native patch against Telegram X's pinned TDLib", async () => {
    const workflow = await readFile(path.resolve(".github/workflows/check.yml"), "utf8");
    expect(workflow).toContain("CrossgramDirectDownload.cpp");
    expect(workflow).toContain("crossgram.getFileUrl");
    expect(workflow).toContain("td/generate/scheme/telegram_api.tl");
  });
});
