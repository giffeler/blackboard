import type { FontMetrics, FontProvider, Glyph, StrokeFontData } from "../types.js";

export class StrokeFontProvider implements FontProvider {
  private readonly data: StrokeFontData;

  constructor(data: StrokeFontData) {
    this.data = data;
  }

  getGlyph(char: string): Glyph | undefined {
    const source = this.data.glyphs[char];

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
    return this.data.metrics;
  }
}
