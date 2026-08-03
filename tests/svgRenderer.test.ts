// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { SeededRandom } from "../src";
import { SvgChalkRenderer } from "../src/render/SvgChalkRenderer.js";
import { createTestOptions } from "./testOptions";

describe("SvgChalkRenderer", () => {
  it("sets a responsive viewBox from the rendered SVG size", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions();
    const svg = container.querySelector("svg");

    mockBox(svg, 1000, 500);
    mockBox(container, 900, 450);

    renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 10 },
          ],
        },
      ],
      options,
      new SeededRandom(1),
    );

    expect(svg?.getAttribute("viewBox")).toBe("0 0 1000 500");
    expect(svg?.getAttribute("preserveAspectRatio")).toBe("xMinYMin meet");
  });

  it("uses a stable fallback viewBox when no layout size is available", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions();
    const svg = container.querySelector("svg");

    renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 10 },
          ],
        },
      ],
      options,
      new SeededRandom(1),
    );

    expect(svg?.getAttribute("viewBox")).toBe("0 0 800 400");
  });

  it("creates masked chalk texture layers per positioned stroke", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions({
      color: "#eeeeee",
      jitter: 0,
      pressureVariation: 0,
      opacityRange: [0.8, 0.8],
    });

    const rendered = renderer.render(
      [
        {
          id: 0,
          char: "A",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 10 },
            { x: 5, y: 0 },
            { x: 10, y: 10 },
          ],
        },
      ],
      options,
      new SeededRandom(1),
    );

    const revealPath = container.querySelector("mask path");
    const visiblePaths = container.querySelectorAll("g[mask] path");

    expect(rendered).toHaveLength(1);
    expect(rendered[0].elements).toHaveLength(1);
    expect(visiblePaths.length).toBeGreaterThanOrEqual(3);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector("mask[data-chalk-writer-mask='true']")).not.toBeNull();
    expect(container.querySelector("filter[data-chalk-writer-filter='true']")).not.toBeNull();
    expect(revealPath?.getAttribute("d")).toBe("M 0 10 L 5 0 L 10 10");
    expect(revealPath?.getAttribute("stroke")).toBe("white");
    expect(revealPath?.getAttribute("stroke-dashoffset")).toBe(String(rendered[0].length));
    expect(visiblePaths[0]?.getAttribute("stroke")).toBe("#eeeeee");
    expect(rendered[0].element.style.strokeDashoffset).toBe(String(rendered[0].length));
  });

  it("uses instance-specific texture filter ids", () => {
    const firstContainer = document.createElement("div");
    const secondContainer = document.createElement("div");
    const options = createTestOptions({ jitter: 0 });
    const stroke = {
      id: 0,
      char: "I",
      lineIndex: 0,
      charIndex: 0,
      strokeIndex: 0,
      kind: "glyph" as const,
      points: [
        { x: 0, y: 0 },
        { x: 0, y: 10 },
      ],
    };

    new SvgChalkRenderer(firstContainer).render([stroke], options, new SeededRandom(1));
    new SvgChalkRenderer(secondContainer).render([stroke], options, new SeededRandom(1));

    const firstFilter = firstContainer.querySelector("filter");
    const secondFilter = secondContainer.querySelector("filter");
    const firstFilteredPath = firstContainer.querySelector("path[filter]");
    const secondFilteredPath = secondContainer.querySelector("path[filter]");

    expect(firstFilter?.id).toBeTruthy();
    expect(secondFilter?.id).toBeTruthy();
    expect(firstFilter?.id).not.toBe(secondFilter?.id);
    expect(firstFilteredPath?.getAttribute("filter")).toBe(`url(#${firstFilter?.id})`);
    expect(secondFilteredPath?.getAttribute("filter")).toBe(`url(#${secondFilter?.id})`);
  });

  it("keeps reveal masks close to the visible path length", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions({
      jitter: 0,
      strokeWidth: 2,
      pressureVariation: 0,
    });

    const rendered = renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 0 },
            { x: 10, y: 0 },
          ],
        },
      ],
      options,
      new SeededRandom(1),
    );

    expect(rendered[0].length).toBe(14);
    expect(rendered[0].drawLength).toBe(10);
    expect(container.querySelector("mask path")?.getAttribute("stroke-dasharray")).toBe("14");
  });

  it("sizes reveal masks around strokes beyond the old fixed window", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions({ jitter: 0, strokeWidth: 4 });

    renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 11_990, y: 20 },
            { x: 12_010, y: 20 },
          ],
        },
      ],
      options,
      new SeededRandom(1),
    );

    const mask = container.querySelector("mask");
    const x = Number(mask?.getAttribute("x"));
    const width = Number(mask?.getAttribute("width"));

    expect(x).toBeLessThan(11_990);
    expect(x + width).toBeGreaterThan(12_010);
  });

  it("uses narrow reveal masks for tight loop glyphs", () => {
    const tightLoopGlyphs = ["b", "f", "h", "k", "l", "t"];

    for (const char of tightLoopGlyphs) {
      expect(renderRevealStrokeWidth(char, 4), char).toBe("6.4");
    }
  });

  it("uses a moderately wider reveal mask for other glyphs", () => {
    for (const char of ["a", "e", "o"]) {
      expect(renderRevealStrokeWidth(char, 4), char).toBe("8");
    }
  });

  it("roughens straight two-point strokes when jitter is enabled", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions({
      jitter: 0.9,
      strokeWidth: 4,
    });

    renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 20, y: 0 },
            { x: 20, y: 48 },
          ],
        },
      ],
      options,
      new SeededRandom(1234),
    );

    const visiblePath = container.querySelector("g[mask] path");
    const pathData = visiblePath?.getAttribute("d") ?? "";

    expect(pathData).toContain("Q");
    expect(pathData).not.toBe("M 20 0 L 20 48");
  });

  it("renders grouped substrokes visibly separate while using one connected reveal mask", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions({
      jitter: 0,
      pressureVariation: 0,
    });

    renderer.render(
      [
        {
          id: 0,
          char: "H",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 10 },
            { x: 8, y: 0 },
            { x: 8, y: 10 },
          ],
          subStrokes: [
            [
              { x: 0, y: 0 },
              { x: 0, y: 10 },
            ],
            [
              { x: 8, y: 0 },
              { x: 8, y: 10 },
            ],
          ],
        },
      ],
      options,
      new SeededRandom(2),
    );

    const revealPathData = container.querySelector("mask path")?.getAttribute("d");
    const visiblePathData = container.querySelector("g[mask] path")?.getAttribute("d");

    expect(revealPathData).toBe("M 0 0 L 0 10 L 8 0 L 8 10");
    expect(visiblePathData).toBe("M 0 0 L 0 10 M 8 0 L 8 10");
  });

  it("clears and destroys rendered SVG content", () => {
    const container = document.createElement("div");
    const renderer = new SvgChalkRenderer(container);
    const options = createTestOptions();

    renderer.render(
      [
        {
          id: 0,
          char: "I",
          lineIndex: 0,
          charIndex: 0,
          strokeIndex: 0,
          kind: "glyph",
          points: [
            { x: 0, y: 0 },
            { x: 0, y: 10 },
          ],
        },
      ],
      options,
      new SeededRandom(2),
    );

    renderer.clear();
    expect(container.querySelector("path")).toBeNull();
    expect(container.querySelector("mask[data-chalk-writer-mask='true']")).toBeNull();

    renderer.destroy();
    expect(container.querySelector("svg")).toBeNull();
  });
});

function mockBox(element: Element | null, width: number, height: number): void {
  if (!element) {
    throw new Error("Cannot mock missing element.");
  }

  element.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      width,
      height,
      top: 0,
      right: width,
      bottom: height,
      left: 0,
      toJSON: () => ({}),
    }) as DOMRect;
}

function renderRevealStrokeWidth(char: string, strokeWidth: number): string | null {
  const container = document.createElement("div");
  const renderer = new SvgChalkRenderer(container);
  const options = createTestOptions({
    jitter: 0,
    strokeWidth,
    pressureVariation: 0,
  });

  renderer.render(
    [
      {
        id: 0,
        char,
        lineIndex: 0,
        charIndex: 0,
        strokeIndex: 0,
        kind: "glyph",
        points: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
        ],
      },
    ],
    options,
    new SeededRandom(1),
  );

  return container.querySelector("mask path")?.getAttribute("stroke-width") ?? null;
}
