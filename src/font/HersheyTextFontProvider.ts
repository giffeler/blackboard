import type { Point, Stroke, StrokeFontData } from "../types";
import { StrokeFontProvider } from "./StrokeFontProvider";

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

  addGermanGlyphs(glyphs);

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

function addGermanGlyphs(glyphs: StrokeFontData["glyphs"]): void {
  addUmlaut(glyphs, "Ä", "A", 5.2, -1.7, 11.8, -1.7);
  addUmlaut(glyphs, "Ö", "O", 6.2, -1.7, 13.2, -1.7);
  addUmlaut(glyphs, "Ü", "U", 5.6, -1.7, 12.4, -1.7);

  const sharpS = createSharpS(glyphs);
  if (sharpS) {
    glyphs["ẞ"] = sharpS;
    glyphs["ß"] = {
      advanceWidth: sharpS.advanceWidth,
      strokes: cloneStrokes(sharpS.strokes),
    };
  }
}

function createSharpS(glyphs: StrokeFontData["glyphs"]): StrokeFontData["glyphs"][string] | undefined {
  const sGlyph = glyphs.S;
  if (!sGlyph) {
    return undefined;
  }

  const offset = sGlyph.advanceWidth * 0.55;

  return {
    advanceWidth: sGlyph.advanceWidth + offset,
    strokes: [
      ...cloneStrokes(sGlyph.strokes),
      ...offsetStrokes(sGlyph.strokes, offset),
    ],
  };
}

function addUmlaut(
  glyphs: StrokeFontData["glyphs"],
  char: string,
  baseChar: string,
  leftX: number,
  leftY: number,
  rightX: number,
  rightY: number,
): void {
  const base = glyphs[baseChar];
  if (!base) {
    return;
  }

  glyphs[char] = {
    advanceWidth: base.advanceWidth,
    strokes: [
      ...cloneStrokes(base.strokes),
      dotStroke(leftX, leftY),
      dotStroke(rightX, rightY),
    ],
  };
}

function dotStroke(x: number, y: number): Stroke {
  return {
    points: [
      { x, y },
      { x: x + 0.25, y: y + 0.25 },
    ],
  };
}

function cloneStrokes(strokes: Stroke[]): Stroke[] {
  return strokes.map((stroke) => ({
    points: stroke.points.map((point) => ({ ...point })),
  }));
}

function offsetStrokes(strokes: Stroke[], xOffset: number): Stroke[] {
  return strokes.map((stroke) => ({
    points: stroke.points.map((point) => ({
      x: point.x + xOffset,
      y: point.y,
    })),
  }));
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
