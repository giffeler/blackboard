// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { StrokeFontProvider } from "../src/font/StrokeFontProvider.js";

describe("default font loading", () => {
  afterEach(() => {
    vi.doUnmock("../src/font/defaultHersheyTextFontProvider.js");
    vi.resetModules();
  });

  it("does not load the default font module when a custom provider is used", async () => {
    let defaultModuleLoaded = false;
    vi.doMock("../src/font/defaultHersheyTextFontProvider.js", () => {
      defaultModuleLoaded = true;
      throw new Error("The default font module should stay unloaded.");
    });
    const { ChalkWriter } = await import("../src/ChalkWriter.js");
    const fontProvider = new StrokeFontProvider({
      metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
      glyphs: {},
    });
    const writer = new ChalkWriter(document.createElement("div"), { fontProvider });

    await expect(writer.write("")).resolves.toBe("completed");
    expect(defaultModuleLoaded).toBe(false);
  });
});
