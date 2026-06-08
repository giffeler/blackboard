import { describe, expect, it } from "vitest";
import { createTimeline, layoutText, layoutToStrokes, SeededRandom } from "../src";
import { createTestOptions } from "./testOptions";

describe("createTimeline", () => {
  it("creates deterministic durations and pauses for a seed", () => {
    const options = createTestOptions();
    const strokes = layoutToStrokes(layoutText("AB", options));

    const first = createTimeline(strokes, options, new SeededRandom(456));
    const second = createTimeline(strokes, options, new SeededRandom(456));

    expect(first).toEqual(second);
    expect(first.every((entry) => entry.duration > 0)).toBe(true);
  });

  it("uses word pauses when a rendered space separates strokes", () => {
    const options = createTestOptions();
    const strokes = layoutToStrokes(layoutText("A B", options));
    const timeline = createTimeline(strokes, options, new SeededRandom(1));
    const lastAStrokeIndex = timeline.findLastIndex((entry) => entry.stroke.char === "A");

    expect(timeline[lastAStrokeIndex].pauseAfter).toBe(50);
  });

  it("uses line pauses between lines", () => {
    const options = createTestOptions();
    const strokes = layoutToStrokes(layoutText("A\nB", options));
    const timeline = createTimeline(strokes, options, new SeededRandom(1));
    const lastAStrokeIndex = timeline.findLastIndex((entry) => entry.stroke.char === "A");

    expect(timeline[lastAStrokeIndex].pauseAfter).toBe(90);
  });

});
