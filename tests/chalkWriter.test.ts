// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { ChalkWriter, StrokeFontProvider } from "../src";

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
            strokes: [{ points: [{ x: 0, y: 0 }, { x: 0, y: 10 }] }],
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
