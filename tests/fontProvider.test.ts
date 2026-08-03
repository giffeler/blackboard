import { describe, expect, it } from "vitest";
import {
  defaultHersheyTextFontProvider,
  createHersheyTextFontData,
  demoFontProvider,
  HersheyFontProvider,
  normalizeHersheyFontData,
  parseJhfGlyph,
  parseHersheyTextPath,
  StrokeFontProvider,
} from "../src/index.js";
import { requireItem, requireRecordValue, requireValue } from "./testAssertions.js";

describe("font providers", () => {
  it("normalizes Hershey-style tuple stroke data", () => {
    const data = normalizeHersheyFontData({
      metrics: { unitsPerEm: 20 },
      glyphs: {
        A: {
          width: 12,
          strokes: [
            [
              [0, 10],
              [6, 0],
              [12, 10],
            ],
          ],
        },
      },
    });

    expect(data.metrics.unitsPerEm).toBe(20);
    expect(data.metrics.ascender).toBe(8);
    const glyph = requireRecordValue(data.glyphs, "A");
    expect(glyph.advanceWidth).toBe(12);
    expect(requireItem(glyph.strokes, 0).points).toEqual([
      { x: 0, y: 10 },
      { x: 6, y: 0 },
      { x: 12, y: 10 },
    ]);
  });

  it("adapts normalized Hershey data through the provider interface", () => {
    const provider = new HersheyFontProvider({
      glyphs: {
        x: [
          [
            { x: 0, y: 0 },
            { x: 10, y: 10 },
          ],
        ],
      },
    });

    const glyph = provider.getGlyph("x");

    expect(glyph?.char).toBe("x");
    expect(glyph?.advanceWidth).toBe(10);
    expect(glyph?.strokes).toHaveLength(1);
  });

  it("infers advance width from the full horizontal glyph bounds", () => {
    const provider = new HersheyFontProvider({
      glyphs: {
        x: [
          [
            { x: -5, y: 0 },
            { x: 7, y: 10 },
          ],
        ],
      },
    });

    expect(provider.getGlyph("x")?.advanceWidth).toBe(12);
  });

  it("uses explicit Hershey side bearings when no width is provided", () => {
    const provider = new HersheyFontProvider({
      glyphs: {
        x: {
          left: -3,
          right: 8,
          strokes: [
            [
              { x: 0, y: 0 },
              { x: 5, y: 10 },
            ],
          ],
        },
      },
    });

    expect(provider.getGlyph("x")?.advanceWidth).toBe(11);
  });

  it("parses classic JHF glyph strings into pen-up separated strokes", () => {
    const parsed = parseJhfGlyph("    1  5MWOMOV RUMUV");

    expect(parsed.advanceWidth).toBe(10);
    expect(parsed.strokes).toEqual([
      {
        points: [
          { x: 2, y: -5 },
          { x: 2, y: 4 },
        ],
      },
      {
        points: [
          { x: 8, y: -5 },
          { x: 8, y: 4 },
        ],
      },
    ]);
  });

  it("does not synthesize uppercase fallback glyphs", () => {
    const provider = new StrokeFontProvider({
      metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
      glyphs: {
        A: {
          advanceWidth: 8,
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

    expect(provider.getGlyph("A")).toBeDefined();
    expect(provider.getGlyph("a")).toBeUndefined();
  });

  it("does not compose German glyphs in the demo font", () => {
    for (const char of ["Ä", "Ö", "Ü", "ä", "ö", "ü", "ẞ", "ß"]) {
      const glyph = demoFontProvider.getGlyph(char);

      expect(glyph, char).toBeUndefined();
    }
  });

  it("uses a full HersheyText stroke font as the default provider", () => {
    for (const char of ["A", "D", "H", "I", "N", "O", "T", "?", "1"]) {
      const glyph = defaultHersheyTextFontProvider.getGlyph(char);

      expect(glyph, char).toBeDefined();
      expect(glyph?.advanceWidth, char).toBeGreaterThan(0);
      expect(glyph?.strokes.length, char).toBeGreaterThan(0);
    }
  });

  it("keeps the default provider limited to the original HersheyText character set", () => {
    for (const char of ["Ä", "Ö", "Ü", "ẞ", "ß"]) {
      expect(defaultHersheyTextFontProvider.getGlyph(char), char).toBeUndefined();
    }
  });

  it("rejects invalid HersheyText widths at the font source", () => {
    expect(() =>
      createHersheyTextFontData({
        name: "invalid",
        chars: [{ o: "not-a-width", d: "M0,0 L1,1" }],
      }),
    ).toThrow(/glyph "!".*"not-a-width"/);
    expect(() =>
      createHersheyTextFontData({ name: "invalid", chars: [{ o: -1, d: "M0,0 L1,1" }] }),
    ).toThrow(/glyph "!".*-1/);
  });

  it("parses supported HersheyText path segments and drops single-point strokes", () => {
    expect(parseHersheyTextPath("M0,0 M1,1 L2,2 3,3 M4,4 L5,5")).toEqual([
      {
        points: [
          { x: 1, y: 1 },
          { x: 2, y: 2 },
          { x: 3, y: 3 },
        ],
      },
      {
        points: [
          { x: 4, y: 4 },
          { x: 5, y: 5 },
        ],
      },
    ]);
  });

  it("rejects unsupported HersheyText path commands", () => {
    for (const command of ["C", "Q", "A", "Z"]) {
      expect(() => parseHersheyTextPath(`M0,0 ${command}1,1`), command).toThrow(
        new RegExp(`command "${command}".*only M and L`),
      );
    }
  });

  it("does not expose inherited properties or mutable font data", () => {
    const provider = new StrokeFontProvider({
      metrics: { unitsPerEm: 10, ascender: 8, descender: 2 },
      glyphs: {
        A: {
          advanceWidth: 8,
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
    const glyph = requireValue(provider.getGlyph("A"), 'glyph "A"');

    expect(provider.getGlyph("toString")).toBeUndefined();
    expect(() => {
      glyph.strokes.push({ points: [] });
    }).toThrow(TypeError);
    expect(() => {
      requireItem(requireItem(glyph.strokes, 0).points, 0).x = 99;
    }).toThrow(TypeError);
    const freshGlyph = requireValue(provider.getGlyph("A"), 'glyph "A"');
    expect(requireItem(requireItem(freshGlyph.strokes, 0).points, 0)).toEqual({ x: 0, y: 0 });
  });
});
