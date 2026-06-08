import { describe, expect, it } from "vitest";
import { glyphsToStrokes, layoutText } from "../src";
import { createTestOptions } from "./testOptions";

describe("glyphsToStrokes", () => {
  it("scales and offsets glyph points from layout coordinates", () => {
    const options = createTestOptions({ fontSize: 20 });
    const layout = layoutText("L", options);
    const strokes = glyphsToStrokes(layout);

    expect(strokes).toHaveLength(1);
    expect(strokes[0]).toMatchObject({
      id: 0,
      char: "L",
      lineIndex: 0,
      charIndex: 0,
      strokeIndex: 0,
    });
    expect(strokes[0].points).toEqual([
      { x: 2.8, y: 2 },
      { x: 2.8, y: 18 },
      { x: 13.6, y: 18 },
    ]);
  });

  it("groups multiple glyph substrokes into one writing segment", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("H", options));

    expect(strokes).toHaveLength(1);
    expect(strokes[0].subStrokes?.length).toBeGreaterThan(1);
    expect(strokes[0].points.length).toBeGreaterThan(strokes[0].subStrokes?.[0].length ?? 0);
  });

  it("keeps multi-stroke digits as one original glyph writing segment", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("0", options));

    expect(strokes).toHaveLength(1);
    expect(strokes[0].char).toBe("0");
    expect(strokes[0].subStrokes?.length).toBeGreaterThan(1);
  });

  it("omits empty strokes while preserving ordered writing segment ids", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText(" !", options));

    expect(strokes.every((stroke) => stroke.char !== " ")).toBe(true);
    expect(strokes.map((stroke) => stroke.id)).toEqual([0]);
  });

  it("does not add synthetic connector strokes in the default conversion", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText("HELLO", options));

    expect(strokes.every((stroke) => stroke.kind === "glyph")).toBe(true);
  });
});
