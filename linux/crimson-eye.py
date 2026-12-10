#!/usr/bin/env python3
"""
Crimson Eye — interactive live wallpaper host for Linux (X11).

Opens "Crimson Eye.html" in a borderless WebKit window that sits on the
desktop layer (below all windows, on every workspace, no taskbar entry).
It polls the GLOBAL cursor position so the eye keeps following you even
when other windows cover the desktop. Clicks / hover go straight to the
page whenever the desktop is visible.

Deps (Debian/Ubuntu/Mint):  sudo apt install python3-gi gir1.2-webkit2-4.1
  (older distros: gir1.2-webkit2-4.0)
Arch:   sudo pacman -S python-gobject webkit2gtk-4.1
Fedora: sudo dnf install python3-gobject webkit2gtk4.1

Usage:  python3 crimson-eye.py [--fps 60] [--density 1.0] [--mic] [--monitor 0]
"""
import argparse, os, sys, pathlib

# Desktop-layer windows are an X11 concept; Wayland ignores the window
# type hints, so use XWayland when the session offers it. This has to happen
# before GTK/GDK are imported.
if os.environ.get("WAYLAND_DISPLAY") and os.environ.get("DISPLAY"):
    os.environ["GDK_BACKEND"] = "x11"

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
try:
    gi.require_version("WebKit2", "4.1")
except ValueError:
    gi.require_version("WebKit2", "4.0")
from gi.repository import Gtk, Gdk, GLib, WebKit2

HERE = pathlib.Path(__file__).resolve().parent
HTML = next((p for p in [HERE / "Crimson Eye.html", HERE.parent / "Crimson Eye.html"] if p.exists()), None)

ap = argparse.ArgumentParser()
ap.add_argument("--fps", type=int, default=60)
ap.add_argument("--density", type=float, default=1.0, help="0.5 = chunky glyphs, 2 = fine")
ap.add_argument("--mic", action="store_true", help="blink on sound (asks mic permission)")
ap.add_argument("--monitor", type=int, default=0)
ap.add_argument("--window", action="store_true", help="run as a normal window (testing)")
args = ap.parse_args()

if HTML is None:
    sys.exit("Crimson Eye.html not found next to this script.")

if os.environ.get("WAYLAND_DISPLAY"):
    print("[crimson-eye] Wayland session: running through XWayland so the desktop "
          "window hints apply.")

class Wallpaper(Gtk.Window):
    def __init__(self):
        super().__init__(title="Crimson Eye")
        disp = Gdk.Display.get_default()
        mon = disp.get_monitor(min(args.monitor, disp.get_n_monitors() - 1))
        self.geo = mon.get_geometry()
        self.set_default_size(self.geo.width, self.geo.height)
        self.move(self.geo.x, self.geo.y)
        if not args.window:
            self.set_type_hint(Gdk.WindowTypeHint.DESKTOP)
            self.set_decorated(False)
            self.set_skip_taskbar_hint(True)
            self.set_skip_pager_hint(True)
            self.set_keep_below(True)
            self.stick()
        self.set_accept_focus(True)

        settings = WebKit2.Settings()
        settings.set_enable_webgl(False)
        settings.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.ALWAYS)
        settings.set_allow_file_access_from_file_urls(True)
        settings.set_enable_media_stream(True)
        self.view = WebKit2.WebView.new_with_settings(settings)
        self.view.set_background_color(Gdk.RGBA(0.02, 0.02, 0.02, 1))
        self.view.connect("permission-request", lambda v, req: (req.allow(), True)[1])
        q = f"?fps={args.fps}&density={args.density}" + ("&mic=1" if args.mic else "")
        self.view.load_uri(HTML.as_uri() + q)
        self.add(self.view)

        self.seat = disp.get_default_seat()
        self.last = None
        GLib.timeout_add(16, self.poll_cursor)
        self.connect("destroy", Gtk.main_quit)

    def poll_cursor(self):
        try:
            _, x, y = self.seat.get_pointer().get_position()
        except Exception:
            return True
        lx, ly = x - self.geo.x, y - self.geo.y
        if (lx, ly) != self.last:
            self.last = (lx, ly)
            self.view.run_javascript(f"window.__eyePointer&&window.__eyePointer({lx},{ly})", None, None, None)
        return True

w = Wallpaper()
w.show_all()
Gtk.main()
