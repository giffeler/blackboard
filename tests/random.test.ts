import { describe, expect, it } from "vitest";
import { SeededRandom } from "../src";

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
});
