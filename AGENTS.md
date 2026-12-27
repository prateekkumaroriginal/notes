# Notes

It is a repo of notes as HTML pages.

## Designing HTML
- When designing note pages, follow @DESIGN.md as good defaults rather than universal laws or facts.
- Specific requests take priority over @DESIGN.md.

## Fable ponds
- `fable-pond-1.html` and `fable-pond-2.html` are generated. Edit the sources in `fable-pond/`, then run `python3 fable-pond/build.py`. Never edit the two pages by hand.
- Both pages share all code. They differ only in their entry in `fable-pond/variants.json`.

## Live world prototypes
- `sand-garden.html`, `hillside-town.html`, `true-sky.html` and `void-strike-orbit.html` are generated. Edit the sources in `live-worlds/`, then run `python3 live-worlds/build.py`. Never edit the pages by hand.
- `live-worlds/README.md` describes the contract between the shared shell and a scene.

## Wallpaper lab
- `interactive-wallpapers.html`, `smoke-wallpapers.html` and the page of each scene (listed in `SOLO` in `wallpaper-lab/build.py`) are generated. Edit the sources in `wallpaper-lab/`, then run `python3 wallpaper-lab/build.py`. Never edit the pages by hand.
