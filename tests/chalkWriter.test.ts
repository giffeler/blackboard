// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { ChalkWriter, mergeOptions, StrokeFontProvider } from "../src/index.js";
import { requireItem } from "./testAssertions.js";
import { createTestOptions } from "./testOptions.js";

describe("ChalkWriter", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("can relayout completed writing after container resize", async () => {
    vi.useFakeTimers();
    let resizeCallback: ResizeObserverCallback | undefined;
    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }

      observe(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", TestResizeObserver);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
      window.setTimeout(() => callback(performance.now()), 0),
    );
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      clearTimeout(id);
    });

    const container = document.createElement("div");
    mockBox(container, 1000, 500);

    const writer = new ChalkWriter(container, {
      fontProvider: new StrokeFontProvider({
        metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
        glyphs: {
          I: {
            advanceWidth: 4,
            strokes: [
              {
                points: [
                  { x: 0, y: 0 },
                  { x: 0, y: 10 },
                ],
              },
            ],
          },
        },
      }),
      fontSize: 20,
      strokeWidth: 2,
      jitter: 0,
      pressureVariation: 0,
      speed: 1000,
      resizeMode: "relayout",
      resizeDebounceMs: 20,
      pauses: { stroke: [0, 0], character: [0, 0], word: [0, 0], line: [0, 0] },
      seed: 1,
    });

    const writePromise = writer.write("I");
    await vi.advanceTimersByTimeAsync(1000);
    await writePromise;

    expect(container.querySelector("g[mask] path")?.getAttribute("d")).toBe("M 0 0 L 0 20");

    mockBox(container, 500, 250);
    resizeCallback?.([], {} as ResizeObserver);
    await vi.advanceTimersByTimeAsync(20);

    expect(container.querySelector("g[mask] path")?.getAttribute("d")).toBe("M 0 0 L 0 10");
    expect(container.querySelector("g[mask] path")?.getAttribute("stroke-width")).toBe("1");
  });

  it("preserves rendered SVG and viewBox after resize in scale mode", async () => {
    vi.useFakeTimers();
    let resizeCallback: ResizeObserverCallback | undefined;
    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }

      observe(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", TestResizeObserver);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) =>
      window.setTimeout(() => callback(performance.now()), 0),
    );
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      clearTimeout(id);
    });
    const container = document.createElement("div");
    mockBox(container, 1000, 500);
    const writer = new ChalkWriter(container, {
      fontProvider: createTestFontProvider(),
      fontSize: 20,
      strokeWidth: 2,
      jitter: 0,
      pressureVariation: 0,
      speed: 1000,
      resizeMode: "scale",
      resizeDebounceMs: 20,
      pauses: { stroke: [0, 0], character: [0, 0], word: [0, 0], line: [0, 0] },
      seed: 1,
    });

    const writePromise = writer.write("I");
    await vi.advanceTimersByTimeAsync(1000);
    await writePromise;
    const svg = container.querySelector("svg");
    const originalViewBox = svg?.getAttribute("viewBox");
    const originalPath = container.querySelector("g[mask] path")?.getAttribute("d");

    mockBox(container, 500, 250);
    resizeCallback?.([], {} as ResizeObserver);
    await vi.advanceTimersByTimeAsync(1000);

    expect(svg?.getAttribute("viewBox")).toBe(originalViewBox);
    expect(container.querySelector("g[mask] path")?.getAttribute("d")).toBe(originalPath);
  });

  it("keeps a replacement write active when the cancelled write resolves", async () => {
    vi.useFakeTimers();
    let resizeCallback: ResizeObserverCallback | undefined;
    class TestResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        resizeCallback = callback;
      }

      observe(): void {}
      disconnect(): void {}
    }
    vi.stubGlobal("ResizeObserver", TestResizeObserver);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(() => 1);
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const container = document.createElement("div");
    mockBox(container, 1000, 500);
    const writer = new ChalkWriter(container, {
      fontProvider: createTestFontProvider(),
      fontSize: 20,
      strokeWidth: 2,
      jitter: 0,
      pressureVariation: 0,
      resizeMode: "relayout",
      resizeDebounceMs: 20,
      seed: 1,
    });

    const firstWrite = writer.write("I");
    const secondWrite = writer.write("II");
    await firstWrite;

    mockBox(container, 500, 250);
    resizeCallback?.([], {} as ResizeObserver);
    await vi.advanceTimersByTimeAsync(20);

    const revealPaths = container.querySelectorAll<SVGPathElement>(
      "mask[data-chalk-writer-mask='true'] path",
    );
    expect(revealPaths).toHaveLength(2);
    expect(
      Array.from(revealPaths).every((path) => path.getAttribute("stroke-dashoffset") !== "0"),
    ).toBe(true);

    writer.cancel();
    await secondWrite;
    writer.destroy();
  });

  it("rejects use after destroy while keeping destroy idempotent", async () => {
    const container = document.createElement("div");
    const writer = new ChalkWriter(container);

    writer.destroy();

    expect(() => writer.destroy()).not.toThrow();
    expect(() => writer.setOptions({ speed: 100 })).toThrow(/after destroy/);
    await expect(writer.write("text")).rejects.toThrow(/after destroy/);
  });

  it("reports completed and cancelled writes", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const container = document.createElement("div");
    const writer = new ChalkWriter(container, {
      fontProvider: createTestFontProvider(),
      jitter: 0,
      pressureVariation: 0,
      pauses: { stroke: [0, 0], character: [0, 0], word: [0, 0], line: [0, 0] },
      seed: 1,
    });

    const completedWrite = writer.write("I", { speed: 1000 });
    requireItem(callbacks, 0)(1000);
    await expect(completedWrite).resolves.toBe("completed");

    const cancelledWrite = writer.write("I");
    writer.cancel();
    await expect(cancelledWrite).resolves.toBe("cancelled");
  });

  it("clears an active animation without allowing a later frame to restart it", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    const cancelFrame = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const container = document.createElement("div");
    const writer = new ChalkWriter(container, {
      fontProvider: createTestFontProvider(),
      jitter: 0,
      pressureVariation: 0,
      seed: 1,
    });

    const writePromise = writer.write("I");
    expect(container.querySelector("mask path")).not.toBeNull();

    writer.clear();
    await expect(writePromise).resolves.toBe("cancelled");
    expect(container.querySelector("path")).toBeNull();
    expect(cancelFrame).toHaveBeenCalledTimes(1);

    const requestedFrames = callbacks.length;
    requireItem(callbacks, 0)(500);
    expect(callbacks).toHaveLength(requestedFrames);
    expect(container.querySelector("path")).toBeNull();
  });

  it("reveals immediately when reduced motion is preferred", async () => {
    const requestFrame = vi.spyOn(window, "requestAnimationFrame");
    vi.stubGlobal("matchMedia", vi.fn().mockReturnValue({ matches: true }));
    const container = document.createElement("div");
    const writer = new ChalkWriter(container, {
      fontProvider: createTestFontProvider(),
      strokeWidth: 4,
      jitter: 0,
      pressureVariation: 0,
      seed: 1,
    });

    await expect(writer.write("I")).resolves.toBe("completed");

    expect(requestFrame).not.toHaveBeenCalled();
    expect(container.querySelector("mask path")?.getAttribute("stroke-dashoffset")).toBe("8");
  });

  it("animates when reduced motion is not preferred or respect is disabled", async () => {
    const callbacks: FrameRequestCallback[] = [];
    const matchMedia = vi.fn().mockReturnValue({ matches: false });
    vi.stubGlobal("matchMedia", matchMedia);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const writer = new ChalkWriter(document.createElement("div"), {
      fontProvider: createTestFontProvider(),
      jitter: 0,
      pressureVariation: 0,
      seed: 1,
    });

    const regularWrite = writer.write("I");
    expect(callbacks).toHaveLength(1);
    writer.cancel();
    await expect(regularWrite).resolves.toBe("cancelled");

    matchMedia.mockReturnValue({ matches: true });
    const optedOutWrite = writer.write("I", { respectReducedMotion: false });
    expect(callbacks).toHaveLength(2);
    writer.cancel();
    await expect(optedOutWrite).resolves.toBe("cancelled");
  });
});

describe("mergeOptions", () => {
  it("defensively copies option ranges", () => {
    const opacityRange: [number, number] = [0.2, 0.8];
    const characterPause: [number, number] = [10, 20];
    const merged = mergeOptions(createTestOptions(), {
      opacityRange,
      pauses: { character: characterPause },
    });

    opacityRange[0] = 0.7;
    characterPause[0] = 99;

    expect(merged.opacityRange).toEqual([0.2, 0.8]);
    expect(merged.pauses.character).toEqual([10, 20]);
  });

  it("rejects invalid numeric ranges before rendering", () => {
    const options = createTestOptions();

    expect(() => mergeOptions(options, { speed: 0 })).toThrow(/speed/);
    expect(() => mergeOptions(options, { opacityRange: [0.9, 0.2] })).toThrow(/opacityRange/);
    expect(() => mergeOptions(options, { pressureVariation: 1.1 })).toThrow(/pressureVariation/);
    expect(() => mergeOptions(options, { pauses: { word: [-1, 10] } })).toThrow(/pauses\.word/);
    expect(() =>
      mergeOptions(options, { respectReducedMotion: "yes" as unknown as boolean }),
    ).toThrow(/respectReducedMotion/);
  });

  it("rejects missing and malformed font providers", () => {
    const options = createTestOptions();

    expect(() =>
      mergeOptions({ ...options, fontProvider: undefined as unknown as StrokeFontProvider }, {}),
    ).toThrow(/fontProvider/);
    expect(() =>
      mergeOptions(
        {
          ...options,
          fontProvider: { getGlyph: () => undefined } as unknown as StrokeFontProvider,
        },
        {},
      ),
    ).toThrow(/fontProvider/);
  });
});

function mockBox(element: Element, width: number, height: number): void {
  element.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      width,
      height,
      top: 0,
      right: width,
      bottom: height,
      left: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

function createTestFontProvider(): StrokeFontProvider {
  return new StrokeFontProvider({
    metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
    glyphs: {
      I: {
        advanceWidth: 4,
        strokes: [
          {
            points: [
              { x: 0, y: 0 },
              { x: 0, y: 10 },
            ],
          },
        ],
      },
    },
  });
}
