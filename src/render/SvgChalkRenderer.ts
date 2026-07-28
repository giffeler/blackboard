import type {
  ChalkWriterOptions,
  Point,
  PositionedStroke,
  RenderedStroke,
} from "../types.js";
import { SeededRandom } from "../random/seededRandom.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const tightLoopGlyphs = new Set(["b", "f", "h", "k", "l", "t"]);
let rendererId = 0;

export class SvgChalkRenderer {
  private readonly svg: SVGSVGElement;
  private readonly group: SVGGElement;
  private readonly defs: SVGDefsElement;
  private readonly maskPrefix: string;
  private readonly textureFilterId: string;

  constructor(private readonly container: HTMLElement) {
    rendererId += 1;
    this.maskPrefix = `chalk-writer-mask-${rendererId}`;
    this.textureFilterId = `chalk-writer-texture-${rendererId}`;
    this.svg = document.createElementNS(SVG_NS, "svg");
    this.defs = document.createElementNS(SVG_NS, "defs");
    this.group = document.createElementNS(SVG_NS, "g");

    this.svg.setAttribute("class", "chalk-writer-svg");
    this.svg.setAttribute("aria-hidden", "true");
    this.svg.setAttribute("preserveAspectRatio", "xMinYMin meet");
    this.svg.style.display = "block";
    this.svg.style.width = "100%";
    this.svg.style.height = "100%";
    this.svg.style.overflow = "visible";

    this.svg.append(this.defs, this.group);
    this.container.append(this.svg);
  }

  render(strokes: PositionedStroke[], options: ChalkWriterOptions, random: SeededRandom): RenderedStroke[] {
    this.syncViewport();
    this.clear();
    this.ensureTextureFilter();

    return strokes.map((stroke) => {
      const visibleSubStrokes = getVisibleSubStrokes(stroke).map((subStroke) =>
        jitterPoints(roughenPoints(subStroke, options, random), options.jitter, random),
      );
      const revealPoints = connectSubStrokes(visibleSubStrokes);
      const length = measurePolyline(revealPoints);
      const pressure = random.range(1 - options.pressureVariation, 1 + options.pressureVariation);
      const maskId = `${this.maskPrefix}-${stroke.id}`;
      const group = document.createElementNS(SVG_NS, "g");
      const pathData = toMultiPathData(visibleSubStrokes);
      const revealPathData = toLinearPathData(revealPoints);
      const revealLength = length + getRevealPadding(options.strokeWidth);
      const revealPath = this.createRevealMask(
        maskId,
        revealPathData,
        revealLength,
        getRevealMaskWidth(stroke.char, options.strokeWidth),
      );
      const layers = createChalkLayers(
        pathData,
        visibleSubStrokes,
        options,
        random,
        pressure,
        this.textureFilterId,
      );

      group.setAttribute("mask", `url(#${maskId})`);
      group.append(...layers);
      this.group.append(group);

      return { stroke, element: revealPath, elements: [revealPath], length: revealLength };
    });
  }

  clear(): void {
    while (this.group.firstChild) {
      this.group.removeChild(this.group.firstChild);
    }

    for (const mask of Array.from(this.defs.querySelectorAll("[data-chalk-writer-mask='true']"))) {
      mask.remove();
    }
  }

  destroy(): void {
    this.svg.remove();
  }

  private syncViewport(): void {
    const svgBox = this.svg.getBoundingClientRect();
    const containerBox = this.container.getBoundingClientRect();
    const width = resolveViewportSize(svgBox.width, containerBox.width, 800);
    const height = resolveViewportSize(svgBox.height, containerBox.height, 400);

    this.svg.setAttribute("viewBox", `0 0 ${round(width)} ${round(height)}`);
  }

  private ensureTextureFilter(): void {
    if (this.defs.querySelector("[data-chalk-writer-filter='true']")) {
      return;
    }

    const filter = document.createElementNS(SVG_NS, "filter");
    const turbulence = document.createElementNS(SVG_NS, "feTurbulence");
    const displacement = document.createElementNS(SVG_NS, "feDisplacementMap");

    filter.setAttribute("id", this.textureFilterId);
    filter.setAttribute("data-chalk-writer-filter", "true");
    filter.setAttribute("x", "-5%");
    filter.setAttribute("y", "-5%");
    filter.setAttribute("width", "110%");
    filter.setAttribute("height", "110%");
    turbulence.setAttribute("type", "fractalNoise");
    turbulence.setAttribute("baseFrequency", "0.9");
    turbulence.setAttribute("numOctaves", "2");
    turbulence.setAttribute("result", "noise");
    displacement.setAttribute("in", "SourceGraphic");
    displacement.setAttribute("in2", "noise");
    displacement.setAttribute("scale", "0.35");

    filter.append(turbulence, displacement);
    this.defs.append(filter);
  }

  private createRevealMask(
    maskId: string,
    pathData: string,
    length: number,
    revealStrokeWidth: number,
  ): SVGPathElement {
    const mask = document.createElementNS(SVG_NS, "mask");
    const revealPath = document.createElementNS(SVG_NS, "path");

    mask.setAttribute("id", maskId);
    mask.setAttribute("data-chalk-writer-mask", "true");
    mask.setAttribute("maskUnits", "userSpaceOnUse");
    mask.setAttribute("x", "-1000");
    mask.setAttribute("y", "-1000");
    mask.setAttribute("width", "10000");
    mask.setAttribute("height", "10000");

    revealPath.setAttribute("d", pathData);
    revealPath.setAttribute("fill", "none");
    revealPath.setAttribute("stroke", "white");
    revealPath.setAttribute("stroke-width", String(revealStrokeWidth));
    revealPath.setAttribute("stroke-linecap", "round");
    revealPath.setAttribute("stroke-linejoin", "round");
    revealPath.setAttribute("stroke-dasharray", String(length));
    revealPath.setAttribute("stroke-dashoffset", String(length));
    revealPath.style.strokeDasharray = `${length}`;
    revealPath.style.strokeDashoffset = `${length}`;

    mask.append(revealPath);
    this.defs.append(mask);

    return revealPath;
  }
}

type ChalkLayer = {
  width: number;
  opacity: number;
  offset: number;
  filter: boolean;
  dashArray?: string;
  dashOffset?: number;
};

function createChalkLayers(
  pathData: string,
  subStrokes: Point[][],
  options: ChalkWriterOptions,
  random: SeededRandom,
  pressure: number,
  textureFilterId: string,
): SVGElement[] {
  const layers: SVGElement[] = [
    createPath(
      pathData,
      options,
      {
        width: Math.max(0.1, options.strokeWidth * pressure),
        opacity: random.range(options.opacityRange[0], options.opacityRange[1]),
        offset: 0,
        filter: false,
      },
      textureFilterId,
    ),
    createPath(
      pathData,
      options,
      {
        width: options.strokeWidth * 1.22,
        opacity: random.range(0.14, 0.24),
        offset: random.range(-0.28, 0.28),
        filter: true,
        dashArray: randomDashArray(random, 16, 30, 1.5, 5),
        dashOffset: random.range(0, 12),
      },
      textureFilterId,
    ),
    createPath(
      pathData,
      options,
      {
        width: options.strokeWidth * 0.62,
        opacity: random.range(0.22, 0.36),
        offset: random.range(-0.18, 0.18),
        filter: true,
        dashArray: randomDashArray(random, 8, 18, 2, 7),
        dashOffset: random.range(0, 20),
      },
      textureFilterId,
    ),
  ];

  for (const points of subStrokes) {
    layers.push(...createDust(points, options, random));
  }

  return layers;
}

function createPath(
  pathData: string,
  options: ChalkWriterOptions,
  layer: ChalkLayer,
  textureFilterId: string,
): SVGPathElement {
  const path = document.createElementNS(SVG_NS, "path");

  path.setAttribute("d", pathData);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", options.color);
  path.setAttribute("stroke-width", String(Math.max(0.1, layer.width)));
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("opacity", layer.opacity.toFixed(3));

  if (layer.filter) {
    path.setAttribute("filter", `url(#${textureFilterId})`);
  }

  if (layer.offset !== 0) {
    path.setAttribute("transform", `translate(${round(layer.offset)} ${round(-layer.offset)})`);
  }

  if (layer.dashArray) {
    path.setAttribute("stroke-dasharray", layer.dashArray);
  }

  if (layer.dashOffset !== undefined) {
    path.setAttribute("stroke-dashoffset", String(round(layer.dashOffset)));
  }

  return path;
}

function createDust(points: Point[], options: ChalkWriterOptions, random: SeededRandom): SVGCircleElement[] {
  const samples = samplePolyline(points, Math.max(5, options.strokeWidth * 1.6));
  const circles: SVGCircleElement[] = [];

  for (const point of samples) {
    if (random.next() > 0.38) {
      continue;
    }

    const circle = document.createElementNS(SVG_NS, "circle");
    const spread = options.strokeWidth * 0.85;

    circle.setAttribute("cx", String(round(point.x + random.range(-spread, spread))));
    circle.setAttribute("cy", String(round(point.y + random.range(-spread, spread))));
    circle.setAttribute("r", String(round(random.range(0.18, Math.max(0.25, options.strokeWidth * 0.22)))));
    circle.setAttribute("fill", options.color);
    circle.setAttribute("opacity", random.range(0.08, 0.24).toFixed(3));
    circles.push(circle);
  }

  return circles;
}

function randomDashArray(
  random: SeededRandom,
  minDash: number,
  maxDash: number,
  minGap: number,
  maxGap: number,
): string {
  return [
    random.range(minDash, maxDash),
    random.range(minGap, maxGap),
    random.range(minDash * 0.4, maxDash * 0.75),
    random.range(minGap, maxGap * 1.6),
  ]
    .map(round)
    .join(" ");
}

function roughenPoints(points: Point[], options: ChalkWriterOptions, random: SeededRandom): Point[] {
  if (options.jitter <= 0 || points.length < 2) {
    return points.map((point) => ({ ...point }));
  }

  const roughened: Point[] = [{ ...points[0] }];
  const spacing = Math.max(5, options.strokeWidth * 2.1);
  const wobble = Math.max(0.25, options.jitter * 0.95);

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    const segments = Math.max(1, Math.ceil(length / spacing));
    const normal = length === 0 ? { x: 0, y: 0 } : { x: -dy / length, y: dx / length };
    const tangent = length === 0 ? { x: 0, y: 0 } : { x: dx / length, y: dy / length };
    const bow = random.range(-wobble, wobble);

    for (let segment = 1; segment < segments; segment += 1) {
      const t = segment / segments;
      const envelope = Math.sin(Math.PI * t);
      const perpendicularOffset = bow * envelope + random.range(-wobble, wobble) * 0.55;
      const tangentOffset = random.range(-wobble, wobble) * 0.35;

      roughened.push({
        x: start.x + dx * t + normal.x * perpendicularOffset + tangent.x * tangentOffset,
        y: start.y + dy * t + normal.y * perpendicularOffset + tangent.y * tangentOffset,
      });
    }

    roughened.push({ ...end });
  }

  return roughened;
}

function jitterPoints(points: Point[], amount: number, random: SeededRandom): Point[] {
  if (amount <= 0) {
    return points.map((point) => ({ ...point }));
  }

  return points.map((point, index) => {
    if (index === 0) {
      return { ...point };
    }

    return {
      x: point.x + random.range(-amount, amount),
      y: point.y + random.range(-amount, amount),
    };
  });
}

function toPathData(points: Point[]): string {
  const [first, ...rest] = points;

  if (points.length < 3) {
    return `M ${round(first.x)} ${round(first.y)} ${rest.map((point) => `L ${round(point.x)} ${round(point.y)}`).join(" ")}`;
  }

  const commands = [`M ${round(first.x)} ${round(first.y)}`];

  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];
    const mid = {
      x: (current.x + next.x) / 2,
      y: (current.y + next.y) / 2,
    };
    commands.push(`Q ${round(current.x)} ${round(current.y)} ${round(mid.x)} ${round(mid.y)}`);
  }

  const last = points[points.length - 1];
  commands.push(`L ${round(last.x)} ${round(last.y)}`);

  return commands.join(" ");
}

function toMultiPathData(subStrokes: Point[][]): string {
  return subStrokes.map(toPathData).join(" ");
}

function toLinearPathData(points: Point[]): string {
  const [first, ...rest] = points;
  return `M ${round(first.x)} ${round(first.y)} ${rest.map((point) => `L ${round(point.x)} ${round(point.y)}`).join(" ")}`;
}

function getVisibleSubStrokes(stroke: PositionedStroke): Point[][] {
  return stroke.subStrokes ?? [stroke.points];
}

function connectSubStrokes(subStrokes: Point[][]): Point[] {
  return subStrokes.flatMap((stroke) => stroke);
}

function getRevealPadding(strokeWidth: number): number {
  return Math.max(2, strokeWidth * 2);
}

function getRevealMaskWidth(char: string, strokeWidth: number): number {
  const multiplier = tightLoopGlyphs.has(char) ? 1.6 : 2;
  return Math.max(2, strokeWidth * multiplier);
}

export function measurePolyline(points: Point[]): number {
  let length = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1];
    const current = points[index];
    length += Math.hypot(current.x - previous.x, current.y - previous.y);
  }
  return length;
}

function samplePolyline(points: Point[], spacing: number): Point[] {
  const samples: Point[] = [];
  let carried = 0;

  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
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
  }

  return samples;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveViewportSize(primary: number, fallback: number, defaultSize: number): number {
  if (Number.isFinite(primary) && primary > 0) {
    return primary;
  }

  if (Number.isFinite(fallback) && fallback > 0) {
    return fallback;
  }

  return defaultSize;
}
