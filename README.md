# Chalk Writer

Chalk Writer is a small browser-side TypeScript library that animates text as if it is being written by hand with chalk on a blackboard.

It renders stroke-font glyphs into SVG, reveals them stroke by stroke, and adds lightweight chalk texture through seeded jitter, opacity variation, pressure variation, dash gaps, and dust particles.

## Demo

<p align="center">
  <a href="./blackboard.mp4">
    <img src="./blackboard-preview.jpg" width="400" alt="Chalk Writer demo video preview">
  </a>
</p>

## Features

- Framework-independent browser API
- SVG renderer with sequential stroke reveal animation
- Bundled HersheyText Script single-line stroke font
- Replaceable font provider for custom stroke data
- Multiline text with configurable font size, line height, spacing, speed, pauses, color, stroke width, jitter, and seed
- Deterministic output when a seed is provided
- Responsive rendering through proportional scaling or explicit relayout
- Plain Vite demo and Vitest coverage

## Status

This is an early public version. The core writer, SVG renderer, bundled stroke font, demo, and tests are in place. The package is not published to npm yet, so install from the repository while the API is still settling.

## Installation

Clone the repository and install dependencies:

```sh
git clone https://github.com/giffeler/blackboard.git
cd blackboard
npm install
```

Build the library:

```sh
npm run build
```

When consumed as a package, the public entry point is:

```ts
import { ChalkWriter } from "chalk-writer";
```

## Quick Start

```ts
import { ChalkWriter } from "chalk-writer";

const board = document.querySelector("#board") as HTMLElement;

const writer = new ChalkWriter(board, {
  fontSize: 48,
  lineHeight: 1.3,
  letterSpacing: 0,
  wordSpacing: 7,
  strokeWidth: 4,
  color: "#f2f2e8",
  speed: 80,
  jitter: 0.9,
  resizeMode: "scale",
  seed: 1234,
});

await writer.write("Hello world\nwritten in chalk.");
writer.clear();
writer.destroy();
```

The target element should have a stable width and height. Chalk Writer inserts an SVG into that element and sizes it to fill the container.
The generated SVG is decorative (`aria-hidden`). If the written text conveys information, give the
container an accessible name and update it alongside `write()`, for example with `role="img"` and
`aria-label`.

## API

```ts
const writer = new ChalkWriter(container, options);

const result = await writer.write("Text to animate");
await writer.write("Override options for this run", { speed: 120 });

writer.setOptions({ color: "#fff7d6" });
writer.cancel();
writer.clear();
writer.destroy();
```

- `write(text, options?)`: clears the board, lays out the text, renders it, and resolves with
  `"completed"` when the animation finishes or `"cancelled"` after cancellation. It remains safe
  to call without inspecting the result.
- `setOptions(options)`: updates default options for future writes.
- `cancel()`: stops the current animation without removing rendered SVG content.
- `clear()`: cancels animation and removes the current rendered text.
- `destroy()`: disconnects observers and permanently removes the generated SVG. Further calls to
  `write()` or `setOptions()` throw an error.

For low-level composition, use `layoutText()` followed by `glyphsToStrokes()`. `PositionedStroke`
contains glyph-derived coordinates and ordering metadata; synthetic connector metadata is not part
of the type. `RenderedStroke` exposes its single reveal-mask path as `element`. The former
`layoutToStrokes` alias and redundant `elements` array are not exported.

## Options

| Option                 | Default                          | Description                                                                                                                                              |
| ---------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `fontProvider`         | `defaultHersheyTextFontProvider` | Source for stroke glyphs and font metrics. The bundled default is loaded lazily on its first write.                                                      |
| `fontSize`             | `48`                             | Glyph size in SVG/CSS units.                                                                                                                             |
| `lineHeight`           | `1.3`                            | Line height multiplier.                                                                                                                                  |
| `letterSpacing`        | `0`                              | Extra spacing between non-space glyphs.                                                                                                                  |
| `wordSpacing`          | `7`                              | Extra spacing after whitespace glyphs.                                                                                                                   |
| `strokeWidth`          | `4`                              | Base chalk stroke width.                                                                                                                                 |
| `color`                | `"#f2f2e8"`                      | Chalk color.                                                                                                                                             |
| `opacityRange`         | `[0.45, 0.78]`                   | Random opacity range for primary strokes.                                                                                                                |
| `speed`                | `80`                             | Stroke drawing speed in units per second.                                                                                                                |
| `jitter`               | `0.9`                            | Coordinate variation for rough chalk edges.                                                                                                              |
| `pressureVariation`    | `0.28`                           | Random stroke-width variation.                                                                                                                           |
| `pauses.stroke`        | `[0, 12]`                        | Pause range after strokes in the same glyph.                                                                                                             |
| `pauses.character`     | `[0, 0]`                         | Pause range between adjacent characters.                                                                                                                 |
| `pauses.word`          | `[100, 220]`                     | Pause range after word breaks.                                                                                                                           |
| `pauses.line`          | `[240, 500]`                     | Pause range after line breaks.                                                                                                                           |
| `resizeMode`           | `"scale"`                        | `"scale"` preserves the completed SVG; `"relayout"` recalculates layout after resize.                                                                    |
| `resizeDebounceMs`     | `120`                            | Debounce used by relayout mode.                                                                                                                          |
| `respectReducedMotion` | `true`                           | Immediately reveals completed strokes when `prefers-reduced-motion: reduce` matches.                                                                     |
| `seed`                 | `undefined`                      | Optional finite seed for deterministic jitter and timing variation. Fractional seeds are truncated, values are normalized modulo 2^32, and `0` is valid. |

Numeric options and ranges are validated before rendering. Sizes and speed must be positive,
opacity must stay between `0` and `1`, pause values must be non-negative, and each range must be
ordered from minimum to maximum.

## Custom Fonts

The default font is `defaultHersheyTextFontProvider`, built from a HersheyText Script single-line dataset. You can provide decoded stroke points with `HersheyFontProvider`:

```ts
import { ChalkWriter, HersheyFontProvider } from "chalk-writer";

const fontProvider = new HersheyFontProvider({
  metrics: {
    unitsPerEm: 10,
    ascender: 8,
    descender: 2,
  },
  glyphs: {
    A: {
      width: 8,
      strokes: [
        [
          [1, 9],
          [4, 1],
          [7, 9],
        ],
        [
          [2.2, 5.7],
          [5.8, 5.7],
        ],
      ],
    },
  },
});

const writer = new ChalkWriter(board, { fontProvider });
```

Classic JHF glyph strings are also supported when you map them to characters yourself:

```ts
const fontProvider = new HersheyFontProvider({
  glyphs: {
    A: "    1  5MWOMOV RUMUV",
  },
});
```

`parseHersheyTextPath` and `HersheyTextFontProvider` accept only straight-line `M` and `L` path
commands. Curves, arcs, and close-path commands (`C`, `Q`, `A`, `Z`) are rejected instead of being
silently approximated.

## Development

Development requires Node.js `^20.19.0` or `>=22.12.0` because the demo uses Vite 8.

```sh
npm ci
npm run check
npm run demo
```

`npm run check` builds the library, runs the test suite, builds the production demo, verifies the
ESM entry point, and checks the npm package contents. `npm run demo` starts a Vite dev server for
the plain HTML demo.

Vitest runs with V8 coverage and enforces minimums of 90% statements, 80% branches, 95% functions,
and 90% lines. Coverage reports are written below `node_modules/.cache`.

`test:package` always rebuilds `dist/` before inspecting the tarball. For the most reliable local
artifacts, build outside iCloud Drive, Dropbox, and other synchronizing folders that can create
conflict copies while compilers replace files.

## Limitations

- The bundled font covers the included HersheyText Script glyphs, not full Unicode. Custom providers
  can supply additional single-code-point glyphs.
- Missing glyphs are skipped with fallback spacing; no synthetic umlaut or uppercase fallback is generated.
- Rendering is SVG-only.
- Layout supports explicit line breaks, but not automatic word wrapping, ligatures, RTL scripts, or complex text shaping.
- Chalk texture is intentionally lightweight and DOM-based.

## License

MIT. The bundled HersheyText-derived stroke font data is noted as public-domain source data in the relevant source file.
