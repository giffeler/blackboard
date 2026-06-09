# Chalk Writer

A small TypeScript browser library prototype that writes text stroke by stroke like chalk on a blackboard.

## Status

This is an MVP implementation. It uses an SVG renderer and a bundled HersheyText Script 1-stroke dataset as the default font. The font provider is replaceable, and the older compact demo font remains exported for experiments.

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
```

## Replaceable Font Provider

The default font is `defaultHersheyTextFontProvider`, built from a real HersheyText Script 1-stroke dataset. For custom Hershey-style JSON stroke data, use the adapter provider:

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

## Rendering Notes

- The default spacing is tuned for the bundled HersheyText Script font: `letterSpacing: 0` and `wordSpacing: 7`.
- Glyphs with multiple original substrokes are animated as one writing segment.
- The SVG renderer keeps visible substrokes separate, but uses one connected linear reveal mask per writing segment for smoother animation.
- The SVG renderer sets a responsive `viewBox` when text is written, so the completed writing scales proportionally with the board after browser resize.
- `fontSize`, `strokeWidth`, and `jitter` define the initial design scale; later SVG resizing scales those values visually instead of recalculating layout.
- Set `resizeMode: "relayout"` to re-render completed text after container resize. This recalculates `fontSize`, `strokeWidth`, `jitter`, and spacing from the original write size.
- `resizeMode: "scale"` remains the default because it preserves the completed animation state without recalculating layout.

## MVP Limitations

- The default bundled font is a real HersheyText Script 1-stroke dataset, but not a complete Unicode font.
- The exported compact demo font is kept only as a small fallback/example.
- Font providers only return glyphs present in their source data; no umlauts or uppercase fallback glyphs are synthesized.
- Some HersheyText Script numerals contain multiple original substrokes. They are animated as one writing segment, but their original multi-stroke shape is preserved.
- The renderer is SVG-only.
- Text layout supports explicit line breaks, but not automatic word wrapping or complex text shaping.
- The custom Hershey adapter accepts decoded stroke-point JSON and per-character JHF glyph strings.
- Chalk texture is intentionally lightweight and uses jitter, opacity variation, pressure variation, and a small SVG displacement filter.

## License

MIT. The bundled HersheyText-derived stroke font data is noted as public-domain source data in the relevant source file.
