import type { FontMetrics, FontProvider, Glyph, Stroke, StrokeFontData } from "../types.js";

export class StrokeFontProvider implements FontProvider {
  private readonly metrics: FontMetrics;
  private readonly glyphs: Map<string, Omit<Glyph, "char">>;

  constructor(data: StrokeFontData) {
    this.metrics = Object.freeze({ ...data.metrics });
    this.glyphs = new Map(
      Object.entries(data.glyphs).map(([char, glyph]) => [
        char,
        {
          advanceWidth: glyph.advanceWidth,
          strokes: freezeStrokes(glyph.strokes),
        },
      ]),
    );
  }

  getGlyph(char: string): Glyph | undefined {
    const source = this.glyphs.get(char);

    if (!source) {
      return undefined;
    }

    return {
      char,
      advanceWidth: source.advanceWidth,
      strokes: source.strokes,
    };
  }

  getMetrics(): FontMetrics {
    return this.metrics;
  }
}

function freezeStrokes(strokes: Stroke[]): Stroke[] {
  const normalized = strokes.map((stroke) =>
    Object.freeze({
      points: Object.freeze(stroke.points.map((point) => Object.freeze({ ...point }))),
    }),
  );

  return Object.freeze(normalized) as Stroke[];
}
