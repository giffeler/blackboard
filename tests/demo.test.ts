// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import { readConstrainedNumber } from "../demo/formValues.js";

describe("demo form values", () => {
  it("falls back for empty input and clamps values to min, max, and step", () => {
    const input = document.createElement("input");
    input.id = "width";
    input.type = "number";
    input.min = "1";
    input.max = "10";
    input.step = "0.5";
    input.defaultValue = "4";

    input.value = "";
    expect(readConstrainedNumber(input)).toBe(4);

    input.value = "20";
    expect(readConstrainedNumber(input)).toBe(10);

    input.value = "2.3";
    expect(readConstrainedNumber(input)).toBe(2.5);
    expect(input.value).toBe("2.5");
  });
});
