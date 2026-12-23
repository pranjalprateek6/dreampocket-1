---
name: DreamPocket
description: Save for what matters. Spend with purpose.
colors:
  ground-dark: "#080f1c"
  surface-dark: "#111c2d"
  raised-dark: "#1c2b42"
  ground-light: "#ffffff"
  surface-light: "#f2f5f9"
  ink-dark: "#ffffff"
  ink-light: "#0b1525"
  muted-dark: "#a0adbd"
  muted-light: "#4a5769"
  accent: "#20c997"
  on-accent: "#04170f"
  ultramarine: "#2b45e6"
  sea: "#066f6c"
  plum: "#6e1f5c"
  forest: "#0b5b46"
  coral: "#f4633f"
  marigold: "#ffb31f"
  blush: "#f7afc0"
  lilac: "#b5a5f8"
  sky: "#8fcbf3"
  pista: "#b9da9c"
typography:
  hero: { fontFamily: "Anek Latin Variable", fontSize: "clamp(68px, 14.5vw, 212px)", fontWeight: 700, lineHeight: 0.94, letterSpacing: "-0.032em" }
  page: { fontFamily: "Anek Latin Variable", fontSize: "clamp(44px, 6vw, 76px)", fontWeight: 700, lineHeight: 0.94, letterSpacing: "-0.032em" }
  heading: { fontFamily: "Anek Latin Variable", fontSize: "28px", fontWeight: 650, lineHeight: 1.12, letterSpacing: "-0.016em" }
  title: { fontFamily: "Anek Latin Variable", fontSize: "21px", fontWeight: 650, lineHeight: 1.12, letterSpacing: "-0.016em" }
  body: { fontFamily: "Anek Latin Variable", fontSize: "17px", fontWeight: 400, lineHeight: 1.45 }
  label: { fontFamily: "Anek Latin Variable", fontSize: "15px", fontWeight: 400, lineHeight: 1.45 }
rounded:
  thumb: "14px"
  control: "16px"
  sheet: "32px"
components:
  button-primary: { backgroundColor: "{colors.accent}", textColor: "{colors.on-accent}", height: "54px", padding: "0 28px" }
---

# Design System: DreamPocket

## Overview

**Each dream starts as blank plaster and colours in as you save.**

A pocket is a sculpted object standing on a field of its own colour. The share of it that is painted is the share of the goal that is saved, so the object is the progress bar. Everything else stays out of the way: large plain type, few boxes, one main action on a screen.

## Colors

- The shell is the brand navy in dark and white in light. Values are in `src/styles/tokens.css`; components use names, never raw colours.
- Emerald is for the main action, the current page, selection and money gained.
- Ten fields, one per pocket. Each field carries its own ink, quieter ink and control tint, and is the same in both themes. Put `data-tone` and the `field` class on an element and everything inside adapts.
- An object is painted in colours that contrast with its field, as a saree's border contrasts with its body. `OBJECT_TONE` in `src/lib/objects.ts` holds the pairs.
- Neighbouring tiles never share a colour. `wallTones` sees to that.
- `tests/ui/contrast.test.ts` holds text to 4.5:1 and controls to 3:1.

## Typography

Anek Latin, by Ek Type in Mumbai, for everything. It is one variable file, hosted with the app. Two voices: `loud` (700, a little wide, set close) for page titles and big amounts, `firm` (650) for headings and names. Amounts use `num`, so digits keep one width. `fonts.css` corrects the font's vertical metrics, so capitals sit in the exact middle of buttons and fields.

## Layout

- Fields run edge to edge and touch each other. This is the wall: two across on phones, up to four on desktop.
- Lists are plain rows with a hairline or space between them, not cards.
- A pocket, an offer and Rewards colour their whole header, including the top bar.
- Bottom bar on phones and tablets, top bar on desktop.

## Elevation & Depth

Flat. Depth comes from the objects and their own shadows. Only the toast message floats.

## Shapes

Buttons are pills. Inputs are 16px, thumbnails 14px, dialogs 32px. Fields on a wall have square corners because they touch.

## Components

- `DreamObject`: an object painted up to `fill`. It has a real `progressbar` role and value, and the percentage is always written beside it.
- `Wall` and `PocketCard`: the pocket tiles. `OfferCard` uses the same tile for deals and vouchers.
- `MilestoneRuler`: marks 10, 25, 50, 75 and 100% at the height the paint reaches on that object.
- `Stage` in `Pay.tsx`: the colour field beside each payment step.

### Making the objects

The nineteen objects are original. `scripts/objects/shapes.mjs` describes each as a mathematical solid, and a small path tracer renders it twice, as plaster and painted. No stock art, no paid tool. To add one, describe it there, then run:

```sh
node scripts/objects/render.mjs --out renders <name>
python scripts/objects/finish.py renders src/assets/objects <name>
python scripts/objects/measure.py src/assets/objects
```

It renders on the processor at low priority, and refuses to use the graphics card, because long shader jobs there can crash the computer.

## Do's and Don'ts

- Do show the dream before the number.
- Do keep one main button on a screen.
- Do use one moment of motion: the paint rising. It stops when the person has asked for reduced motion.
- Don't wrap content in a card when space or a field will do.
- Don't add small capital labels above headings, gradient text, glass or coloured side borders.
- Don't use colour or the picture alone to show progress or state.
