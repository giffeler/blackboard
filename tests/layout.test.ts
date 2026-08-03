import { describe, expect, it } from "vitest";
import { glyphsToStrokes, layoutText, StrokeFontProvider } from "../src/index.js";
import { requireItem } from "./testAssertions.js";
import { createTestOptions } from "./testOptions.js";

describe("layoutText", () => {
  it("positions glyphs and handles explicit line breaks", () => {
    const options = createTestOptions();
    const layout = layoutText("AB\nC", options);
    const first = requireItem(layout, 0);
    const second = requireItem(layout, 1);

    expect(layout).toHaveLength(3);
    expect(first).toMatchObject({ char: "A", x: 0, y: 0, lineIndex: 0, charIndex: 0 });
    expect(second.x).toBeGreaterThan(first.x);
    expect(second.isLineEnd).toBe(true);
    expect(requireItem(layout, 2)).toMatchObject({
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
    const strokes = glyphsToStrokes(layoutText("HI", options));
    const first = requireItem(strokes, 0);
    const second = requireItem(strokes, 1);

    expect(strokes.length).toBe(2);
    expect(first.id).toBe(0);
    expect(second.id).toBe(1);
    expect(first.char).toBe("H");
    expect(strokes[strokes.length - 1]?.char).toBe("I");
    expect(strokes.every((stroke) => stroke.points.length >= 2)).toBe(true);
  });

  it("keeps spaces in layout while omitting empty space strokes", () => {
    const options = createTestOptions();
    const layout = layoutText("A B", options);
    const strokes = glyphsToStrokes(layout);

    expect(layout.map((item) => item.char)).toEqual(["A", " ", "B"]);
    expect(strokes.some((stroke) => stroke.char === " ")).toBe(false);
    expect(strokes[strokes.length - 1]?.charIndex).toBe(2);
  });

  it("treats a supplementary Unicode code point as one custom glyph", () => {
    const fontProvider = new StrokeFontProvider({
      metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
      glyphs: {
        "😀": {
          advanceWidth: 10,
          strokes: [
            {
              points: [
                { x: 0, y: 0 },
                { x: 10, y: 10 },
              ],
            },
          ],
        },
      },
    });
    const layout = layoutText("😀😀", createTestOptions({ fontProvider }));

    expect(layout).toHaveLength(2);
    expect(layout.map((glyph) => glyph.char)).toEqual(["😀", "😀"]);
    expect(layout.map((glyph) => glyph.charIndex)).toEqual([0, 1]);
  });

  it("rejects invalid custom font metrics and glyph widths", () => {
    const invalidMetrics = new StrokeFontProvider({
      metrics: { unitsPerEm: 0, ascender: 8, descender: 2 },
      glyphs: {},
    });
    const invalidWidth = new StrokeFontProvider({
      metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
      glyphs: {
        A: {
          advanceWidth: Number.NaN,
          strokes: [
            {
              points: [
                { x: 0, y: 0 },
                { x: 1, y: 1 },
              ],
            },
          ],
        },
      },
    });

    expect(() => layoutText("A", createTestOptions({ fontProvider: invalidMetrics }))).toThrow(
      /unitsPerEm/,
    );
    expect(() => layoutText("A", createTestOptions({ fontProvider: invalidWidth }))).toThrow(
      /advance width/,
    );
  });
});
