import { describe, expect, it } from "vitest";
import { addConnectorStrokes, createTimeline, layoutText, layoutToStrokes, SeededRandom } from "../src";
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

  it("keeps connector transitions short", () => {
    const options = createTestOptions();
    const strokes = addConnectorStrokes([
      {
        id: 0,
        char: "H",
        lineIndex: 0,
        charIndex: 0,
        strokeIndex: 0,
        kind: "glyph" as const,
        points: [{ x: 0, y: 10 }, { x: 10, y: 12 }],
      },
      {
        id: 1,
        char: "I",
        lineIndex: 0,
        charIndex: 1,
        strokeIndex: 0,
        kind: "glyph" as const,
        points: [{ x: 18, y: 13 }, { x: 21, y: 22 }],
      },
    ]);
    const timeline = createTimeline(strokes, options, new SeededRandom(1));
    const connectorIndex = timeline.findIndex((entry) => entry.stroke.kind === "connector");

    expect(connectorIndex).toBeGreaterThan(0);
    expect(timeline[connectorIndex - 1].pauseAfter).toBeGreaterThanOrEqual(4);
    expect(timeline[connectorIndex - 1].pauseAfter).toBeLessThanOrEqual(18);
    expect(timeline[connectorIndex].duration).toBeGreaterThan(0);
  });
});
