import type { PositionedStroke } from "../types";

const maxConnectorDistance = 18;
const minConnectorDistance = 3;

export function addConnectorStrokes(strokes: PositionedStroke[]): PositionedStroke[] {
  const result: PositionedStroke[] = [];

  for (let index = 0; index < strokes.length; index += 1) {
    const stroke = strokes[index];
    result.push(stroke);

    const next = strokes[index + 1];
    if (!next || !shouldConnect(stroke, next)) {
      continue;
    }

    const connector = createConnectorStroke(stroke, next);
    if (connector) {
      result.push(connector);
    }
  }

  return result.map((stroke, id) => ({
    ...stroke,
    id,
  }));
}

function shouldConnect(previous: PositionedStroke, next: PositionedStroke): boolean {
  if (previous.kind !== "glyph" || next.kind !== "glyph") {
    return false;
  }

  if (previous.lineIndex !== next.lineIndex) {
    return false;
  }

  if (next.charIndex - previous.charIndex !== 1) {
    return false;
  }

  if (!isLetter(previous.char) || !isLetter(next.char)) {
    return false;
  }

  return previous.charIndex !== next.charIndex;
}

function createConnectorStroke(
  previous: PositionedStroke,
  next: PositionedStroke,
): PositionedStroke | undefined {
  const start = previous.points[previous.points.length - 1];
  const end = next.points[0];
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.hypot(end.x - start.x, end.y - start.y);

  if (distance < minConnectorDistance || distance > maxConnectorDistance) {
    return undefined;
  }

  if (dx <= 0 || dx > maxConnectorDistance || Math.abs(dy) > 7) {
    return undefined;
  }

  const sag = Math.min(3.5, Math.max(0.8, distance * 0.12));
  const first = {
    x: start.x + (end.x - start.x) * 0.36,
    y: start.y + (end.y - start.y) * 0.36 + sag,
  };
  const second = {
    x: start.x + (end.x - start.x) * 0.72,
    y: start.y + (end.y - start.y) * 0.72 + sag * 0.65,
  };

  return {
    id: -1,
    char: `${previous.char}${next.char}`,
    lineIndex: previous.lineIndex,
    charIndex: previous.charIndex,
    strokeIndex: previous.strokeIndex + 0.5,
    kind: "connector",
    points: [start, first, second, end],
  };
}

function isLetter(char: string): boolean {
  return char.toLocaleUpperCase("de-DE") !== char.toLocaleLowerCase("de-DE");
}
