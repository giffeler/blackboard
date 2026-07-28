import type { Point, Stroke, StrokeFontData } from "../types.js";
import { StrokeFontProvider } from "./StrokeFontProvider.js";

export type HersheyTextGlyphRecord = {
  d?: string;
  o: number | string;
};

export type HersheyTextFontRecord = {
  name: string;
  chars: HersheyTextGlyphRecord[];
};

const printableAsciiOffset = 33;
const widthScale = 1.75;

export class HersheyTextFontProvider extends StrokeFontProvider {
  constructor(font: HersheyTextFontRecord) {
    super(createHersheyTextFontData(font));
  }
}

export function createHersheyTextFontData(font: HersheyTextFontRecord): StrokeFontData {
  const glyphs: StrokeFontData["glyphs"] = {
    " ": {
      advanceWidth: 8,
      strokes: [],
    },
  };

  font.chars.forEach((glyph, index) => {
    const char = String.fromCharCode(printableAsciiOffset + index);
    glyphs[char] = {
      advanceWidth: Number(glyph.o) * widthScale,
      strokes: glyph.d ? parseHersheyTextPath(glyph.d) : [],
    };
  });

  return {
    metrics: {
      unitsPerEm: 30,
      ascender: 22,
      descender: 8,
    },
    glyphs,
  };
}

export function parseHersheyTextPath(pathData: string): Stroke[] {
  const tokens = pathData.match(/[ML]|-?\d+(?:\.\d+)?/g) ?? [];
  const strokes: Stroke[] = [];
  let index = 0;
  let current: Point[] = [];

  while (index < tokens.length) {
    const token = tokens[index];

    if (token === "M") {
      pushStroke(strokes, current);
      current = [];
      index += 1;

      const point = readPoint(tokens, index);
      if (point) {
        current.push(point);
        index += 2;
      }
      continue;
    }

    if (token === "L") {
      index += 1;
      while (index < tokens.length && tokens[index] !== "M" && tokens[index] !== "L") {
        const point = readPoint(tokens, index);
        if (!point) {
          break;
        }
        current.push(point);
        index += 2;
      }
      continue;
    }

    const point = readPoint(tokens, index);
    if (point) {
      current.push(point);
      index += 2;
      continue;
    }

    index += 1;
  }

  pushStroke(strokes, current);
  return strokes;
}

function readPoint(tokens: string[], index: number): Point | undefined {
  const x = Number(tokens[index]);
  const y = Number(tokens[index + 1]);

  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    return undefined;
  }

  return { x, y };
}

function pushStroke(strokes: Stroke[], points: Point[]): void {
  if (points.length >= 2) {
    strokes.push({ points });
  }
}
