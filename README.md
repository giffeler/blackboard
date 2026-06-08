# Chalk Writer

A small TypeScript browser library prototype that writes text stroke by stroke like chalk on a blackboard.

## Status

This is an MVP implementation. It uses an SVG renderer and a small bundled Hershey-style demo font. The font provider is replaceable, so a full Hershey dataset can be added later without changing the public API.

## Install

```sh
npm install
```

## Usage

```ts
import { ChalkWriter } from "chalk-writer";

const element = document.querySelector("#board") as HTMLElement;

const writer = new ChalkWriter(element, {
  fontSize: 48,
  lineHeight: 1.3,
  strokeWidth: 3,
  color: "#f2f2e8",
  speed: 80,
  jitter: 0.6,
  seed: 1234,
});

await writer.write("Hello world\nwritten in chalk.");
writer.clear();
```

## Replaceable Font Provider

The default font is only a compact demo font. For Hershey-style JSON stroke data, use the adapter provider:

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

const writer = new ChalkWriter(element, { fontProvider });
```

The adapter accepts decoded stroke points and classic JHF glyph strings.

Classic JHF glyph strings are also accepted when you map them to characters yourself:

```ts
const fontProvider = new HersheyFontProvider({
  glyphs: {
    A: "    1  5MWOMOV RUMUV",
  },
});
```

## Scripts

```sh
npm run build
npm test
npm run demo
```

`npm run demo` starts a Vite dev server for the plain HTML demo.

## MVP Limitations

- The bundled font is a compact demo stroke font, not a full Hershey dataset.
- Lowercase letters currently reuse uppercase glyph shapes.
- The renderer is SVG-only.
- Text layout supports explicit line breaks, but not automatic word wrapping or complex text shaping.
- The Hershey adapter accepts decoded stroke-point JSON and per-character JHF glyph strings, but it does not yet include a complete font dataset.
- Chalk texture is intentionally lightweight and uses jitter, opacity variation, pressure variation, and a small SVG displacement filter.
