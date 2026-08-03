// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { createTimeline, glyphsToStrokes, layoutText, SeededRandom } from "../src/index.js";
import { SvgChalkRenderer } from "../src/render/SvgChalkRenderer.js";
import type { Point, PositionedStroke } from "../src/index.js";
import { requireItem } from "./testAssertions.js";
import { createTestOptions } from "./testOptions.js";

describe("createTimeline", () => {
  it("creates deterministic durations and pauses for a seed", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("AB", options));

    const first = createTimeline(strokes, options, new SeededRandom(456));
    const second = createTimeline(strokes, options, new SeededRandom(456));

    expect(first).toEqual(second);
    expect(first.every((entry) => entry.duration > 0)).toBe(true);
  });

  it("uses the jittered draw length to derive duration from speed", () => {
    const options = createTestOptions({ speed: 100, jitter: 1.5, strokeWidth: 2 });
    const strokes = [
      makeStroke(1, "A", 0, [
        [0, 0],
        [100, 0],
      ]),
    ];
    const renderer = new SvgChalkRenderer(document.createElement("div"));
    const rendered = renderer.render(strokes, options, new SeededRandom(7));
    const timingRandom = new SeededRandom(13);
    const speedScale = new SeededRandom(13).range(0.78, 1.25);
    const timeline = createTimeline(strokes, options, timingRandom, rendered);
    const renderedStroke = requireItem(rendered, 0);
    const expectedDuration = ((renderedStroke.drawLength ?? 0) / options.speed) * 1000 * speedScale;

    expect(renderedStroke.drawLength).not.toBe(100);
    expect(requireItem(timeline, 0).duration).toBeCloseTo(expectedDuration, 8);
  });

  it("uses word pauses when a rendered space separates strokes", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("A B", options));
    const timeline = createTimeline(strokes, options, new SeededRandom(1));
    const lastAStrokeIndex = findLastStrokeIndex(timeline, "A");

    expect(requireItem(timeline, lastAStrokeIndex).pauseAfter).toBe(50);
  });

  it("uses line pauses between lines", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("A\nB", options));
    const timeline = createTimeline(strokes, options, new SeededRandom(1));
    const lastAStrokeIndex = findLastStrokeIndex(timeline, "A");

    expect(requireItem(timeline, lastAStrokeIndex).pauseAfter).toBe(90);
  });

  it("does not pause after very short strokes within the same character", () => {
    const options = createTestOptions();
    const strokes = [
      makeStroke(1, "A", 0, [
        [0, 0],
        [2, 0],
      ]),
      makeStroke(2, "A", 0, [
        [2, 0],
        [12, 0],
      ]),
    ];
    const timeline = createTimeline(strokes, options, new SeededRandom(1));

    expect(requireItem(timeline, 0).pauseAfter).toBe(0);
  });

  it("keeps close character transitions nearly continuous", () => {
    const options = createTestOptions();
    const strokes = [
      makeStroke(1, "A", 0, [
        [0, 0],
        [20, 0],
      ]),
      makeStroke(2, "B", 1, [
        [22, 0],
        [42, 0],
      ]),
    ];
    const timeline = createTimeline(strokes, options, new SeededRandom(1));

    expect(requireItem(timeline, 0).pauseAfter).toBeLessThanOrEqual(5);
  });

  it("does not pause between adjacent characters when character pauses are disabled", () => {
    const options = createTestOptions({
      pauses: {
        character: [0, 0],
      },
    });
    const strokes = [
      makeStroke(1, "A", 0, [
        [0, 0],
        [20, 0],
      ]),
      makeStroke(2, "B", 1, [
        [40, 0],
        [60, 0],
      ]),
    ];
    const timeline = createTimeline(strokes, options, new SeededRandom(1));

    expect(requireItem(timeline, 0).pauseAfter).toBe(0);
  });

  it("keeps explicit character pauses available for custom timing", () => {
    const options = createTestOptions({
      pauses: {
        character: [20, 20],
      },
    });
    const strokes = [
      makeStroke(1, "A", 0, [
        [0, 0],
        [20, 0],
      ]),
      makeStroke(2, "B", 1, [
        [40, 0],
        [60, 0],
      ]),
    ];
    const timeline = createTimeline(strokes, options, new SeededRandom(1));

    expect(requireItem(timeline, 0).pauseAfter).toBeGreaterThan(0);
  });
});

function makeStroke(
  id: number,
  char: string,
  charIndex: number,
  points: Array<[number, number]>,
): PositionedStroke {
  return {
    id,
    char,
    lineIndex: 0,
    charIndex,
    points: points.map(([x, y]): Point => ({ x, y })),
  };
}

function findLastStrokeIndex(timeline: ReturnType<typeof createTimeline>, char: string): number {
  for (let index = timeline.length - 1; index >= 0; index -= 1) {
    if (timeline[index]?.stroke.char === char) {
      return index;
    }
  }

  return -1;
}
