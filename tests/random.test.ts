import { describe, expect, it } from "vitest";
import { SeededRandom } from "../src/index.js";

describe("SeededRandom", () => {
  it("produces repeatable sequences for the same seed", () => {
    const first = new SeededRandom(1234);
    const second = new SeededRandom(1234);

    expect([first.next(), first.next(), first.next()]).toEqual([
      second.next(),
      second.next(),
      second.next(),
    ]);
  });

  it("keeps ranged values inside bounds", () => {
    const random = new SeededRandom(99);

    for (let index = 0; index < 20; index += 1) {
      const value = random.range(5, 7);
      expect(value).toBeGreaterThanOrEqual(5);
      expect(value).toBeLessThan(7);
    }
  });

  it("normalizes finite seeds predictably while preserving zero", () => {
    expect(new SeededRandom(1.9).next()).toBe(new SeededRandom(1).next());
    expect(new SeededRandom(-1.9).next()).toBe(new SeededRandom(0xffff_ffff).next());
    expect(new SeededRandom(0).next()).not.toBe(new SeededRandom(1).next());
  });

  it("rejects non-finite seeds", () => {
    expect(() => new SeededRandom(Number.NaN)).toThrow(/seed.*finite/);
    expect(() => new SeededRandom(Number.POSITIVE_INFINITY)).toThrow(/seed.*finite/);
  });

  it("reaches both inclusive integer bounds without leaving them", () => {
    const random = new SeededRandom(42);
    const values = Array.from({ length: 200 }, () => random.int(3, 4));

    expect(new Set(values)).toEqual(new Set([3, 4]));
    expect(values.every((value) => value >= 3 && value <= 4)).toBe(true);
  });
});
