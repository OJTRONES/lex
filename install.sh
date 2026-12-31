#!/usr/bin/env bash
# Lex desktop: install, add to app menu, launch.  Usage: bash install.sh
set -e
D="$(cd "$(dirname "$0")" && pwd)"
cd "$D"
if ! command -v node >/dev/null || ! command -v npm >/dev/null; then
  sudo apt update && sudo apt install -y nodejs npm
fi
dpkg -s build-essential python3 >/dev/null 2>&1 || sudo apt install -y build-essential python3
[ -d node_modules/electron ] || npm install
mkdir -p "$HOME/.local/bin" "$HOME/.local/share/applications"
cat > "$HOME/.local/bin/lex" <<L
#!/usr/bin/env bash
cd "$D" && exec ./node_modules/.bin/electron . --no-sandbox "\$@"
L
chmod +x "$HOME/.local/bin/lex"
cat > "$HOME/.local/share/applications/lex.desktop" <<L
[Desktop Entry]
Type=Application
Name=Lex
Comment=Voice HUD for Hermes
Exec=$HOME/.local/bin/lex
Icon=$D/icon.png
Terminal=false
Categories=Utility;
StartupWMClass=Lex
L
mkdir -p "$HOME/Desktop" && cp "$HOME/.local/share/applications/lex.desktop" "$HOME/Desktop/Lex.desktop" && chmod +x "$HOME/Desktop/Lex.desktop" || true
update-desktop-database "$HOME/.local/share/applications" 2>/dev/null || true
echo "Lex installed. Launch it from the app menu, the Desktop icon, or by typing: lex"
nohup "$HOME/.local/bin/lex" >/dev/null 2>&1 &
