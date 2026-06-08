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
    const timeline: TimelineEntry[] = [{ stroke, duration: 1000, pauseAfter: 0, opacity: 1 }];

    const promise = scheduler.play(rendered, timeline);
    scheduler.cancel();

    await expect(promise).resolves.toBeUndefined();
  });
});
