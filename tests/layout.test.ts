import { describe, expect, it } from "vitest";
import { layoutText, layoutToStrokes } from "../src";
import { createTestOptions } from "./testOptions";

describe("layoutText", () => {
  it("positions glyphs and handles explicit line breaks", () => {
    const options = createTestOptions();
    const layout = layoutText("AB\nC", options);

    expect(layout).toHaveLength(3);
    expect(layout[0]).toMatchObject({ char: "A", x: 0, y: 0, lineIndex: 0, charIndex: 0 });
    expect(layout[1].x).toBeGreaterThan(layout[0].x);
    expect(layout[1].isLineEnd).toBe(true);
    expect(layout[2]).toMatchObject({
      char: "C",
      x: 0,
      y: options.fontSize * options.lineHeight,
      lineIndex: 1,
      charIndex: 0,
      isLineEnd: true,
    });
  });

  it("converts positioned glyphs into ordered strokes", () => {
    const options = createTestOptions();
    const strokes = layoutToStrokes(layoutText("HI", options));

    expect(strokes.length).toBeGreaterThan(2);
    expect(strokes[0].id).toBe(0);
    expect(strokes[1].id).toBe(1);
    expect(strokes[0].char).toBe("H");
    expect(strokes.at(-1)?.char).toBe("I");
    expect(strokes.every((stroke) => stroke.points.length >= 2)).toBe(true);
  });

  it("keeps spaces in layout while omitting empty space strokes", () => {
    const options = createTestOptions();
    const layout = layoutText("A B", options);
    const strokes = layoutToStrokes(layout);

    expect(layout.map((item) => item.char)).toEqual(["A", " ", "B"]);
    expect(strokes.some((stroke) => stroke.char === " ")).toBe(false);
    expect(strokes.at(-1)?.charIndex).toBe(2);
  });
});
