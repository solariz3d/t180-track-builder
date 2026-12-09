# DESIGN.md: how the T-180 Track Builder looks, read from its code

These are the builder's design rules as the code already holds them. **Nothing here is new.** Each rule points at the line that
holds it, at `ea93c66`. Where the code disagrees with itself, both lines are given under "Where the code is inconsistent".

Any new page that should read as the same program (the T-180 HUB's pages first) follows these rules. Where it needs something the
builder does not have, it adds a token or a component here first, rather than a one-off on the page.

**The sources of truth:**
- `app/index.html`, its `<style>` block (:28-395): the tokens (`:root`, :32-75) and every shared rule;
- `app/themes/<look>.css`: the five skins;
- `app/test/theme.test.js`, which enforces the skin rules.

There is no other stylesheet.

## 1. Tokens

**Every colour in the chrome is a token; a panel never names a hue of its own** (`app/index.html`:29-31). SIGIL is the look with no
`data-theme` (:26). Its values are the defaults in `:root`, and a skin sets its own under `[data-theme="<look>"]`.

| token | for | defined |
|---|---|---|
| `--bg` | the page and the field ground (selects, dialogs) | :33 |
| `--panel` | panel and bar surfaces | :33 |
| `--raise` | a raised strip (`.bar`, the brush strip), Radix step 3 | :33 |
| `--line` | rules between sections, menu borders, scrollbar thumb | :33 |
| `--hair` | the hairline edge of every control and floating surface | :33 |
| `--text` / `--dim` | primary words / labels, secondary words | :34 |
| `--accent` / `--accent-dim` | the ONE accent: hover, focus, open, chosen; its 16% wash for pressed and selected | :34 |
| `--mine` | the user's own pieces | :35 |
| `--bad` / `--warn` / `--ok` | meaning colours; they keep their hue in every look | :35 |
| `--bad-text` / `--warn-text` | the same hues as TEXT, tuned to 4.5:1 or better on each look's panel | :36-38 |
| `--ink`, `--on-ink`, `--on-ink-strong`, `--veil`, `--veil-rule` | what draws over the 3D view: the dark ground, its words, its rule | :39-41 |
| `--guide-bg` / `--guide-text` / `--guide-label` | the guide card | :42 |
| `--sky`, `--fog`, `--road-edge`, `--road-tie`, `--ground-grid` | the 3D view's colours (read by `app/lib/tokens.js`) | :43 |
| `--display` / `--body` / `--mono` | the three faces (§2) | :44-46 |
| `--mark-win-*`, `--mark-<field>` | the small windows on the view and the marks' colours (§6) | :47-53 |
| `--radius-factor`, `--r1`…`--r4` | the one radius scale (§4) | :54-60 |
| `--menu-pad` / `--dialog-pad` | the paddings that concentric corners are measured against | :61-62 |
| `--hover` / `--accent-hover` | Radix step 4 (a hovered row) and step 10 (a solid accent, hovered) | :63-65 |
| `--tex` (with `--dpx`) | each look's texture tile, the top layer of the header, the left panel and the menus, never the 3D view | :69-84 |
| `--left-cleared` | the left column's opacity once cleared | :66-68 |

- **Canvas and WebGL code reads the same tokens** through `app/lib/tokens.js` (`tokensOf`, `css`, `rgba`, `floats`; header :1-16).
  - It never names a chrome colour itself. Enforced: `theme.test.js` "the canvas layers and overlays name no chrome colour of their
    own" (:270-285).
  - The marks' and kinds' MEANING colours stay literal there (handles, spawns, selection, flights; the same test).
- **Mixing:** a shade between two tokens is `color-mix(in srgb, <token> N%, <token>)`, never a new literal. Examples: the hover steps
  (:65), the track line (:296), the at-start label (:351), the readout chips (:368, :370).

## 2. Type

- **Three faces, all local** (nothing is fetched; the app runs offline, :30-31):
  - `--display` (Bahnschrift) for headings, menus and big numbers;
  - `--body` (Segoe UI Variable Text) for everything else;
  - `--mono` (Cascadia Mono) for number fields and lists of values (`input[type="number"]` :235, `.track` :383, `.preview-hud` :313).
- **The scale, as the code states it** (:88): body 12, heading 16, display 24 (the values strip's numbers) and 18 (a road label's
  length); 11 px small-caps labels beside numbers are the one exception.
  - body: `font: 300 12px/1.45 var(--body); letter-spacing: .01em` (:89);
  - h3: `400 12px var(--display)` (:328);
  - the title: `300 12px var(--display)`, letter-spacing .08em (:99);
  - buttons: `400 12px var(--body)`, letter-spacing .06em (:230);
  - the export banner's head: 16 px weight 600 (:135);
  - the values strip: `700 24px`, tabular numerals (`app/core/valuesoverlay.js`:34);
  - its labels: 11 px, weight 300, small-caps (:51); its units 11 px (:55).
- **Weights in use:** 300 (body, title), 400 (controls, h3), 500 (readout chip names, :368, :370), 600 (export head, mark windows
  :49), 700 (values strip). Hierarchy comes from face, weight and `--dim` against `--text`, not from colour.

## 3. Spacing

- **The builder has no spacing token.** Spacing is written in px per rule. checked: counting the `<style>` block's values:
  - gaps: 2 ×3, 3 ×2, **4 ×8, 6 ×12**, 8 ×5, 10 ×6, 16 ×1;
  - paddings: 1-24 px across 15 distinct values, most often 4, 5, 6 and 8.
- **The steps the code repeats, and what they are for:**
  - **4 / 6 px** between controls in a row or a column: `.pickers` gap 6 (:330), `#palette .pickers` 4 (:339), `.picker` 6 (:334),
    `.actions` 6 (:381), menus 6 (:171);
  - **8 / 10 / 12 px** around blocks:
    - `#side > section` padding 10 (:324);
    - the header's 8 gap and 12 px sides (:98);
    - `.bar` 8 × 12 (:229);
    - h3 18 above, 8 below (:328);
  - **--menu-pad 8** and **--dialog-pad 22** (:62), the two paddings that corners are measured against.
- **The column grid:**
  - a left column of 248 px (:97);
  - a header 44 px tall (:97);
  - field labels in a 60 px column (`.picker`, :334), or 66 px in the palette (:341-342, sized to its longest name, :340).

## 4. Corners and shadows

- **One radius scale times one factor per look** (:54-60, Radix's model):
  - `--r1` = 2 px × factor: under 32 px tall (fields, small selects, list rows, the camera hint, label windows);
  - `--r2` = 4 px: controls (buttons, menu names), the HUD tag and the camera dock;
  - `--r3` = 8 px: menus, popovers, the guide card;
  - `--r4` = 12 px: dialogs, the ceiling.
  - SIGIL's factor is .5. A skin sets only its factor: glass 0, aurora .75, aqua, skyline and skyline-night 1 (:57).
  - Enforced: `theme.test.js` "one radius scale" (:334-354): no corner over 12 px.
- **Exceptions:**
  - circles stay 50% (the sigil dot :100, the dialog's dot :146, the camera keys :317);
  - what reaches the window's edge stays square (the bar, `#winctl` :110, the docked left column).
  - **One capsule:** Export to Assetto Corsa, only in the looks at factor 1. A formula, not a look's own corner (:186-188).
- **Concentric corners:** what sits inside a menu or dialog takes the outer corner less its padding, never below 0:
  - `.more-menu` children (:245-246);
  - `.ask-card` buttons (:144).
- **Shadows say "this floats", small and neutral.** For example the menu's `inset 0 1px 0 var(--hair), 0 2px 3px rgba(0,0,0,.12),
  0 6px 12px rgba(0,0,0,.10)` (:172), and the dialog's (:143).
  - **The glow budget is 0:** no centred blur, and no glow or halo on hover, open or pressed. An outer shadow is black, blur ≤ 12 px,
    alpha ≤ .12. Enforced: `theme.test.js` "the glow budget is 0" (:322-332).
- **Focus is a ring, never a glow:** `2px solid var(--accent)`, 1 px off the box, on every control, fields included (:91, :244).
  - A focused field keeps its resting border (:242-243).

## 5. Components

**Panels and sections**
- **The layout:**
  - the 3D view takes the whole area under the bar (`#stage`, :277);
  - the controls float over it: `#left` is a hairline panel with the look's texture over a translucent ground and a 10 px backdrop
    blur (:279-280), docked to the window's left edge (:281-285);
  - the left column scrolls as one, and the page never scrolls (:86-87, :271).
- **Inside it:**
  - `#palette`, the builder's controls (:292-296);
  - `#side`, the sections (`#reds`, `#validation`, `#textures`; `app/index.html`:439-442). Each `section` has a 10 px padding and a
    `--line` rule under it (:324), and nothing in a section scrolls sideways (:320-326).
- **Headings: one kind, `h3`.**
  - `400 12px var(--display)`, in `--dim`, 18 px above and 8 below;
  - followed by a hairline that runs to the panel's edge (`h3::after`, :328-329);
  - a menu's heading is the same `h3` (:175-176, :209);
  - a panel's first line of context is `.head` (`--dim`, :386).
- **Field rows:** `.pickers` is a column of `.picker` rows (:330-337).
  - Each row is a dim label in a fixed column, then the control in `minmax(0, 1fr)`, so it can shrink (:331-335).
  - `.picker.inline` and `.then-row` put more boxes on a row (:341-347).
  - A row's message sits under it, indented to the field (:360).
- **Actions:** `.actions` is a wrapping row of buttons, 6 px apart, 10 px above (:381).

**Buttons** (:230-232, :270)
- **At rest:** transparent, `--text`, a `--hair` border, `--r2`, padding 5 × 11.
- **Hover:** the border and the words go to `--accent`.
- **Pressed:** an `--accent-dim` fill.
- **Disabled:** opacity .4 and no pointer.
- **A pressed toggle button** (the camera dock's modes, `aria-pressed`, `app/camera/index.js`:51-54): `--accent` words and a 1 px
  inset underline in the accent (:306).
- **The primary action in a dialog** (`.ask-main`): the accent border and words (:150).
- **The quiet one** (`.ask-quiet`): `--dim`, pushed to the left (:149).

**Fields, selects, sliders and toggles**
- **Text and number fields** (:234-241):
  - transparent, `--text`, a `--hair` border, `--r1`, padding 4 × 7;
  - numbers in `--mono`;
  - the spin arrows are two chevrons in `--dim`, turning `--accent` on hover (:236-241).
- **Selects:**
  - `--bg` ground and `--text` (:248); in a row, a `--hair` border and `--r1` (:336);
  - the open list: `--bg` rows, the chosen one on `--accent-dim` (:252-254);
  - the header's selects use Chromium's customizable select where the runtime has it: the menu panel, an accent top edge, an
    accent-marked hover row and an accent dot for the chosen (:255-269).
- **Checkboxes, radios and sliders** are the browser's own, tinted `accent-color: var(--accent)` (:247; the sound slider :251).
  - **There is no custom switch component.** A toggle is a checkbox: a menu's `.menu-check` row (:211), or the sound row's mute
    (:249-250). Or it is a pressed button (above).
- **A choice inside a menu** (`.menu-pick`) shows the chosen value in its head and unfolds its rows below (:222-224).

**The title bar and the menus**
- **The bar:**
  - the frameless window's header IS the title bar (`app/titlebar.js`): 44 px, `--tex` over `--panel`, a `--line` rule under it
    (:97-98, :106-107);
  - the window buttons are 46 px hairline glyphs with no fills (:109-121).
- **The wordmark:** the sigil dot, then "T-180" in `--text`, then a hairline rule and the rest in `--dim`. Tokens only (:99-103).
- **Fitting the width:** the bar fits from 1400 px down to the window's 900 px minimum, by giving way in a fixed order:
  - the status line and the install note first;
  - then "TRACK BUILDER", then the gaps;
  - then "T-180" (:178-198).
- **A menu** is `<details class="more">` with a `summary`:
  - the summary is a `--hair` border at `--r2`, and accent-bordered when open (:165-170);
  - its panel `.more-menu` is `--tex` over `--panel`, a `--line` border, `--r3`, `--menu-pad`, the small shadow, and items 6 px apart
    (:171-173);
  - rows hover on `--hover` (:214, :219-220);
  - an empty choice reads in `--dim` (`.menu-row-none`, :221);
  - a rule is `--line` (:210).
  - The first two menus open rightwards and the rest leftwards (:199-203).

**Floating windows over the 3D view**
- **Every window over the view reuses a chrome surface or the veil:**
  - **the hover card** (`#hovertip`) is the menu panel with an accent top edge, 13 px (:122-127);
  - **the export banner** (`#exportbanner`) is the menu panel, fixed and centred under the values band, with an accent top edge
    (:128-139);
  - **a question** (`.ask-veil` + `.ask-card`): a dim veil with a 3 px blur; a card on `--bg` with a `--hair` border, an accent top
    edge, `--r4` and the small shadow (:140-151);
  - **the camera dock** (`#camera [role="toolbar"]`): a translucent dark ground, a `--hair` border, `--r2`, an 8 px blur (:302-306);
  - **words over the scene** (the camera hint, the HUD tag) always sit on a backing of `--veil` at 86%, never a glow
    (:313-314, :311).
  - **the values strip:** `--veil` at 86%, `--on-ink-strong`, `--r3` (`valuesoverlay.js`:34).
  - **the guide card:** `--guide-bg` and `--guide-text`, `--r3` (`app/onboarding/index.js`:19-21, with `app/index.html`:298).
- **The small windows on marks and handles** (`app/core/markwindow.js`:1-23) are drawn only from tokens: `--mark-win-font`,
  `-weight`, `-radius`, `-bg`, `-text`, `-edge`, `-glow`, `-sheen`, `-shade`, `-blur`.
  - Their edge is always the mark's own colour, so it says which mark the window belongs to (:16).
  - SIGIL's are at `app/index.html`:47-53.

**Empty, error and busy states**
- **Empty:** `.empty`, a `--dim` line (:391). Used, for example, for a panel not plugged in: "app/<name> is not plugged in yet."
  (`app/palette/panels.js`:31).
- **The view before it loads:** `.placeholder`, centred `--dim` words over the stage (:392), "Loading the preview…"
  (`app/index.html`:446).
- **Error:**
  - `.message` and `.panel-error` in `--bad-text` (:387), with `role="alert"` for a panel that failed (`panels.js`:20, :27);
  - a panel that cannot start says "The <title> could not start: <why>" (`panels.js`:27);
  - the red list is `.reds`, its source in `--dim` (:393-394).
- **Not an error:** `.message.ok` and `.message.hint` read in `--text`, because instructions are not errors (:388-389).
- **Busy and done:** the export banner reads "Exporting… N s" while it runs, then "Done" in the accent or the failure in
  `--bad-text`, with its top edge in the same colour (`app/core/exportbanner.js`:38-41; `app/index.html`:136-138).
- **The status line:** `#status` in the bar, `--dim`, cut to its box with the whole text in its tooltip (:181; `app/index.html`:407).
- **Disabled:** opacity .4 (:270).

## 6. Copy voice (as the page writes it)

- **Menu names:** one word, Title case, then " ▾": File ▾, Edit ▾, Build ▾, Track ▾, Pieces ▾, View ▾, Settings ▾ (`app/index.html`:410-430).
- **Commands:**
  - a verb or a noun in sentence case: New, Save, Export…;
  - "…" when the command asks for more before it acts: Open…, Previous versions…, Export… (:411-419);
  - the standout action is spelled out: Export to Assetto Corsa (`app/install/index.js`:2, :5; its note's title `app/index.html`:433).
- **Tooltips (`title`)** say what will happen and what will not, in plain sentences: "Write an Assetto Corsa track folder into a
  folder you pick. Nothing is installed or launched." (:416).
- **Placeholders and labels:** lower case and plain: "track name" (:406); the field rows' labels, e.g. "tube sweep °" (:340).
- **Busy and failure lines:** "Loading the preview…", "Exporting… N s", "The <title> could not start: <why>". They say what is
  happening or what failed and why, with no cheer and no apology.
- This matches `ui_unslop_guide` on the points the builder already keeps: no emoji, no exclamation in the UI's words (checked: no `!` in the page's `title`s or in a `textContent`/`title` string in `app/`'s scripts), colour only
  where it means something, muted secondary text.

## 7. What a theme may change, and what it may not

**A skin may change** (all under its own `[data-theme="<look>"]`):
- **every colour token** in §1, and its own private ones (`--pill`, `--glass` and so on);
- `--tex`, `--radius-factor`, `--hover`, `--accent-hover`;
- the 3D view's tokens (`--sky-*`, `--vignette`, `--fog` …) and the mark windows' tokens.
- **Properties it may set,** on the same selectors the page uses:
  - colour, background and border colour;
  - shadows, within the glow budget;
  - `backdrop-filter`, `opacity`, `text-shadow`, `color-scheme`;
  - corners, only from the scale.
- checked by listing every property the five skins set:
  - color, background, background-color, border-color, border-top-color, border-bottom-color;
  - box-shadow, text-shadow, backdrop-filter, opacity, border-radius, outline-color, accent-color, color-scheme;
  - and one look's clip-path and animation.

**A skin may not** (each enforced by `app/test/theme.test.js`):
- **set any property that moves or sizes a box** (:256-268). The list:
  - width, height, min/max-width and height;
  - margin, padding, border and border-width;
  - font*, letter-spacing, word-spacing, line-height, text-transform, white-space;
  - top, left, right, bottom, inset, position, display, flex*, grid*, gap, order;
  - align-*, justify-*, place-*, float, box-sizing;
  - transform, translate, rotate, scale, zoom, content, overflow*, writing-mode, direction.
- **write a rule outside its own `[data-theme="<look>"]` scope** (:263);
- **set `--r1`…`--r4`, or a corner over 12 px** (:334-354);
- **glow** (:322-332);
- **name a chrome colour in the canvas code** (:270-285).

**And:**
- a skin keeps the warning hues as hues, only lighter or darker so they read (`app/themes/skyline.css`:4, :10-11);
- SIGIL's tokens are exactly the old literals, so SIGIL draws as it did (`theme.test.js`:206).

## 8. Where the code is inconsistent (both lines given; not fixed here)

1. **The values strip's face.** The strip names its own font stack `Bahnschrift,"Segoe UI",system-ui,sans-serif`
   (`app/core/valuesoverlay.js`:34), not `var(--display)` (`app/index.html`:44, which also falls back to "DIN Alternate").
2. **The guide card's face and corner.**
   - Its own CSS sets `font: 12px/1.4 system-ui, sans-serif` and `border-radius: 8px` (`app/onboarding/index.js`:20-21).
   - The page outranks the corner with `--r3` (`app/index.html`:298), but not the face, so the card reads in system-ui, not
     `--body`.
3. **The stated type scale against the sizes used.**
   - The scale is "body 12, heading 16, display 24 and 18, labels 11" (:88).
   - But the hover card and the export banner are **13 px** (:126, :132), and the select's checkmark is 7 px (:267).
4. **SIGIL's translucent grounds are literals, not tokens:**
   - the left column `rgba(8, 8, 7, .84)` (:279);
   - the camera dock `rgba(8, 8, 7, .78)` (:304);
   - the question's veil `rgba(6, 6, 6, .62)` (:141).
   - Each skin overrides them by selector, as `app/themes/skyline.css`:73-78, :89, :106 do.
5. **Raw white and red in the shared rules:**
   - `option:checked` and the header select's options use `#fff` (:254, :263);
   - the close button's hover is `#b0303a` with `#fff` glyphs (:120-121). Each skin sets its own close red (e.g. `skyline.css`:52).
6. **A colour inside an image.** The "like…" picker's arrow is an SVG filled `#8a94a6` (:358), not SIGIL's `--dim` (`#8a847a`, :34).
7. **A problem message in the accent.** The layouts dialog's problem line is `--accent` (:162), where every other message that reports a
   problem is `--bad-text` (:387).
8. **Inline styles in the markup:**
   - `#status` carries `style="color: var(--dim)"` (`app/index.html`:407), where everything else is in the style block;
   - so does the guide's mount (:448).
9. **No spacing scale** (§3): fifteen padding values across the block, where the type and corners each have one.
10. **Capitals for emphasis in a tooltip:** "TEST export of an UNFINISHED track" (`app/index.html`:417), against the sentence-case
    voice everywhere else (§6).

## 9. What `clean_ui_design_sources` and `ui_unslop_guide` add here, only where the builder already follows them

The two are the room's research notes (`exo_memory/research/clean_ui_design_sources_2026-11-26.md` and `ui_unslop_guide_2026-10-27.md`, in
the lighthouse repository), not files of this one.


- **Radix's one-scale-times-a-factor and its step-4 and step-10 hovers** (`clean_ui_design_sources` §3.1, and §6 item 2): §4 and the `--hover` /
  `--accent-hover` tokens.
- **Apple's concentric corners and glass only over content** (§6 item 3): `.more-menu` and `.ask-card` (§4); `#left`, the camera dock and the
  mark windows blur what is behind them (§5).
- **Fluent's "2 under 32 px, 4 default, 8/12 large"** (§6 item 1): the r1-r4 assignment.
- **The unslop guide's "colour only where it carries data; muted secondary text; no glows; copy that stops cheering"**: one accent, the
  meaning colours kept as hues, `--dim` for labels, the glow budget, the copy voice.
- **NOT followed, so not a rule:** the unslop guide's "a spacing scale, not eyeballed numbers" (§3 and §8.9 here).
