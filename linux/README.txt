CRIMSON EYE — interactive ASCII live wallpaper for Linux
=========================================================

QUICK START
  cd linux && bash install.sh          (installs deps + autostart + launches)
  or just test it:  python3 linux/crimson-eye.py --window

OPTIONS
  --fps 30           lower = less CPU (1024x768 runs fine at 60)
  --density 1.4      finer glyphs (0.5 chunky ... 2.0 very fine)
  --mic              eye blinks at sounds you make
  --monitor 1        pick a monitor

INTERACTIONS
  move mouse ...... eye follows cursor (even over other windows)
  come close ...... pupil tightens
  hover on eye .... it squints
  click ........... it flinches
  4+ fast clicks .. glitch storm
  leave it ........ looks around, gets drowsy after 40s, dozes off
  keys (when the desktop is focused): M sound  G glitch  B blink  F fullscreen  ? help

NOTES
  * Resolution independent — auto-scales to any size (1024x768 -> 4K).
  * If your desktop icons (nautilus/nemo/xfdesktop) sit on top and eat clicks,
    disable desktop icons, or use the eye with tracking only.
  * Stop it:  pkill -f crimson-eye.py
  * Uninstall: rm -r ~/.local/share/crimson-eye ~/.config/autostart/crimson-eye.desktop
  * Alternative: load "Crimson Eye.html" in Hidamari / Komorebi / KDE "HTML wallpaper" plugin.
