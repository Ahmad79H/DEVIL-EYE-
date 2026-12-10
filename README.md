# DEVIL EYE

An interactive ASCII eye that lives on your desktop as a Linux wallpaper.

The eye follows your cursor, blinks, squints, flinches when clicked, glitches
when you spam clicks, gets drowsy when you leave it alone - and if you keep
staring at it, the pupil morphs into a lizard slit and the iris turns gold.

## What's in here

| Path | What it is |
| --- | --- |
| `Crimson Eye.html` | The artwork. Self-contained HTML + canvas, no external assets. |
| `linux/` | GTK/WebKit host that puts the HTML on the desktop layer (X11 / XWayland), plus installer and notes. |
| `plasma-wallpaper/local.crimsoneye/` | KDE Plasma 6 wallpaper plugin that renders the HTML via QtWebEngine (behind the desktop icons). |
| `plasma-wallpaper/local.crimsoneye.lite/` | Ultra-light native QML/JS variant of the same eye - no WebEngine. |

## Quick start

### KDE Plasma 6 (recommended)

```bash
cp -r plasma-wallpaper/local.crimsoneye ~/.local/share/plasma/wallpapers/
```

Then: right-click the desktop -> *Configure Desktop and Wallpaper* -> choose
**Crimson Eye**.

For the lightweight native version, copy `local.crimsoneye.lite` instead and
choose **Crimson Eye Lite** (configurable columns / FPS / monochrome).

### Any X11 desktop

```bash
cd linux
bash install.sh
```

### Just look at it

Open `Crimson Eye.html` in any browser.

## Interactions

- move mouse - the eye follows you
- come close - pupil tightens; keep hovering - it squints, then turns lizard
- click - it flinches
- 4+ fast clicks - glitch storm
- leave it - it looks around, gets drowsy, dozes off
- `M` sound-blink on/off, `F` fullscreen, `G` glitch, `B` blink, `?` help

## Notes

- `Crimson Eye.html` is the optimized build: incremental canvas drawing and a
  tabulated lid pass cut desktop CPU by roughly 3x versus the naive redraw.
- The Plasma plugins need Plasma 6 (Qt 6). The `.lite` one additionally needs
  nothing beyond Qt Quick.
- The `linux/` host needs `python3-gi` and `webkit2gtk` (see `linux/README.txt`).
