# Live world prototypes

Full-screen prototypes of live wallpapers. Each page is generated: `page.html` with `shell.css`, one scene file and `shell.js` inlined.

    python3 live-worlds/build.py          # writes sand-garden.html, hillside-town.html, true-sky.html, void-strike-orbit.html in the repo root

Never edit the generated pages by hand. `WORLDS_OUT=/some/dir` writes them elsewhere for testing.

## Files

- `shell.js`, `shell.css`, `page.html`: the shared desktop. A taskbar with five stand-in apps, a scene button that opens the control panel, a clock, a hint line, the pointer plumbing, the day clock and storage.
- `sand.js`, `town.js`, `sky.js`, `orbit.js`: one scene each. `orbit.js` is a port of the title screen in the `bullet-hell-game` repo (`screens/orbit`); if the shaders change there, copy them across. The scene file is placed before `shell.js` in the same `<script>`, so it must not call shell helpers at load time, only inside functions.
- A scene can inline a data file kept in this folder by writing `/*@FILE:name.json@*/` where the text should go.

## What the shell gives a scene

- `world`: `w`, `h` (CSS px), `dpr`, `time` (seconds), `hour` (0 to 24, follows the real clock, the slider or the timelapse), `mode` (`clock`, `still`, `lapse`; a timelapse runs one day a minute), `date` (a `Date` that includes skipped days), `days` (whole days since the first visit plus skipped days), `pointer` (`x`, `y`, `inside`, `down`), `apps` (`running` set, `active` id).
- App ids: `files`, `notes`, `mail`, `music`, `browser`.
- Elements: `stage` (append canvases here; they fill the screen), `touch` (the transparent layer that receives the pointer; set its `style.cursor`).
- Helpers: `clamp`, `mix`, `smooth` (smoothstep), `getStored(key,fallback)`, `store(key,value)` (localStorage, namespaced by scene id), `announce(text)` (screen readers), `showNotice(html,seconds)` (the hint line), `refreshPanel()`, `REDUCED` (prefers reduced motion), `TOUCH` (coarse pointer).

## What a scene defines

One global, `const SCENE = {...}`:

- `id`, `name`, `icon` (a 24 x 24 stroke path for the scene button), `theme` (CSS variables: `accent`, `panel`, `ink`, `soft`, `line`, `chip`), `hint` (HTML for the first-visit hint), `tips` (HTML strings shown in the panel).
- `status`: `[{label, value()}]` lines in the panel, refreshed twice a second.
- `actions`: `[{id, label, pressed?()}]` buttons in the panel. A press calls `action(id)`, then the panel redraws.
- `init()`, `resize()`, `frame(t, dt)`.
- Pointer on the bare desktop, in CSS px: `move(x,y)`, `down(x,y,button)`, `up(x,y,button)`, `leave()`.
- `app(id, kind)` with kind `open` (app started), `focus` (switched to a running app) or `close` (app quit).
- `skip(days)`: called when days are skipped ahead or a timelapse day ends.

The panel always has the time-of-day slider, Follow my clock, Timelapse and Skip a week.
