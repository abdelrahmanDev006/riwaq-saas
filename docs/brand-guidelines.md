# Riwaq Brand Guidelines

This document is the source of truth for applying the Riwaq identity in the product, public website, application metadata, and supporting materials. Riwaq is a modern Arabic EdTech SaaS brand: clarity, trust, capability, and scale come first, while Arabic character is expressed deliberately through language, RTL typography, and the wordmark.

## Wordmark

The primary and only logo is the complete Arabic wordmark `رِواق`. The approved concept-C lettering uses compact modern Arabic forms, open counters, and a visible kasra under ر. There is no independent pictorial symbol, and no letter, diacritic, or portion of the wordmark may be detached for use as a mark.

- Use the complete wordmark at every size, including favicons, Apple touch icons, and PWA icons.
- Keep clear space on every side equal to at least the wordmark cap height.
- Never render the wordmark below 72px wide in digital interfaces, except for the dedicated 48px square application icon where the centered wordmark is explicitly packaged for constrained browser and OS surfaces. If an ordinary interface placement cannot accommodate 72px, redesign the placement rather than abbreviating or cropping the mark.
- Preserve the supplied aspect ratio, paths, diacritics, and internal spacing. Do not redraw, typeset, crop, rotate, skew, stretch, compress, or otherwise distort it.
- Do not add a gradient fill, shadow, outline, surrounding ornament, heritage motif, or container that changes the logo artwork.
- Do not combine the wordmark with generic education symbols such as graduation caps, open books, light bulbs, or decorative architecture.

### Approved variants

| Asset | Color | Approved use |
|---|---:|---|
| `riwaq-wordmark.svg` | Riwaq Royal Blue `#2563EB` | Light canvas or white surfaces |
| `riwaq-wordmark-inverse.svg` | White `#FFFFFF` | Riwaq Royal Blue or sufficiently dark surfaces |
| `riwaq-wordmark-mono.svg` | Ink `#0F172A` | Single-color output and neutral light surfaces when Royal Blue is unavailable |

Choose the variant that preserves strong contrast. Do not recolor the generated files or substitute navy for Royal Blue. Application icons always contain the complete Riwaq Royal Blue `#2563EB` wordmark on an opaque white `#FFFFFF` background. Normal favicon, Apple, PWA, and logo PNG/JPEG outputs fit the wordmark to 72% of the canvas width, centered with 14% horizontal padding per side. Maskable outputs use 65% width, with all letters and diacritics inside the centered safe circle of radius 40% of the canvas width. This approved application-icon treatment supersedes the earlier white-on-blue rule.

## Color system

Use semantic tokens from `apps/frontend/src/app/globals.css` rather than introducing page-specific brand color literals. The approved core palette is:

| Role | Value | Use |
|---|---:|---|
| Riwaq Royal Blue | `#2563EB` | Primary actions, active navigation, links, and application icons |
| Royal Blue Strong | `#1D4ED8` | Hover and pressed states, and high-emphasis surfaces |
| Ink | `#0F172A` | Primary text and dark-theme foundations |
| Slate | `#475569` | Secondary text |
| Canvas | `#F8FAFC` | Page background |
| Surface | `#FFFFFF` | Main working surfaces |
| Border | `#E2E8F0` | Dividers and control boundaries |
| Success | `#15803D` | Positive status and upward trends |
| Warning | `#B45309` | Warning states |
| Danger | `#DC2626` | Destructive states and errors |

Royal Blue is functional: reserve it for active state, interaction, key information, and limited branded surfaces. Ink is valid for text and selected dark surfaces, but not for favicon or PWA-icon backgrounds. Gold and beige are not part of the product UI palette. Status must never be communicated by color alone, and text and interactive components must meet WCAG AA contrast.

## Typography and RTL

Cairo is the product typeface for interface text, headings, labels, forms, and body copy. The custom concept-C lettering belongs only to the outlined wordmark asset; never use it as an interface heading or body font.

- Keep prose and form text at 16px. Smaller labels are reserved for compact dashboard metadata.
- Use a restrained type scale with clear differences between page titles, section headings, labels, and body copy.
- Preserve correct Arabic shaping, native RTL alignment and behavior, balanced line lengths, and tabular numerals when metrics must be compared.
- Navigation, directional icons, tables, pagination, and drawers must behave correctly in RTL rather than merely mirroring the page.

## Product UI rules

### No card wall

A card is permitted only when an item is independently actionable, selectable, draggable, or visually grouped for a meaningful reason. Do not place every page section, metric, or row in its own card.

- Present KPIs in the shared `MetricStrip` or an inline metric row with typography, whitespace, and dividers.
- Let tables and operational lists carry dense dashboard information.
- Use course cards and plan cards only because each course or plan is an independently selectable object.
- Build hierarchy with open canvas, spacing, section rules, dividers, and typographic contrast before adding a container, background fill, or shadow.

### Interaction and composition

- Give each page one dominant primary action; render secondary actions with quieter treatments.
- Keep motion to restrained 150–250ms opacity and color transitions, avoid layout-shifting hover effects, and respect `prefers-reduced-motion`.
- Use visible focus states, logical keyboard order, semantic headings, labeled controls, and accessible names for icon-only controls.
- Design data-bearing surfaces for loading, empty, partial, success, and error states. Preserve entered form values after failure and require explicit confirmation for destructive actions.
- Design mobile-first. Metric strips wrap without turning into decorative cards, and comparison tables scroll horizontally when preserving columns matters.

### Prohibited treatments

Do not use heritage patterns, ornamental page backgrounds, historical or decorative Arabic architecture, beige/gold product theming, glassmorphism, neumorphism, bento grids, mixed icon styles, or emoji replacements for the existing icon family. Decorative gradients, oversized shadows, floating transforms, and ornamental statistic-card grids are not approved product-brand treatments. Functional focus rings and the small restrained shadow set defined by semantic tokens remain valid where needed for interaction or elevation.

For the logo specifically, gradients, shadows, outlines, distortion, cropping, separated symbols, surrounding ornament, and heritage decoration are prohibited without exception.

## Asset generation and maintenance

Generated brand files are outputs, not hand-edited source files. The deterministic source is `apps/frontend/scripts/generate-brand-assets.mjs`, from the approved `apps/frontend/branding/riwaq-c-master.svg` outlines (reference: `riwaq-c-approved.png`). Supporting Open Graph copy is shaped with the packaged Cairo font. Generated SVGs contain outlined paths and do not embed the tooling font at runtime.

From the repository root, regenerate the complete family with:

```bash
npm run generate:brand -w frontend
```

The command writes the three public SVG wordmarks; 48, 96, 180, 192, and 512px application-icon PNGs; the public favicon, logo PNG/JPEG, and maskable icons; and the 1200×630 Open Graph image. It must retain the complete `رِواق` wordmark, the approved variant fills, the opaque white `#FFFFFF` application-icon background and Royal Blue `#2563EB` foreground, and the approved Arabic proposition.

Public asset paths are the sole metadata icon source. The generator removes competing App Router `favicon.ico`, `icon.png`, and `apple-icon.png` files.

After any intentional generator or source change, regenerate all outputs together, review the diff for determinism, verify file types and dimensions, and run the UI tests and production frontend build. Never patch an individual generated asset to create a one-off variant; update the generator and regenerate the family.


### Social profile exports

Use the generated 2048×2048 white or royal-blue social avatar. Both retain the complete approved C wordmark and kasra at 65% width, inside the circular crop safe zone. Keep profile exports separate from the white-background application icon family. Asset cache version: `20261023-concept-c-neutral`.

In-app SVG wordmarks always have transparent backgrounds; use the inverse white variant on dark brand surfaces. Link previews use a soft neutral `#F4F5F7` canvas, a 440px wide centered logo and a restrained 660px Cairo proposition. Profile pictures and app icons retain their purpose-specific opaque canvases.
