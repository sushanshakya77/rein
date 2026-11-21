# Rein — logo usage

**Rein** is a pocket control system for your Mac. The mark is a **dial turned up**: the universal sign of control.
Its indicator is a phone-shaped pill, so the knob also reads as "your phone is the control".

## Files

| Use | File |
|---|---|
| Symbol, black master | `rein-symbol.svg` |
| Symbol, colour on light / on dark / white | `rein-symbol-color.svg` · `rein-symbol-color-dark.svg` · `rein-symbol-white.svg` |
| Symbol, small sizes (≤ 24 px) | `rein-symbol-small.svg` |
| Wordmark | `rein-wordmark.svg` |
| Horizontal lockup | `rein-horizontal.svg` · `-color` · `-color-dark` · `-white` |
| Stacked lockup | `rein-stacked-color.svg` |
| iOS / PWA icon (full bleed) · maskable · macOS | `app-icon-ios.svg` · `app-icon-maskable.svg` · `app-icon-macos.svg` |
| Favicon · menu bar (template) | `favicon.svg` · `menubar-idle.svg` / `menubar-connected.svg` |
| Rendered sets | `export/web`, `export/ios`, `export/macos/AppIcon.icns`, `export/menubar` |

All artwork is outlines (no live text). `python3 build_brand.py` regenerates every SVG from one set of numbers.

## Colour

| Name | HEX | RGB | Role |
|---|---|---|---|
| Ink | `#141414` | 20 20 20 | Knob on light, app-icon tile, wordmark |
| Paper | `#F5F5F2` | 245 245 242 | Knob on dark |
| Signal | `#FF5A1F` | 255 90 31 | Indicator only — the one spot of colour |

One-colour versions cut the indicator out as a hole. Signal is never used for the knob or the wordmark.

## Clear space and minimum size

- Keep clear space of **half the knob's radius** on every side of the symbol and the lockups.
- Symbol: use the master from 24 px up, `rein-symbol-small.svg` below that (its indicator is twice as wide).
- Horizontal lockup: at least 96 px wide. Wordmark: at least 14 px tall.
- Menu bar: the 18 pt template images; macOS tints them.

## Motion

The dial turns up from −120° with a soft spring when Rein appears or connects. That is the only animation
the mark has; the indicator otherwise always sits at 45°.

## Don't

- Rotate the indicator to another angle, or add a second indicator, tick marks or signal waves.
- Recolour the indicator, or use Signal anywhere else in the mark.
- Stretch, outline, add shadows or gradients, or place the mark on a busy photo.
- Set the name in caps or lowercase in running text: it's **Rein**.

Trademark: these are first-pass name searches only; do a proper trademark search before publishing.
