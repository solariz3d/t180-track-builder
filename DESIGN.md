# DESIGN.md: how the T-180 Track Builder looks, where each rule came from, and the line that holds it

These are the builder's design rules. **Nothing here is new.** Each rule names two things:
- its **source**: the refactor spec's section, his words with their time, or the hand-back that built it;
- the **line that holds it** in this repository, at `ea93c66`.

Where the code departs from the spec it says so, and §8 lists where the code disagrees with itself.

Any new page that should read as the same program (the T-180 HUB's pages first) follows these rules. Where it needs something the
builder does not have, it adds a token or a component here first, rather than a one-off on the page.

## 0. Where the rules come from

**The design was written down before it was built.** It lives in the room's repository (lighthouse), not in this one:
- **The spec:** `exo_memory/briefs/t180_ui_refactor_spec.md`, 2026-11-26 (written "spec §N" below).
  - It covers the chrome: header, menus, the left column, fields, buttons, dialogs, the camera dock, the HUD strip and the guide
    card, and the colour and shape tokens behind them (spec, "Scope").
  - It rests on `exo_memory/research/clean_ui_design_sources_2026-11-26.md` (written "research :N"): Fluent 2 for sizes and shapes,
    Radix for one scale per look and the colour roles, Apple for glass and concentric corners, the FAA's AC 25-11B for what is drawn on
    the 3D view (research :487-507).
- **His words,** in `exo_memory/briefs/t180_ui_declutter.md` (written "his HH:MM", all on 2026-11-26):
  - 02:33, on rounded blur windows: "i like the styling, but not the circuluar design choice for the few that have it, looks so cheap
    to me" (:50-51);
  - 02:37: "We defintelly need to do a whole UI refactor, but keep all the plumbing" (:60);
  - 04:49, on the spec's draft: "the refactor looks good enough … I like the blur i think" (:65-67);
  - 05:41, on the left column: "keeep it to the edge … when the player hovers mouse off of it, it goes fully opaque, then comes back
    when you put your mouse over it" (:81-83).
- **The build** (hand-backs in `exo_memory/handback/`, all `_2026-11-26.md`):
  - L249, the refactor: `p-l249-chrome-A` (the page and glass), `-C` (aqua, aurora), `-E` (skyline, skyline-night), read clean by
    `p-l249-read-P`;
  - L251, the label windows as elements with each look's blur: `p-l251-blur-C`;
  - L254, the docked, clearing left column: read clean by `p-l254-read-P`;
  - L255, the follow-ups from P's read: `p-l255-followups-O`.
  - It shipped in 0.4.41 (`CHANGELOG.md`:81-83, :91). checked: `git merge-base --is-ancestor 40e931e ea93c66` → not an ancestor; the
    branch tips named in the hand-backs reached main through a later landing, so the lines below are cited at `ea93c66`.

**What the spec did not cover, so the code alone is the source:** type (Fluent's type pages were not read, research :494-495),
copy, the 3D overlay layer (spec §10: questions only), and the HUB, which did not exist.

**The sources of truth in this repository:**
- `app/index.html`, its `<style>` block (:28-395): the tokens (`:root`, :32-75) and every shared rule;
- `app/themes/<look>.css`: the skins. **`tape.css` departs from two rules, on purpose:** it glows (§4's budget of 0 holds for every other look), and on the hub's page,
  under `body[data-tab]`, it also sizes and places. In the builder it moves no box, as every skin;
- `app/test/theme.test.js`, which enforces the skin rules.

## 1. Tokens and colour roles

**Every colour in the chrome is a token; a panel never names a hue of its own** (`app/index.html`:29-31). SIGIL is the look with no
`data-theme` (:26). Its values are the defaults in `:root`, and a skin sets its own under `[data-theme="<look>"]`.

**Colour roles: Radix's 12 steps on each look's own palette** (spec §6). A look swaps its values and every role still holds. Steps
1-2, 6, 8, 11 and 12 are Radix's quoted roles; 3-5, 7, 9 and 10 are the spec's own, "by Radix's pattern" (spec :142).

| step | role | token | defined |
|---|---|---|---|
| 1 | the app background (the page, fields' ground in selects and dialogs) | `--bg` | :33 |
| 2 | a panel's background (panels, the bar) | `--panel` | :33 |
| 3 | a component's background (a raised strip: `.bar`, the brush strip) | `--raise` | :33 |
| 4 | a hovered row | `--hover` (added by L249) | :63-65 |
| 5 | pressed or selected | `--accent-dim` | :34 |
| 6 | a subtle border, not interactive: the hairline of every control and floating surface | `--hair` | :33 |
| 7 | an interactive border: rules between sections, menu borders, the scrollbar thumb | `--line` | :33 |
| 8 | a strong border, and **the focus ring** | `--accent` | :34 |
| 9-10 | a solid fill, and its hover | `--accent`, `--accent-hover` (step 10 added by L249) | :34, :63-65 |
| 11 | low-contrast text: labels, secondary words | `--dim` | :34 |
| 12 | high-contrast text | `--text` | :34 |

- **The one accent** is step 8 to 10: hover, focus, open, chosen. Steps 4 and 10 replaced every hand-picked hover and every hover glow
  (spec :159-161; `p-l249-chrome-C` :27-35).
- **Meaning colours keep their hue in every look:** `--mine` (the user's own pieces), `--bad`, `--warn`, `--ok` (:35); as text,
  `--bad-text` / `--warn-text`, tuned to 4.5:1 or better on each look's panel (:36-38). Source: the code; spec §6 leaves them out.
- **What draws over the 3D view:** `--ink`, `--on-ink`, `--on-ink-strong`, `--veil`, `--veil-rule` (:39-41); the guide card's
  `--guide-bg` / `--guide-text` / `--guide-label` (:42); the 3D view's `--sky`, `--fog`, `--road-edge`, `--road-tie`, `--ground-grid`
  (:43); the mark windows' `--mark-win-*` and the marks' `--mark-<field>` (:47-53).
- **Shape and space:** `--radius-factor`, `--r1`…`--r4` (§4, :54-60); `--menu-pad` / `--dialog-pad` (:61-62); `--tex` with `--dpx`
  (each look's texture tile, the top layer of the header, the left panel and the menus, never the 3D view, :69-84); `--left-cleared`
  (:66-68).
- **The faces:** `--display` / `--body` / `--mono` (§2, :44-46).
- **Canvas and WebGL code reads the same tokens** through `app/lib/tokens.js` (`tokensOf`, `css`, `rgba`, `floats`; header :1-16).
  - It never names a chrome colour itself. Enforced: `theme.test.js` "the canvas layers and overlays name no chrome colour of their
    own" (:270-285).
  - The marks' and kinds' MEANING colours stay literal there (handles, spawns, selection, flights; the same test).
- **Mixing:** a shade between two tokens is `color-mix(in srgb, <token> N%, <token>)`, never a new literal. Examples: the hover steps
  (:65, spec :161 "step 3 mixed 6% toward step 12"), the track line (:296), the at-start label (:351), the readout chips (:368, :370).

## 2. Type

Source: the code. The spec did not touch type, and L249 kept every look's fonts (his 04:49, read as "backdrops, colours, fonts and
layout stay", declutter :70-71).

- **Three faces, all local** (nothing is fetched; the app runs offline, :30-31):
  - `--display` (Bahnschrift) for headings, menus and big numbers;
  - `--body` (Segoe UI Variable Text) for everything else;
  - `--mono` (Cascadia Mono) for number fields and lists of values (`input[type="number"]` :235, `.track` :383, `.preview-hud` :313).
  - Fluent 2 is the platform's own system, and the builder already uses its faces (research :490-491).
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
  :49), 700 (values strip). Hierarchy comes from face, weight and step 11 against step 12, not from colour.

## 3. Spacing and density: fixed, on purpose

- **Source: spec §7.** "Density stays fixed … Spacing is unchanged, today's paddings included. The concentric rule (§2) reads them; it
  does not move them." Zed's compact/default/comfortable table is a model, and whether he wants one is his call (research :531-532);
  he has not been asked.
- **So the builder has no spacing token, by decision.** Spacing is written in px per rule. checked: counting the `<style>` block's values:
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
  - **--menu-pad 8** and **--dialog-pad 22** (:62), the two paddings that corners are measured against (spec §2).
- **The column grid:**
  - a left column of 248 px (:97);
  - a header 44 px tall (:97);
  - field labels in a 60 px column (`.picker`, :334), or 66 px in the palette (:341-342, sized to its longest name, :340).

## 4. Corners, glass, glow and focus

**One radius scale times one factor per look** (spec §1, Radix's model, research :135-139; the steps are Fluent's, research :53-55).
Held at :54-60.
- `--r1` = 2 px × factor: under 32 px tall (fields, small selects, list rows, the camera hint, label windows);
- `--r2` = 4 px: controls (buttons, menu names), the HUD tag and the camera dock;
  - the spec flags one disagreement for him: an ordinary button is about 26-28 px tall, so Fluent's under-32 sentence would make it
    r1; the spec follows Fluent's ramp and puts controls at r2 (spec :40-43);
- `--r3` = 8 px: menus, popovers, the guide card;
- `--r4` = 12 px: dialogs, **the ceiling**. No look goes above factor 1, so no corner passes 12 px (spec :45-46).
- **The factors:** SIGIL .5, glass 0, aurora .75, aqua, skyline and skyline-night 1 (spec :48-55; :57). A skin sets only its factor,
  never the steps. **His call §11.1**, made by approving the draft as shown (his 04:49).
- Enforced: `theme.test.js` "one radius scale" (:334-354).

**Exceptions:**
- **Square at the edge:** what reaches the window's edge has no corner: the bar, the window buttons (`#winctl`, :110), the docked
  left column (spec §1, Fluent [checked] research :56).
- **Circles stay circles:** the sigil dot (:100), the dialog's dot (:146), the camera keys (:317) (spec §1, research :57).
- **One capsule: Export to Assetto Corsa,** only in the looks at factor 1 (spec §3; Apple, capsules in dense desktop UI only for
  "standout actions", research :97-98). A formula on the factor, not a look's own corner: `max(var(--r2), calc((factor × 100 − 99) ×
  999px))` (:186). **His call §11.2**, approved with the draft (his 04:49).
  - The skylines' own 999 px lines were deleted in L255 (`p-l255-followups-O` item 2), so the formula is the only source (P's read,
    `p-l249-read-P` :49).

**Concentric corners** (spec §2; Apple [checked], research :96, :102-103): what sits inside a menu or dialog takes the outer corner less
its padding, never below 0. At every factor up to 1 that is square:
- `.more-menu` children: `max(0px, calc(var(--r3) - var(--menu-pad)))` (:245-246);
- `.ask-card` buttons: `max(0px, calc(var(--r4) - var(--dialog-pad)))` (:144).

**Glass only on the control layer over the 3D view, thick enough for fine text** (spec §4; Apple [checked], research :88-90):
- the left column, a 10 px backdrop blur over `rgba(8, 8, 7, .84)` (:279-280); the camera dock, 8 px (:304); the question's veil,
  3 px (:141);
- **thickness:** a fill of .80 or more behind fine text (spec :99-101).
  - **Departure:** SIGIL's camera dock is `rgba(8, 8, 7, .78)` (:304), under .80. The spec measured only the column (spec :101).
- **The label windows on the road are blurred, against the spec's draft, by his call.** The spec said no glass in the content layer
  (spec :95-98). **His call §11.5:** "I like the blur i think..." (his 04:49), so L251 gave each window its look's panel blur
  (`--mark-win-blur`, :50 and each skin; `p-l251-blur-C` :32-48). The fill stays 80-92% opaque, so the blur is faint (`p-l251-blur-C`
  :154-167); a thinner fill was left for another day at his 07:07 "decide for me" (declutter :107-109).
- `saturate()` in the skins' backdrop filters: no source either way, kept (spec :107).

**The glow budget is 0** (spec §5; Zed's shadows black, ≤ 12 px, α ≤ .12 [checked], research :285-288):
- no centred blur, and no glow or halo on hover, open or pressed: a hover, an open menu or a pressed key is a fill or border change
  (spec :118-124). Hovered rows take step 4 (:214, :219-220);
- **shadows say "this floats", small and neutral:** black, blur ≤ 12 px, α ≤ .12. The menu's `inset 0 1px 0 var(--hair), 0 2px 3px
  rgba(0,0,0,.12), 0 6px 12px rgba(0,0,0,.10)` (:172) and the dialog's (:143), which was `0 18px 60px` at .6.
- Enforced: `theme.test.js` "the glow budget is 0" (:322-332).
- **His call §11.4, any character glow back** (one element per look, the pressed camera key, spec :129-131): never put to him, so
  not taken. The pressed camera key is an inset underline (:306).
- **Departure:** the label windows keep a glow in the mark's colour, `--mark-win-glow` aqua 9, aurora 12, glass 6, skyline-night 8
  (`aqua.css`:178, `aurora.css`:126, `glass.css`:145, `skyline-night.css`:106), where the spec's table says 0 (spec :124). The L249
  packet kept them ("leave fill, sheen and glow as they are", `p-l249-chrome-A` :144), and L251 draws it as an outer shadow
  (`p-l251-blur-C` :29). It is not his call; it is open. `theme.test.js`'s glow row reads CSS only, so it does not see it.

**Focus is a ring, never a glow** (spec §5, Radix step 8, research :144, :161): `2px solid var(--accent)`, 1 px off the box, on every
control, fields included (:91, :244).
- A focused field keeps its resting border; the ring is its one mark (:242-243). Source: P's read found the border and the ring
  together on every click into a field (`p-l249-read-P` :48); L255 dropped the border (item 5).

## 5. Components

**Panels and sections**
- **The layout:**
  - the 3D view takes the whole area under the bar (`#stage`, :277);
  - `#left` is a hairline panel with the look's texture over a translucent ground and a 10 px backdrop blur (:279-280);
  - **docked** to the window's left edge, square, from the bar to the window's bottom (:281-285). **His call §11.3**, "keeep it to the
    edge" (his 05:41; spec §8 had left docked or floating to him). Built in L254, read clean (`p-l254-read-P`, row 2: flush 12 of 12);
  - **it clears** (fades to `--left-cleared`, every click goes through) when the pointer leaves it, and comes back at a 24 px strip
    on the window's left edge (:286-290; `app/leftcolumn.js`). His 05:41 asked for "comes back when you put your mouse over it"; the
    strip departs from that, was put to him (declutter :98-101) and stands as built since his 07:07 "decide for me" (declutter :109);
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

**Buttons** (:230-232, :270; corners spec §1, hover spec §5-§6)
- **At rest:** transparent, `--text`, a `--hair` border, `--r2`, padding 5 × 11.
- **Hover:** the border and the words go to `--accent`.
- **Pressed:** an `--accent-dim` fill (step 5).
- **Disabled:** opacity .4 and no pointer.
- **A solid-fill button hovers on step 10.** Export is the one solid fill, in aurora, skyline and skyline-night, and only there does
  it hover on `--accent-hover` (`aurora.css`:58, `skyline.css`:49, `skyline-night.css`:47; `p-l255-followups-O` item 1). In SIGIL,
  aqua and glass Export is an outline button and hovers as any button.
  - In the two skylines the hovered Export goes from a gloss gradient to a flat fill, and stays so since his 07:07 (declutter :108).
  - inferred, from `p-l255-followups-O` :78-79: no other solid fill (a dialog's main button) was checked for step 10.
- **A pressed toggle button** (the camera dock's modes, `aria-pressed`, `app/camera/index.js`:51-54): `--accent` words and a 1 px
  inset underline in the accent (:306), never a glow (spec :120).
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
    (:97-98, :106-107); square, since it reaches the window's edge (spec §1);
  - the window buttons are 46 px hairline glyphs with no fills (:109-121).
- **The wordmark:** the sigil dot, then "T-180" in `--text`, then a hairline rule and the rest in `--dim`. Tokens only (:99-103).
- **Fitting the width:** the bar fits from 1400 px down to the window's 900 px minimum, by giving way in a fixed order:
  - the status line and the install note first;
  - then "TRACK BUILDER", then the gaps;
  - then "T-180" (:178-198).
- **A menu** is `<details class="more">` with a `summary`:
  - the summary is a `--hair` border at `--r2`, and accent-bordered when open (:165-170); in SIGIL it hovers on step 4 too (L255
    item 3);
  - its panel `.more-menu` is `--tex` over `--panel`, a `--line` border, `--r3`, `--menu-pad`, the small shadow, and items 6 px apart
    (:171-173);
  - its rows are square inside it (concentric, §4) and hover on `--hover` (:214, :219-220);
  - an empty choice reads in `--dim` (`.menu-row-none`, :221);
  - a rule is `--line` (:210).
  - The first two menus open rightwards and the rest leftwards (:199-203), so File and Edit stay inside the window at 900 px
    (`p-l255-followups-O` item 4).

**Floating windows over the 3D view**
- **Every window over the view reuses a chrome surface or the veil:**
  - **the hover card** (`#hovertip`) is the menu panel with an accent top edge, 13 px (:122-127);
  - **the export banner** (`#exportbanner`) is the menu panel, fixed and centred under the values band, with an accent top edge
    (:128-139);
  - **a question** (`.ask-veil` + `.ask-card`): a dim veil with a 3 px blur; a card on `--bg` with a `--hair` border, an accent top
    edge, `--r4` and the small shadow (:140-151);
  - **the camera dock** (`#camera [role="toolbar"]`): a translucent dark ground, a `--hair` border, `--r2`, an 8 px blur (:302-306);
  - **words over the scene** (the camera hint, the HUD tag) always sit on a backing of `--veil` at 86%, never a glow
    (:313-314, :311);
  - **the values strip:** `--veil` at 86%, `--on-ink-strong`, `--r3` (`valuesoverlay.js`:34; the corner from L255 item 6);
  - **the guide card:** `--guide-bg` and `--guide-text`, `--r3` (`app/onboarding/index.js`:19-21, with `app/index.html`:298).
- **The small windows on marks and handles** (`app/core/markwindow.js`:1-23) are page elements drawn only from tokens (L251):
  `--mark-win-font`, `-weight`, `-radius`, `-bg`, `-text`, `-edge`, `-glow`, `-sheen`, `-shade`, `-blur`.
  - Their corner is r1 × the factor, a plain number (`--mark-win-radius`, :49; spec §1 "under 32 px"); his 02:33 "circuluar" catch.
  - Their edge is always the mark's own colour, so it says which mark the window belongs to (:16).
  - They take no pointer events (`p-l251-blur-C` :25).
  - SIGIL's are at `app/index.html`:47-53. How they are placed, collide and read over a moving picture is spec §10's open
    questions, not a rule.

**Empty, error and busy states** (source: the code; the spec does not cover states)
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

Source: the code, and `ui_unslop_guide` where the code already keeps it (§9). The spec does not cover words.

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
- No emoji, and no exclamation in the UI's words (checked: no `!` in the page's `title`s or in a `textContent`/`title` string in
  `app/`'s scripts).

## 7. What a theme may change, and what it may not

**Source:** L249's contract, posted to the board before the build: "a look sets only `--radius-factor`, `--hover` and `--accent-hover`;
the Export capsule, the ring, the shadows and the concentric corners come from index.html" (`p-l249-chrome-A` :20-23); spec §6 (a look
swaps its palette, the roles hold); and `theme.test.js`, older than the spec, for the box rule.

**A skin may change** (all under its own `[data-theme="<look>"]`):
- **every colour token** in §1, by role, and its own private ones (`--pill`, `--glass` and so on);
- `--tex`, `--radius-factor` (its one shape number, spec §1), `--hover`, `--accent-hover`;
- the 3D view's tokens (`--sky-*`, `--vignette`, `--fog` …) and the mark windows' tokens.
- **Properties it may set,** on the same selectors the page uses:
  - colour, background and border colour;
  - shadows, within the glow budget;
  - `backdrop-filter`, `opacity`, `text-shadow`, `color-scheme`;
  - corners, only from the scale.
- checked by listing every property the five skins set:
  - color, background, background-color, border-color, border-top-color, border-bottom-color;
  - box-shadow, text-shadow, backdrop-filter, opacity, border-radius, outline-color, accent-color, color-scheme;
  - and one look's clip-path and animation (glass's facets, kept by L249, `p-l249-chrome-A` :56).

**A skin may not** (each enforced by `app/test/theme.test.js`):
- **set any property that moves or sizes a box** (:256-268). The list:
  - width, height, min/max-width and height;
  - margin, padding, border and border-width;
  - font*, letter-spacing, word-spacing, line-height, text-transform, white-space;
  - top, left, right, bottom, inset, position, display, flex*, grid*, gap, order;
  - align-*, justify-*, place-*, float, box-sizing;
  - transform, translate, rotate, scale, zoom, content, overflow*, writing-mode, direction.
- **write a rule outside its own `[data-theme="<look>"]` scope** (:263);
- **set `--r1`…`--r4`, or a corner over 12 px** (:334-354; spec §1);
- **glow** (:322-332; spec §5);
- **name a chrome colour in the canvas code** (:270-285).

**And:**
- a skin keeps the warning hues as hues, only lighter or darker so they read (`app/themes/skyline.css`:4, :10-11);
- SIGIL's tokens are exactly the old literals, so SIGIL draws as it did (`theme.test.js`:206).

## 8. Where the code is inconsistent (both lines given; not fixed here)

Each was checked against the spec and his words. **None of the ten is a call of his.** One (9) is the spec's own decision, approved
with the draft, so it is not an inconsistency with the design; one (4) is half the spec's.

1. **The values strip's face.** The strip names its own font stack `Bahnschrift,"Segoe UI",system-ui,sans-serif`
   (`app/core/valuesoverlay.js`:34), not `var(--display)` (`app/index.html`:44, which also falls back to "DIN Alternate").
   - Against the sources: L249 left the strip alone as part of the 3D overlay layer (`p-l249-chrome-A` :146, spec §10), and its
     packet kept fonts; L255 moved only its corner to r3. Not a call; not reached.
2. **The guide card's face and corner.**
   - Its own CSS sets `font: 12px/1.4 system-ui, sans-serif` and `border-radius: 8px` (`app/onboarding/index.js`:20-21).
   - The page outranks the corner with `--r3` (`app/index.html`:298; L249, `p-l249-chrome-A` :38), but not the face, so the card
     reads in system-ui, not `--body`.
   - Against the sources: the spec scopes the guide card in (spec, "Scope"; r3, spec §1); fonts were out of L249's scope. Not a call.
3. **The stated type scale against the sizes used.**
   - The scale is "body 12, heading 16, display 24 and 18, labels 11" (:88).
   - But the hover card and the export banner are **13 px** (:126, :132), and the select's checkmark is 7 px (:267).
   - Against the sources: the hover card's 13 px came in `fa2310c` (2026-10-31, "at 13 px, as one variable"), before the spec, which has
     no type rule. No word of his on it was found in the briefs. Not a call.
4. **SIGIL's translucent grounds are literals, not tokens:**
   - the left column `rgba(8, 8, 7, .84)` (:279);
   - the camera dock `rgba(8, 8, 7, .78)` (:304);
   - the question's veil `rgba(6, 6, 6, .62)` (:141).
   - Each skin overrides them by selector, as `app/themes/skyline.css`:73-78, :89, :106 do.
   - Against the sources: their **opacity** is spec §4's rule (.80 or more behind fine text), which the column meets and the dock misses
     by .02 (§4). Their being **literals** is not addressed by the spec. Half the spec's; not a call.
5. **Raw white and red in the shared rules:**
   - `option:checked` and the header select's options use `#fff` (:254, :263);
   - the close button's hover is `#b0303a` with `#fff` glyphs (:120-121). Each skin sets its own close red (e.g. `skyline.css`:52).
   - Against the sources: the red close came in `fd662a7` (2026-10-27), Windows' own close-hover convention, before the spec, which
     covers only its corner (square at the edge). Not a call.
6. **A colour inside an image.** The "like…" picker's arrow is an SVG filled `#8a94a6` (:358), not SIGIL's `--dim` (`#8a847a`, :34).
   No source. Not a call.
7. **A problem message in the accent.** The layouts dialog's problem line is `--accent` (:162), where every other message that reports a
   problem is `--bad-text` (:387). Against spec §6, where the accent is a border, the ring and a fill, not a meaning. Not a call.
8. **Inline styles in the markup:**
   - `#status` carries `style="color: var(--dim)"` (`app/index.html`:407), where everything else is in the style block;
   - so does the guide's mount (:448).
   - No source. Not a call.
9. **No spacing scale.** Fifteen padding values across the block, where the type and corners each have one. **This is the spec's
   decision** (spec §7: density fixed, spacing unchanged), approved with the draft (his 04:49). It is inconsistent only with the
   unslop guide's "a spacing scale, not eyeballed numbers", which the spec did not adopt. A density setting is his call, never asked.
10. **Capitals for emphasis in a tooltip:** "TEST export of an UNFINISHED track" (`app/index.html`:417), against the sentence-case
    voice everywhere else (§6). It came in `e29e484` (2026-10-05). inferred: the capitals echo the file the test export writes,
    `t180b_TEST_UNFINISHED.txt`. No word of his on it was found. Not a call.

## 9. The research, and what it adds only where the builder follows it

The room's research notes are `exo_memory/research/clean_ui_design_sources_2026-11-26.md` (the spec's base) and
`ui_unslop_guide_2026-10-27.md`, in the lighthouse repository, not files of this one.

- **Fluent 2:** the sizes of the scale, 2 under 32 px, 4 default, 8/12 large, square at the screen's edge (research :53-56, §6 item 1):
  §4's r1-r4 and the bar, window buttons and docked column.
- **Radix:** one scale times a factor per look, and the 12 colour roles (research :135-145, §6 item 2): §1 and §4.
- **Apple:** concentric corners, glass only on the control layer, capsules only for a standout action (research :88-98, §6 item 3):
  §4's `.more-menu`, `.ask-card` and Export. The label windows' blur departs from it, by his call (§4).
- **The FAA's AC 25-11B:** only what adds information on the 3D view; labels never cover what they label (research :307-313, §6 item 4):
  the label shown only under the pointer (L241, spec §10.5). The overlay layer's rules are otherwise open (spec §10).
- **Zed:** shadows small and neutral (research :285-288): the glow budget's shadow limits.
- **The unslop guide's "colour only where it carries data; muted secondary text; no glows; copy that stops cheering":** one accent, the
  meaning colours kept as hues, `--dim` for labels, the glow budget, the copy voice.
- **NOT followed, so not a rule:** the unslop guide's spacing scale (§3, §8.9).
