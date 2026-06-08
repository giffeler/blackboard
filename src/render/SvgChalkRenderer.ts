import type { ChalkWriterOptions, Point, PositionedStroke, RenderedStroke } from "../types";
import { SeededRandom } from "../random/seededRandom";

const SVG_NS = "http://www.w3.org/2000/svg";

export class SvgChalkRenderer {
  private readonly svg: SVGSVGElement;
  private readonly group: SVGGElement;
  private readonly defs: SVGDefsElement;

  constructor(private readonly container: HTMLElement) {
    this.svg = document.createElementNS(SVG_NS, "svg");
    this.defs = document.createElementNS(SVG_NS, "defs");
    this.group = document.createElementNS(SVG_NS, "g");

    this.svg.setAttribute("class", "chalk-writer-svg");
    this.svg.setAttribute("aria-hidden", "true");
    this.svg.style.display = "block";
    this.svg.style.width = "100%";
    this.svg.style.height = "100%";
    this.svg.style.overflow = "visible";

    this.svg.append(this.defs, this.group);
    this.container.append(this.svg);
  }

  render(strokes: PositionedStroke[], options: ChalkWriterOptions, random: SeededRandom): RenderedStroke[] {
    this.clear();
    this.ensureTextureFilter();

    return strokes.map((stroke) => {
      const path = document.createElementNS(SVG_NS, "path");
      const jittered = jitterPoints(stroke.points, options.jitter, random);
      const length = measurePolyline(jittered);
      const opacity = random.range(options.opacityRange[0], options.opacityRange[1]);
      const pressure = random.range(1 - options.pressureVariation, 1 + options.pressureVariation);

      path.setAttribute("d", toPathData(jittered));
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", options.color);
      path.setAttribute("stroke-width", String(Math.max(0.1, options.strokeWidth * pressure)));
      path.setAttribute("stroke-linecap", "round");
      path.setAttribute("stroke-linejoin", "round");
      path.setAttribute("opacity", opacity.toFixed(3));
      path.setAttribute("filter", "url(#chalk-writer-texture)");
      path.style.strokeDasharray = `${length}`;
      path.style.strokeDashoffset = `${length}`;

      this.group.append(path);
      return { stroke, element: path, length };
    });
  }

  clear(): void {
    while (this.group.firstChild) {
      this.group.removeChild(this.group.firstChild);
    }
  }

  destroy(): void {
    this.svg.remove();
  }

  private ensureTextureFilter(): void {
    if (this.defs.querySelector("#chalk-writer-texture")) {
      return;
    }

    const filter = document.createElementNS(SVG_NS, "filter");
    const turbulence = document.createElementNS(SVG_NS, "feTurbulence");
    const displacement = document.createElementNS(SVG_NS, "feDisplacementMap");

    filter.setAttribute("id", "chalk-writer-texture");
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
  return `M ${round(first.x)} ${round(first.y)} ${rest.map((point) => `L ${round(point.x)} ${round(point.y)}`).join(" ")}`;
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

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
