#!/usr/bin/env bash
# Crimson Eye — one-shot installer (X11 desktops: XFCE, MATE, Cinnamon, LXQt, i3, Openbox, KDE-X11, GNOME-Xorg)
set -e
DIR="$HOME/.local/share/crimson-eye"
SRC="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$DIR" "$HOME/.config/autostart"
cp "$SRC/crimson-eye.py" "$DIR/"
cp "$SRC/../Crimson Eye.html" "$DIR/" 2>/dev/null || cp "$SRC/Crimson Eye.html" "$DIR/"
chmod +x "$DIR/crimson-eye.py"

if command -v apt >/dev/null; then
  sudo apt install -y python3-gi gir1.2-webkit2-4.1 || sudo apt install -y python3-gi gir1.2-webkit2-4.0
elif command -v pacman >/dev/null; then sudo pacman -S --needed python-gobject webkit2gtk-4.1
elif command -v dnf >/dev/null; then sudo dnf install -y python3-gobject webkit2gtk4.1
fi

cat > "$HOME/.config/autostart/crimson-eye.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Crimson Eye wallpaper
Exec=python3 $DIR/crimson-eye.py --fps 60
X-GNOME-Autostart-enabled=true
EOF

echo "Installed. Starting now (it will also start on every login)."
nohup python3 "$DIR/crimson-eye.py" >/dev/null 2>&1 &
