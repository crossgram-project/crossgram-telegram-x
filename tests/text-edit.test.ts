import { describe, expect, it } from "vitest";

import { PatchError, insertAfterOnce, insertBeforeOnce, replaceOnce } from "../src/core/text-edit.js";

describe("semantic text editing", () => {
  it("inserts and replaces unique anchors idempotently", () => {
    expect(insertAfterOnce("a\nb", "a", "!", "a!", "fixture")).toBe("a!\nb");
    expect(insertBeforeOnce("a\nb", "b", "!", "!b", "fixture")).toBe("a\n!b");
    expect(replaceOnce("a\nb", "b", "c", "c", "fixture")).toBe("a\nc");
    expect(replaceOnce("a\nc", "b", "c", "c", "fixture")).toBe("a\nc");
  });

  it("rejects missing and ambiguous anchors", () => {
    expect(() => replaceOnce("a", "b", "c", "marker", "fixture")).toThrow(PatchError);
    expect(() => insertAfterOnce("a a", "a", "!", "marker", "fixture")).toThrow(/ambiguous/);
  });
});

