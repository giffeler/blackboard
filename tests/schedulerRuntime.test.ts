// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from "vitest";
import { StrokeScheduler, type RenderedStroke, type TimelineEntry } from "../src";

describe("StrokeScheduler runtime", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("resolves an active play promise when cancelled", async () => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const scheduler = new StrokeScheduler();
    const stroke = {
      id: 0,
      char: "A",
      lineIndex: 0,
      charIndex: 0,
      strokeIndex: 0,
      kind: "glyph" as const,
      points: [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ],
    };
    const rendered: RenderedStroke[] = [{ stroke, element: path, elements: [path], length: 10 }];
    const timeline: TimelineEntry[] = [{ stroke, duration: 1000, pauseAfter: 0 }];

    const promise = scheduler.play(rendered, timeline);
    scheduler.cancel();

    await expect(promise).resolves.toBe("cancelled");
  });

  it("overlaps adjacent zero-pause characters in one continuous playback loop", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const firstPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const secondPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const scheduler = new StrokeScheduler();
    const firstStroke = makeStroke(0, "A", 0);
    const secondStroke = makeStroke(1, "B", 1);
    const rendered: RenderedStroke[] = [
      { stroke: firstStroke, element: firstPath, elements: [firstPath], length: 100 },
      { stroke: secondStroke, element: secondPath, elements: [secondPath], length: 100 },
    ];
    const timeline: TimelineEntry[] = [
      { stroke: firstStroke, duration: 100, pauseAfter: 0 },
      { stroke: secondStroke, duration: 100, pauseAfter: 0 },
    ];

    const promise = scheduler.play(rendered, timeline);
    callbacks[0](100);

    expect(firstPath.getAttribute("stroke-dashoffset")).toBe("0");
    expect(Number(secondPath.getAttribute("stroke-dashoffset"))).toBeLessThan(100);
    expect(Number(secondPath.getAttribute("stroke-dashoffset"))).toBeGreaterThan(0);

    scheduler.cancel();
    await expect(promise).resolves.toBe("cancelled");
  });

  it("keeps the reveal incomplete until eased progress reaches one", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});

    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const scheduler = new StrokeScheduler();
    const stroke = makeStroke(0, "A", 0);
    const rendered: RenderedStroke[] = [
      { stroke, element: path, elements: [path], length: 18, drawLength: 10 },
    ];
    const timeline: TimelineEntry[] = [
      { stroke, duration: 100, pauseAfter: 0 },
    ];

    const promise = scheduler.play(rendered, timeline);
    callbacks[0](99);

    expect(Number(path.getAttribute("stroke-dashoffset"))).toBeGreaterThan(8);

    callbacks[1](100);
    expect(path.getAttribute("stroke-dashoffset")).toBe("8");
    await expect(promise).resolves.toBe("completed");
  });

  it("limits DOM writes to initial and active stroke state changes", async () => {
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(performance, "now").mockReturnValue(0);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const setAttribute = vi.spyOn(SVGPathElement.prototype, "setAttribute");
    const scheduler = new StrokeScheduler();
    const strokes = Array.from({ length: 100 }, (_, index) => makeStroke(index, "A", index));
    const rendered: RenderedStroke[] = strokes.map((stroke) => {
      const element = document.createElementNS("http://www.w3.org/2000/svg", "path");
      return { stroke, element, elements: [element], length: 100 };
    });
    const timeline: TimelineEntry[] = strokes.map((stroke) => ({
      stroke,
      duration: 1000,
      pauseAfter: 0,
    }));

    const promise = scheduler.play(rendered, timeline);
    callbacks[0](10);
    callbacks[1](20);
    callbacks[2](30);

    expect(setAttribute).toHaveBeenCalledTimes(103);

    scheduler.cancel();
    await expect(promise).resolves.toBe("cancelled");
  });

  it("reports completed playback for an empty schedule", async () => {
    const scheduler = new StrokeScheduler();

    await expect(scheduler.play([], [])).resolves.toBe("completed");
  });
});

function makeStroke(id: number, char: string, charIndex: number) {
  return {
    id,
    char,
    lineIndex: 0,
    charIndex,
    strokeIndex: 0,
    kind: "glyph" as const,
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ],
  };
}
