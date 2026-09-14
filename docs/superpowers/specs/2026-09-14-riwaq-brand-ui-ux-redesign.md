# Riwaq Brand and UI/UX Redesign

## Objective

Redesign Riwaq as a highly professional Arabic EdTech SaaS while preserving every existing product capability, route, role, permission, and API contract. The result must feel modern, clear, and purposeful without becoming visually sterile or relying on walls of cards.

## Approved Direction

### Brand character

- Modern SaaS first; Arabic identity second and deliberate.
- The Arabic character appears through the wordmark, Arabic language, and excellent RTL typography—not through heritage patterns, ornamental backgrounds, or historical visual motifs.
- The brand should communicate clarity, trust, capability, and scale.
- Avoid generic “education” symbols such as graduation caps, open books, light bulbs, and decorative architecture in the logo.

### Logo

- The primary logo is a custom Arabic wordmark spelling `رِواق`.
- The lettering direction is architectural Thuluth: strong verticals, controlled curves, and high legibility.
- There is no independent pictorial symbol.
- The full wordmark is used at every size, including favicon and PWA icons, as explicitly selected by the user.
- Small application icons use the white wordmark on Riwaq Royal Blue, not navy.
- Deliver light, dark, and single-color SVG variants plus regenerated favicon, Apple touch icon, PWA icons, and Open Graph artwork.
- The logo must not use a shadow, gradient fill, distortion, or surrounding ornament.

### Color system

Core palette:

| Role | Value | Use |
|---|---:|---|
| Riwaq Royal Blue | `#2563EB` | Primary actions, active navigation, links, application icons |
| Royal Blue Strong | `#1D4ED8` | Hover/pressed states and high-emphasis surfaces |
| Ink | `#0F172A` | Primary text and dark theme foundations |
| Slate | `#475569` | Secondary text |
| Canvas | `#F8FAFC` | Page background |
| Surface | `#FFFFFF` | Main working surfaces |
| Border | `#E2E8F0` | Dividers and control boundaries |
| Success | `#15803D` | Positive status and upward trends |
| Warning | `#B45309` | Warning states |
| Danger | `#DC2626` | Destructive states and errors |

The navy/ink color is allowed for text and selected dark surfaces, but it must not be used as the background of the favicon or PWA icon. Gold and beige are not part of the approved product UI direction.

### Typography

- Use a readable Arabic sans-serif for product UI and body copy.
- Use the architectural-Thuluth wordmark only as a brand asset, not as the interface heading font.
- Maintain a restrained, documented type scale with clear differences between page titles, section headings, labels, and body copy.
- Keep body text at 16px where users read prose or forms; use smaller labels only for compact dashboard metadata.
- Preserve strong Arabic shaping, RTL alignment, tabular numerals where metrics need comparison, and balanced line lengths.

## Product UI Principles

1. **No card wall.** A card is used only when an item is independently actionable, selectable, draggable, or visually grouped for a meaningful reason.
2. **Metrics are part of the page.** KPIs use a shared metric strip or inline metric row with typography, whitespace, and dividers instead of individual statistic cards.
3. **One clear primary action.** Each page has one dominant CTA; secondary actions use quieter treatments.
4. **Hierarchy through spacing.** Use open canvas, section rules, and typographic contrast before adding containers, shadows, or background fills.
5. **Royal blue is functional.** Reserve it for active state, interaction, key information, and limited branded surfaces.
6. **Motion is restrained.** Use 150–250ms opacity and color transitions; avoid layout-shifting hover effects. Respect `prefers-reduced-motion`.
7. **RTL is native.** Navigation, directional icons, tables, pagination, and drawers must behave correctly in RTL rather than merely mirroring the page.

## System Architecture

### Design tokens

`apps/frontend/src/app/globals.css` remains the source of semantic CSS tokens. Tokens cover:

- brand and semantic colors for light and dark themes;
- typography families, sizes, weights, and line heights;
- 4/8px spacing rhythm;
- border radii for controls and meaningful containers;
- borders, focus rings, and the small set of approved shadows;
- motion duration and easing.

Components consume semantic names such as `background`, `surface`, `foreground`, `muted`, `border-ui`, and `primary` rather than page-specific color literals.

### Shared primitives

Refresh the existing shared component layer instead of adding a competing UI library. The primitives include:

- `Button`, `Input`, `Textarea`, `Select`, `Modal`, and `ConfirmDialog`;
- `PageHeader`, `SectionHeader`, `Alert`, `Badge`, `ProgressBar`, `Spinner`, and `EmptyState`;
- `Card`, retained for genuine grouped/interactive content rather than used as the default page section;
- a new `MetricStrip`/`MetricItem` pattern for dashboard KPIs;
- a shared table/list shell with responsive overflow and mobile fallback;
- a branded `RiwaqLogo` component backed by the new SVG assets.

All primitives expose visible keyboard focus, appropriate native semantics, disabled state, loading state where applicable, and predictable dark-mode mappings.

### Page shells

The redesign uses shared shells so visual rules do not drift:

- public marketing shell for the SaaS landing page and pricing;
- authentication shell for login, registration, and password recovery;
- tenant/student shell for academy home, catalogue, course, lesson, account, requests, and support;
- tenant-admin dashboard shell for teachers and instructors;
- super-admin shell for platform operations.

The existing routes and authorization guards remain unchanged.

## Surface-Specific Design

### Public SaaS website

- Lead with the value proposition for educators creating and operating their own academy.
- Use a confident royal-blue branded area, real product UI previews, proof points, concise feature sections, transparent pricing, and one primary registration CTA.
- Reduce decorative badges and repetitive feature cards. Use editorial sections, comparison rows, and product screenshots instead.
- Preserve SEO metadata and structured data while revising visible copy for clarity and consistency.

### Authentication

- Use one calm, focused form column with explicit labels, validation, password-manager compatibility, and clear recovery paths.
- Keep security and 2FA explanations close to the relevant controls.
- Do not block paste into authentication fields.

### Teacher and instructor dashboard

- Use a stable sidebar and compact top utility area.
- Place the greeting/context and essential metrics in one branded dashboard band or open metric strip.
- Charts sit directly on the working surface and use lines/dividers rather than decorative card chrome.
- Tables and operational lists become the dominant pattern for courses, students, instructors, coupons, subscriptions, and support.
- Locked features communicate plan requirements without making unavailable items look active.

### Student experience

- Prioritize course discovery, enrollment state, learning progress, and the next lesson.
- Course cards remain acceptable because each course is a selectable content object; they use restrained borders and no unnecessary hover movement.
- Lesson pages prioritize the secure player and curriculum navigation with minimal surrounding UI.

### Super-admin experience

- Use the same tokens and information patterns with denser operational tables where needed.
- Finance, subscriptions, tenant management, reports, support, and settings share filters, pagination, status, and bulk-action patterns.
- Platform-wide metrics use the same cardless metric strip as the tenant dashboard.

## Data and Behavior

- No backend schema, endpoint, request payload, response payload, role, permission, plan limit, or business rule changes are part of this redesign.
- Existing data fetching remains in place unless a presentational extraction is required to share a component.
- Loading, empty, partial, success, and error states are designed for every data-bearing page.
- Failed forms preserve entered values, show inline field errors, and focus an accessible error summary when multiple errors exist.
- Destructive actions continue to require explicit confirmation.

## Responsive Behavior

- Design mobile-first and verify at 375px, 768px, 1024px, and 1440px.
- The dashboard sidebar becomes an accessible modal drawer on smaller screens.
- Metric strips wrap to two columns and then one column without converting to decorative cards.
- Tables use horizontal scrolling when comparison across columns matters; task-oriented mobile views may use structured rows.
- No content may be hidden beneath sticky navigation.

## Accessibility

- Meet WCAG AA contrast for text and interactive components.
- Maintain visible focus and logical keyboard order.
- Use semantic headings in order and labeled form controls.
- Decorative icons are hidden from assistive technology; icon-only controls have accessible names.
- Status is never communicated by color alone.
- Respect reduced motion and preserve full usability at 200% zoom.

## Implementation and Migration

1. Establish logo assets, semantic tokens, typography, and shared primitives.
2. Update the dashboard and admin shells, then migrate operational pages to the metric-strip and table/list patterns.
3. Update authentication flows.
4. Update public SaaS marketing and pricing.
5. Update tenant/student surfaces.
6. Regenerate metadata artwork and application icons.
7. Run responsive, accessibility, lint, and production-build verification.

Existing uncommitted user changes overlap many dashboard and admin files. Implementation must preserve those changes, work from the current working tree, and avoid destructive git operations or broad file replacement.

## Verification

- `npm run lint`
- `npm run build:frontend`
- Exercise light and dark themes.
- Inspect core screens at 375px, 768px, 1024px, and 1440px.
- Verify keyboard navigation, visible focus, drawer/modal focus management, and reduced motion.
- Verify all roles and routes retain their existing data, controls, and authorization behavior.
- Run relevant backend/E2E checks only when UI integration changes could affect those flows.

## Non-Goals

- No backend redesign, database migration, new billing behavior, or product feature expansion.
- No independent logo symbol.
- No heritage patterns, ornamental page backgrounds, beige/gold product theme, or decorative Arabic architecture.
- No conversion of the entire interface into cards, glassmorphism, neumorphism, or a bento grid.
- No replacement of the existing icon family with emojis or mixed icon styles.
