import type { Point } from "../types.js";

export type PolylineBounds = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export function measurePolyline(points: Point[]): number {
  let length = 0;
  let previous = points[0];

  if (!previous) {
    return length;
  }

  for (const current of points.slice(1)) {
    length += Math.hypot(current.x - previous.x, current.y - previous.y);
    previous = current;
  }

  return length;
}

export function samplePolyline(points: Point[], spacing: number): Point[] {
  const samples: Point[] = [];
  let carried = 0;
  let start = points[0];

  if (!start) {
    return samples;
  }

  for (const end of points.slice(1)) {
    const segmentLength = Math.hypot(end.x - start.x, end.y - start.y);
    let distance = spacing - carried;

    while (distance < segmentLength) {
      const ratio = distance / segmentLength;
      samples.push({
        x: start.x + (end.x - start.x) * ratio,
        y: start.y + (end.y - start.y) * ratio,
      });
      distance += spacing;
    }

    carried = segmentLength - (distance - spacing);
    start = end;
  }

  return samples;
}

export function getPolylineBounds(points: Point[]): PolylineBounds | undefined {
  const first = points[0];

  if (!first) {
    return undefined;
  }

  const bounds: PolylineBounds = {
    minX: first.x,
    minY: first.y,
    maxX: first.x,
    maxY: first.y,
  };

  for (const point of points.slice(1)) {
    bounds.minX = Math.min(bounds.minX, point.x);
    bounds.minY = Math.min(bounds.minY, point.y);
    bounds.maxX = Math.max(bounds.maxX, point.x);
    bounds.maxY = Math.max(bounds.maxY, point.y);
  }

  return bounds;
}
