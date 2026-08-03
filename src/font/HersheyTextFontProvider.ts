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
    const advanceWidth = Number(glyph.o) * widthScale;

    if (!Number.isFinite(advanceWidth) || advanceWidth < 0) {
      throw new RangeError(
        `HersheyText glyph "${char}" has invalid width value ${JSON.stringify(glyph.o)}; ` +
          "glyph.o must convert to a non-negative finite number.",
      );
    }

    glyphs[char] = {
      advanceWidth,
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
  const tokens = tokenizePath(pathData);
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

function tokenizePath(pathData: string): string[] {
  const tokens: string[] = [];
  let index = 0;

  while (index < pathData.length) {
    const char = pathData.charAt(index);

    if (/[,\s]/.test(char)) {
      index += 1;
      continue;
    }

    if (/[A-Za-z]/.test(char)) {
      if (char !== "M" && char !== "L") {
        throw new TypeError(
          `Unsupported HersheyText path command "${char}"; only M and L are supported.`,
        );
      }

      tokens.push(char);
      index += 1;
      continue;
    }

    const number = pathData.slice(index).match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/);

    if (!number) {
      throw new TypeError(
        `Invalid HersheyText path token near ${JSON.stringify(pathData.slice(index, index + 12))}.`,
      );
    }

    tokens.push(number[0]);
    index += number[0].length;
  }

  return tokens;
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
