import type { FontMetrics, Glyph, StrokeFontData } from "../types";

export interface FontProvider {
  getGlyph(char: string): Glyph | undefined;
  getMetrics(): FontMetrics;
}

export class StrokeFontProvider implements FontProvider {
  private readonly data: StrokeFontData;

  constructor(data: StrokeFontData) {
    this.data = data;
  }

  getGlyph(char: string): Glyph | undefined {
    const direct = this.data.glyphs[char];
    const upper = this.data.glyphs[char.toUpperCase()];
    const source = direct ?? upper;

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
