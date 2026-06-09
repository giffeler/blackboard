import { demoFontProvider, type ChalkWriterOptions } from "../src";

export function createTestOptions(overrides: Partial<ChalkWriterOptions> = {}): ChalkWriterOptions {
  return {
    fontProvider: demoFontProvider,
    fontSize: 50,
    lineHeight: 1.2,
    letterSpacing: 1,
    wordSpacing: 8,
    strokeWidth: 3,
    color: "#fff",
    opacityRange: [0.7, 0.9],
    speed: 100,
    jitter: 0.5,
    pressureVariation: 0.1,
    resizeMode: "scale",
    resizeDebounceMs: 120,
    pauses: {
      stroke: [10, 10],
      character: [20, 20],
      word: [50, 50],
      line: [90, 90],
    },
    seed: 123,
    ...overrides,
    pauses: {
      stroke: overrides.pauses?.stroke ?? [10, 10],
      character: overrides.pauses?.character ?? [20, 20],
      word: overrides.pauses?.word ?? [50, 50],
      line: overrides.pauses?.line ?? [90, 90],
    },
  };
}
