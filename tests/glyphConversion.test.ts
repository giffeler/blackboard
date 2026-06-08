import { describe, expect, it } from "vitest";
import { addConnectorStrokes, glyphsToStrokes, layoutText } from "../src";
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

  it("omits empty strokes while preserving ordered ids", () => {
    const options = createTestOptions();
    const strokes = glyphsToStrokes(layoutText(" !", options));

    expect(strokes.every((stroke) => stroke.char !== " ")).toBe(true);
    expect(strokes.map((stroke) => stroke.id)).toEqual([0, 1]);
  });

  it("adds connector strokes between adjacent letters only", () => {
    const connected = addConnectorStrokes([
      testStroke("H", 0, 0, [{ x: 0, y: 10 }, { x: 10, y: 12 }]),
      testStroke("I", 1, 1, [{ x: 19, y: 13 }, { x: 22, y: 22 }]),
    ]);
    const spaced = addConnectorStrokes([
      testStroke("H", 0, 0, [{ x: 0, y: 10 }, { x: 10, y: 12 }]),
      testStroke("I", 2, 1, [{ x: 19, y: 13 }, { x: 22, y: 22 }]),
    ]);
    const multiline = addConnectorStrokes([
      testStroke("H", 0, 0, [{ x: 0, y: 10 }, { x: 10, y: 12 }]),
      { ...testStroke("I", 1, 1, [{ x: 19, y: 13 }, { x: 22, y: 22 }]), lineIndex: 1 },
    ]);
    const far = addConnectorStrokes([
      testStroke("H", 0, 0, [{ x: 0, y: 10 }, { x: 10, y: 12 }]),
      testStroke("I", 1, 1, [{ x: 48, y: 30 }, { x: 50, y: 36 }]),
    ]);

    expect(connected.some((stroke) => stroke.kind === "connector")).toBe(true);
    expect(spaced.some((stroke) => stroke.kind === "connector")).toBe(false);
    expect(multiline.some((stroke) => stroke.kind === "connector")).toBe(false);
    expect(far.some((stroke) => stroke.kind === "connector")).toBe(false);
    expect(connected.map((stroke) => stroke.id)).toEqual(connected.map((_, index) => index));
  });
});

function testStroke(
  char: string,
  charIndex: number,
  strokeIndex: number,
  points: Array<{ x: number; y: number }>,
) {
  return {
    id: strokeIndex,
    char,
    lineIndex: 0,
    charIndex,
    strokeIndex,
    kind: "glyph" as const,
    points,
  };
}
