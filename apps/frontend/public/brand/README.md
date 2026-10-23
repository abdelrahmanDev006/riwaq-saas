# Riwaq Generated Brand Assets

These files are the approved outlined `رِواق` wordmark family. They are generated outputs and must not be edited, recolored, cropped, or distorted by hand.

## Variant map

| File | Fill | Use |
|---|---:|---|
| `riwaq-wordmark.svg` | Riwaq Royal Blue `#2563EB` | Light or white surfaces |
| `riwaq-wordmark-inverse.svg` | White `#FFFFFF` | Riwaq Royal Blue or sufficiently dark surfaces |
| `riwaq-wordmark-mono.svg` | Ink `#0F172A` | Single-color output |

Use the complete wordmark at no less than 72px digital width, preserve its aspect ratio, and leave clear space on every side equal to at least the wordmark cap height. Every application icon—including favicon, Apple touch, and PWA sizes—contains the complete Riwaq Royal Blue `#2563EB` wordmark on an opaque white `#FFFFFF` background. Normal icons fit the mark to 72% of the canvas width; maskable icons use 65%, with every letter and diacritic inside the centered safe circle of radius 40% of the canvas width. There is no independent icon or symbol.

## Generation

The deterministic generator is `apps/frontend/scripts/generate-brand-assets.mjs`. Its wordmark source is the approved concept-C outline `apps/frontend/branding/riwaq-c-master.svg`, faithfully traced from `riwaq-c-approved.png` with its kasra; supporting Open Graph copy uses the packaged Cairo font. Generated SVGs contain outlined paths, not an embedded runtime font.

Run from the repository root:

```bash
npm run generate:brand -w frontend
```

This regenerates all wordmark SVGs, the 48/96/180/192/512px PNG application icons, the public favicon, logo PNG/JPEG, maskable icons, and the 1200×630 Open Graph image as one family. Public paths are the only application-icon source; the generator removes competing App Router favicon/icon/apple-icon files. Do not hand-edit generated output. To change an approved asset, update the generator, regenerate the complete family, inspect the diff for determinism, verify file types and dimensions, then run the UI tests and production frontend build.

The complete usage rules, semantic palette, typography guidance, no-card-wall policy, and prohibited treatments are documented in `docs/brand-guidelines.md`.


The current family is concept C approved on 23 October 2026: a compact modern Arabic wordmark with the kasra under ر. The social-avatar PNGs (`riwaq-profile-white-2048.png` and `riwaq-profile-blue-2048.png`) fit the complete mark to 65% width for circular crops. These social backgrounds do not change the white background used by application icons. A transparent 2000×1200 wordmark PNG is also exported. Source SVGs use paths; they do not embed raster images or fonts.

Default share artwork uses a white canvas, blue logo and dark supporting copy. Prefer the white social avatar; blue is an optional alternate.

Link previews use a soft neutral gray canvas with a larger centered logo. In-app SVGs and the transparent PNG export have no background.
