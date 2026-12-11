# PaperStish interface design

Stage 02 establishes the visual baseline for the three existing entry points. My Page uses the approved wide profile banner above the tile grid. The mobile bottom navigation and desktop sidebar retain their current routes. Public profile colors, fonts, buttons and animation choices belong to the profile owner.

| Surface | Typography and color | Components and layout |
|---|---|---|
| Welcome and sign-in | Bundled Manrope, bold tightly spaced display headings, orange welcome, pale signup and indigo login surfaces | Stacked pill actions on phones, two panels where space permits. Keep the mobile welcome free of character artwork. |
| Dashboard and My Page | Native sans-serif controls, Georgia headings, white workspace and near-black text | Profile banner and tile grid. Compact actions at 360px and below, bottom navigation through 760px, sidebar from 761px. Wider screens have room for the existing preview. |
| Visual editor | Dark neutral chrome, light labels and rounded controls. The canvas uses the profile's chosen typography. | Bottom tools and editing sheets on phones, desktop editing layout from 820px. Keep the scrollable canvas separate from its controls. |
| Draft conflict dialog | Light surface with high-contrast text, labeled radio groups and a distinct primary action | Native modal focus handling, wrapping actions and vertical scrolling on short screens. |

## Implementation

The first stylesheet on each entry point is `assets/css/design-system.css`. It holds the interface font families, surface and text colors, spacing, control dimensions, motion timing and keyboard focus treatment. Page styles retain their existing component-specific sizes, responsive type and compact-phone adjustments. The dashboard's HTML export embeds the shared stylesheet alongside its page styles and continues to work offline.

Use the existing 8, 12, 16 and 24px spacing values for repeated control gaps and section padding. The editor uses 48px round controls where space permits, 12px radii for sheet actions, and pill-shaped primary controls where already established. Dashboard presses use the 95ms press and 360ms release timings. Reduced-motion preferences suppress transition and animation durations. Keyboard focus uses an offset ring with colors appropriate for the surface and a system highlight in forced-colors mode.

## Verification

Run `npm test` and the Playwright browser audit. The audit opens each entry point at 320×720, 390×844, 768×1024 and 1440×900. It checks keyboard focus and reduced motion, banner and grid placement, the appropriate navigation, and offline export alongside existing interaction checks. The screenshots in the browser artifacts are the visual baseline for subsequent stages.
