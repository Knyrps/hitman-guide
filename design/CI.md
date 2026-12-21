# CI for the web app

The identity for the guide as a website. It is derived from the HITMAN World of Assassination UI (measurements and evidence in `DESIGN.md`) and then adjusted for a browser: mouse and touch, scrolling pages, dense tables, a map canvas. It should feel related to the game, not look like its menu.

Reference implementation: `demo/index.html` with `demo/ci.css` (four views: overview, map, records, settings). When this file and the demo disagree, this file is the rule and the demo is the bug.

## 1. What is kept and what is changed

| Kept from the game | Changed for the web | Why |
| --- | --- | --- |
| One red that means "selected" | Hover is a grey step, never red; keyboard focus is a white outline | A pointer hovers over many things; red on hover would make everything look chosen. |
| Square slate panels, no shadows | Same | |
| Heavy capitals for navigation and labels | Body text, table cells, names and help stay in sentence case and are smaller | Long reading in bold capitals is tiring; the game never shows a 200-row table. |
| Kicker over title with a boxed icon | Title 2 rem, not 2.75 rem | A page header must leave room for content. |
| 55 px row unit | 44 px (2.75 rem) | Still a comfortable touch target, a quarter more rows per screen. |
| Photograph behind every screen | Plain dark gradient; imagery only inside tiles | Text contrast and load time. The canvas view has its own background. |
| Bracketed option values `[ON]` | Kept, next to a real switch, slider or select | The bracket is the signature; the native control is what a mouse expects. |
| Key caps as hints | Kept as hints for real shortcuts only | A hint for a key that does nothing is noise. |
| Accent `#fa000e` | `#e0000c` as fill behind text, `#fa000e` on hover of a primary button and for marks without text | White text on the game's red is 4.1:1; on the darker red it is 5.0:1. |
| Red text on dark | `#ff6b73` | The game's red text is 3.2:1 on a panel. |

## 2. Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg`, `--bg-top` | `#0b0f10`, `#141b20` | Page: a vertical gradient from top to 40%. |
| `--strip` | `#1c262f` | Navigation strip; floating panels on the map at 90% opacity with blur. |
| `--panel` | `#2d3039` | Tiles' label, buttons, detail panel, dialog, hovered table row. |
| `--panel2` | `#3e4148` | Raised: tile body, neutral tag. |
| `--hover` | `#383c46` | Hover on anything slate. |
| `--track`, `--line` | `#363940`, `#3a3f48` | Progress and switch track; dotted row rules. |
| `--text`, `--dim`, `--disabled` | `#ffffff`, `#b9bdc2`, `#6f757c` | Text, secondary text and kickers, disabled. |
| `--accent`, `--accent-hi`, `--accent-text` | `#e0000c`, `#fa000e`, `#ff6b73` | Selection fill; hover of primary and pins; red text. |
| `--warn` | `#fec900` | Warnings and anything unverified. Always with black text. |
| `--info` | `#00ffdc` | Links between things, access, pickups. Text or mark only, never a fill behind text. |
| `--ok` | `#32ff49` | Positive status. Text or mark only. |
| `--inverse` | `#ffffff` | Announcement: toast, "new" tag, boxed page icon. Black text. |

Rules:

1. Red fill appears once per focus level: the current view in the strip, the current group in a sidebar, the selected row, the pressed chip, the one primary button of a panel.
2. A page never shows two primary buttons side by side.
3. Status colours are a closed set of four: red (act now), yellow (careful), teal (connected), green (fine). Entity types on the map may use more hues, but red stays the target or priority colour.
4. Dark only. A light theme is not defined.

## 3. Type

Typeface: Inter Tight (open licence), weights 500, 600, 700, 800, letter-spacing `-0.01em`. Fallback: Inter, Helvetica Neue, Arial.

| Role | Size | Weight | Case |
| --- | --- | --- | --- |
| Page title | 2 rem | 800 | capitals |
| Section and panel title | 1.25 rem | 700 | sentence |
| Row label in settings, sidebar, button | 1 rem | 700 | capitals |
| Body, table cell | 0.9375 rem | 500, first column 700 | sentence |
| Tab, chip, kicker, key hint text | 0.8125 rem | 600 to 700 | capitals (hint text sentence) |
| Table head, tag, micro label | 0.6875 rem | 700 | capitals |

Numbers are tabular in tables and right-aligned. Counts read `3 / 17`. Option values read `[On]`, `[60]`.

## 4. Space and shape

- Page margin `clamp(1rem, 4.25vw, 4.25rem)`; every block starts on that line.
- Row unit 2.75 rem: strip, button, table row, sidebar entry, tile label. Chip 1.75 rem.
- 3 px gap between tiles, chips and grouped buttons. Sections are separated by space or a dotted rule, not by boxes.
- Radius 0. Exceptions: key caps and icon frames 4 px, switch track and knob.
- No shadows. Layers are told apart by fill; over the canvas by 90% opacity and blur.
- Rules: 1 px solid white under a table head or legend title; 1 px dotted between rows.
- Motion: 120 ms on background changes, 200 ms for the toast; nothing moves under `prefers-reduced-motion`.

## 5. Components

| Component | Rule |
| --- | --- |
| **Navigation strip** | Full width, one row high, brand mark left, views as tabs with a numbered icon frame, utility actions right. Current view is a red block. Scrolls sideways on narrow screens; it never wraps. |
| **Page header** | White boxed icon, kicker, title. One per page. |
| **Tile** | Slate body with one large figure or image, label strip with icon, kicker, name. Hover and focus turn the label strip red; the tile does not grow. |
| **Chip filter** | Flat chips with counts; the pressed one is red. One row, wraps. |
| **Button** | Primary red, secondary slate, disabled grey text. Capitals, optional icon frame left. Full width inside panels and dialogs. |
| **Tag** | Micro capitals. Filled: red, yellow (black text), white (black text), slate. Unfilled coloured text: teal, green. |
| **Table** | Head in micro capitals over a white rule; click to sort, arrow shows direction. Rows one unit high with dotted rules. Hover slate, selected red across the whole row. Arrow keys move the selection. Scrolls sideways inside its own wrapper. |
| **Detail panel** | Slate, sticky beside the table; kicker, title, tag, definition list, progress, one primary action. Below the table on narrow screens. |
| **Sidebar** | Icon frame plus capitals; dim until hovered; current entry red. Becomes a wrapping row on narrow screens. |
| **Setting row** | Capitals label left, control and bracketed value right. Hover or focus shows the explanation in the help column, default value last. |
| **Switch, slider, select, text field** | Switch: white track with a red knob when on. Slider: thin line, white block as knob. Select and text field: slate with a 2 px underline that turns red on focus. |
| **Key binding cell** | Slate cell with the key in heavy type; red while listening for the new key. |
| **Key hints** | Grey key cap plus action, in a row at the foot of a view. Only for shortcuts that exist. |
| **Progress** | 4 px white bar on a grey track, label and remainder beneath in kicker style. |
| **Dialog** | Dim backdrop, slate body with capitals title and plain text, full-width buttons stacked under it, default action red and first. Esc cancels. |
| **Toast** | White bar, black capitals, slides in top right for about two seconds. For confirmations only. |

**Icons.** Three sources, one per kind of meaning, and nothing else: an icon with a game meaning (targets, disguises, conditions, rule-set emblems, loadout slots, entity types) is the Hitman wiki file; symbols on the map canvas and its legend are HITMAPS; generic interface glyphs (chevrons on folding groups, menus and selects, arrows, close, plus and minus, tick, sort, search, undo, external link) come from one icon library, Material Symbols Sharp at weight 600, served from local files and coloured by the text colour. Nothing is drawn (no inline SVG, no CSS triangles) and nothing is typed as an icon (▾ → × ✓). Library icons sit on the 4 px grid (12, 16, 20 px), a folding group swaps chevron-right for chevron-down, and a control with a keyboard shortcut shows its label and one key cap, no decorative icon. Details and the role → file table: `ICONS.md`, "Interface glyphs: icon library".

## 6. The two kinds of view

**Page views** (overview, tables, settings) scroll. Content sits on the margin line, up to 96 rem wide. Order: header, filters, content, with a help or detail column on the right from 60 rem upward.

**Canvas views** (map) do not scroll; the canvas fills everything under the strip and owns drag and wheel. Everything else floats on it:

| Slot | Content |
| --- | --- |
| Top left | Legend: kicker, place name, white rule, one checkbox per pin type in that type's colour, with counts |
| Top right | Floor list, current floor red with an arrow |
| Bottom left | Card of the selected pin: kicker, name, tag, one primary action |
| Bottom right | Zoom in, zoom out, fit |
| Foot | Key hints |

Rules for the canvas: pins are squares in their type colour with a dark outline; the selected pin is larger with a white outline; labels are white with a dark halo. "Fit" keeps the plan clear of the legend. Floating panels never cover more than a third of the width; on narrow screens the legend shrinks and the card takes the bottom.

## 7. States

| State | Look |
| --- | --- |
| Rest | Slate or transparent |
| Hover | `--hover` (table row: `--panel`); tile label red |
| Keyboard focus | 2 px white outline, 2 px offset, on every interactive element |
| Selected or current | Red fill |
| Pressed | Moves down 1 px |
| Disabled | Grey text on slate, `not-allowed` cursor |
| Behind a dialog | Dimmed by a 60% black backdrop |

## 8. Accessibility

- Text contrast is at least 4.5:1: white on `--accent` 5.0:1, on `--panel` 13.2:1; `--dim` on `--panel` 7.0:1; `--accent-text` on `--panel` 4.8:1; black on `--warn` 13.6:1.
- Colour never carries meaning alone: tags have words, the current floor has an arrow, sort has an arrow.
- Every control is reachable by keyboard; tabs, rows and chips carry `aria-selected`, `aria-pressed` or `aria-sort`.
- The canvas needs a text equivalent: the records table lists everything the map shows.

## 9. Not in the CI

The game's logo, photographs and typeface are not part of this identity and are not used. Icons follow the rule in `ICONS.md`: the game's own interface icons from the Hitman wiki where an icon carries a game meaning, HITMAPS symbols on the map, a real icon library for generic interface glyphs, and nothing drawn or typed by hand.

## 10. Open points

1. The demo's icon frames hold letters and digits as stand-ins; real icons are not drawn yet.
2. Motion values are chosen, not measured from the game.
3. Narrow screens are handled crudely in the demo (tables scroll sideways); a card layout for rows is undecided.
4. Nothing is applied to the guide itself yet; `src/styles/global.css` is unchanged.
