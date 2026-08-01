import { describe, expect, it } from "vitest";

import { patchTdlibStartup, upstreamTdlibStartup } from "../src/core/startup.js";

describe("Telegram X TDLib startup ordering", () => {
  it("sends the Crossgram option without waiting before TDLib parameters", () => {
    const patched = patchTdlibStartup(upstreamTdlibStartup);
    const option = patched.indexOf("CrossgramServerConfiguration.TDLIB_OPTION_NAME");
    const parameters = patched.indexOf("client.send(tdlib.parameters", option);

    expect(option).toBeGreaterThan(-1);
    expect(parameters).toBeGreaterThan(option);
    expect(patched.slice(option, parameters)).toContain("ignored -> { }");
    expect(patched.slice(option, parameters)).not.toContain("optionResult ->");
    expect(patched).toContain("deadlocks startup on the Optimizing Database screen");
  });

  it("is idempotent", () => {
    const once = patchTdlibStartup(upstreamTdlibStartup);
    expect(patchTdlibStartup(once)).toBe(once);
  });
});
