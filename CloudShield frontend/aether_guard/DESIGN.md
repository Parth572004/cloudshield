# Design System Specification

## 1. Overview & Creative North Star: "The Obsidian Sentinel"
This design system is built upon the concept of **The Obsidian Sentinel**. In an industry often defined by cluttered dashboards and alarming red alerts, this system takes a contrarian approach: security through serenity. We move beyond "standard" SaaS templates by embracing high-end editorial layouts that feel more like a luxury architectural magazine than a software utility.

The aesthetic breaks the "grid-box" monotony through **intentional asymmetry**, **tonal layering**, and **expansive breathing room**. We treat data not as something to be trapped in a table, but as a curated gallery of insights.

**Key Principles:**
*   **Negative Space as a Feature:** Whitespace is not "empty"; it is a structural element that guides the eye and signals premium quality.
*   **Depth over Lines:** We define boundaries through light and shadow, not rigid strokes.
*   **Typographic Authority:** Large, elegant headlines paired with meticulously spaced body copy to establish immediate trust and sophistication.

---

## 2. Color & Surface Architecture

### The Palette
The color logic follows a deep-space philosophy, utilizing the Material Design naming convention to ensure developer handoff is seamless while maintaining a custom luxury feel.

*   **Background:** `#131318` (The canvas)
*   **Primary:** `#D2BBFF` (Accent light) / **Primary Container:** `#7C3AED` (Action core)
*   **Secondary (Sand):** `#DAC3AB` (The human element/warmth)
*   **Surface Tiers:** 
    *   `surface-container-lowest`: `#0E0E13` (Deepest insets)
    *   `surface-container-low`: `#1B1B20` (Standard sections)
    *   `surface-container-high`: `#2A292F` (Elevated cards)

### The "No-Line" Rule
To maintain a high-end feel, **1px solid borders are prohibited for sectioning.** Do not use lines to separate a sidebar from a main view or a header from a body. Boundaries must be defined solely by shifting from `surface` to `surface-container-low`.

### Surface Hierarchy & Nesting
Treat the UI as a series of physical layers. A primary dashboard might sit on `surface`. Inside it, a "Security Health" section sits on `surface-container-low`. Within that section, individual metric cards sit on `surface-container-high`. This "step-up" logic creates natural depth without visual clutter.

### The "Glass & Gradient" Rule
Floating elements (modals, dropdowns, navigation bars) must utilize **Glassmorphism**.
*   **Recipe:** `surface-container-highest` at 60% opacity + `backdrop-blur: 24px`.
*   **Signature Gradient:** For primary CTAs or Hero backgrounds, use a linear gradient: `primary-container` (#7C3AED) to `secondary-container` (#564634) at a 135-degree angle. This "Sand-to-Purple" transition is our visual soul.

---

## 3. Typography
We use a dual-typeface system to balance technical precision with editorial elegance.

*   **Display & Headlines (Manrope):** Chosen for its modern, geometric warmth. Use `display-lg` (3.5rem) with `-0.04em` letter spacing for hero statements.
*   **Body & UI (Inter):** Chosen for maximum readability at small scales. 
*   **The Hierarchy of Trust:**
    *   **Display/Headline:** Use `on-surface` (#E4E1E9) for maximum impact.
    *   **Body:** Use `on-surface-variant` (#CCC3D8) to reduce eye strain.
    *   **Labels:** Always use `label-md` or `label-sm` in all-caps with `+0.05em` letter spacing for a "technical" luxury feel.

---

## 4. Elevation & Depth

### The Layering Principle
Avoid "drop shadows" on standard cards. Instead, use **Tonal Layering**. Place a `surface-container-lowest` card inside a `surface-container-low` section to create a soft, "carved-out" look.

### Ambient Shadows
When an object must float (e.g., a critical notification), use an **Ambient Shadow**:
*   **Y-offset:** 24px
*   **Blur:** 48px
*   **Color:** `rgba(0, 0, 0, 0.4)`
*   **Spread:** -12px (to keep it tight and sophisticated).

### The "Ghost Border" Fallback
If a border is required for accessibility (e.g., in high-contrast modes or input focus), use a **Ghost Border**: `outline-variant` (#4A4455) at 20% opacity. Never use 100% opaque borders.

---

## 5. Components

### Buttons
*   **Primary:** Gradient background (Purple to Sand), `rounded-lg` (1rem), `title-sm` weight. No border.
*   **Secondary:** `surface-container-highest` background with a `Ghost Border`.
*   **Tertiary:** Text-only using `primary` color, with a subtle underline appearing only on hover.

### Inputs
*   **Surface:** `surface-container-lowest`.
*   **Border:** `Ghost Border` (10% opacity) that transitions to `primary` (40% opacity) on focus.
*   **Corner:** `rounded-md` (0.75rem).

### Cards
*   **Rule:** Forbid the use of divider lines within cards.
*   **Spacing:** Use `spacing-6` (2rem) as the internal padding default to ensure a spacious, luxury feel.
*   **Separation:** Use a vertical background shift or `spacing-8` (2.75rem) of white space to separate card content.

### Glass Navigation Bar
*   **Position:** Fixed top.
*   **Background:** `surface` at 70% opacity.
*   **Blur:** `backdrop-blur: 32px`.
*   **Bottom Border:** 1px `Ghost Border` at 10% opacity to "catch the light."

### Additional Components: "The Pulse"
For security SaaS, we introduce **The Pulse**: A 4px glowing dot using the `primary` color with a `box-shadow` of the same color (50% opacity, 12px blur). Use this next to "System Status" to indicate live activity without using heavy text labels.

---

## 6. Do's and Don'ts

### Do:
*   **Do** use asymmetrical layouts. For example, a wide column for "Live Threats" (2/3 width) and a narrow column for "Quick Stats" (1/3 width).
*   **Do** use `spacing-20` or `spacing-24` between major sections to let the design breathe.
*   **Do** tint your icons. Use `primary` at 80% opacity for icons to make them feel integrated.

### Don't:
*   **Don't** use pure black (#000). Always use the `surface` tokens to maintain depth.
*   **Don't** use standard 4px or 8px corners. Our brand is defined by the `rounded-lg` (16px) and `rounded-xl` (24px) scale.
*   **Don't** use "Alert Red" for everything. Use `error_container` for subtle warnings and reserve high-chroma red only for system-critical failures.
*   **Don't** use dividers or "HR" tags. If you need to separate content, use a background color change or more space.