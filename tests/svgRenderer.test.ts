// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { SeededRandom } from "../src";
import { SvgChalkRenderer } from "../src/render/SvgChalkRenderer";
import { createTestOptions } from "./testOptions";

describe("SvgChalkRenderer", () => {
  it("creates one SVG path per positioned stroke", () => {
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

    const path = container.querySelector("path");

    expect(rendered).toHaveLength(1);
    expect(container.querySelector("svg")).not.toBeNull();
    expect(container.querySelector("filter#chalk-writer-texture")).not.toBeNull();
    expect(path?.getAttribute("d")).toBe("M 0 10 L 5 0 L 10 10");
    expect(path?.getAttribute("stroke")).toBe("#eeeeee");
    expect(path?.getAttribute("stroke-width")).toBe("3");
    expect(path?.style.strokeDashoffset).toBe(String(rendered[0].length));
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

    renderer.destroy();
    expect(container.querySelector("svg")).toBeNull();
  });
});
