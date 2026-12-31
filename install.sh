#!/usr/bin/env bash
# Lex installer for Debian/Ubuntu (X11). Usage: bash install.sh
set -e
D="$(cd "$(dirname "$0")" && pwd)"; cd "$D"
H="$HOME/.lexai"; BIN="$HOME/.local/bin"
export PATH="$BIN:$PATH"
sudo apt update
sudo apt install -y curl git build-essential python3 python3-venv python3-dev \
  scrot x11-utils tesseract-ocr pulseaudio-utils
command -v npm >/dev/null || sudo apt install -y nodejs npm
mkdir -p "$BIN" "$H/skills"
if ! command -v lexai >/dev/null; then
  curl -fsSL https://hermes-agent.nousresearch.com/install.sh |
    bash -s -- --hermes-home "$H" --non-interactive
  printf '#!/usr/bin/env bash\nHERMES_HOME="%s" exec hermes "$@"\n' "$H" > "$BIN/lexai"
  chmod +x "$BIN/lexai"
fi
python3 -m venv "$HOME/.lex/venv"
"$HOME/.lex/venv/bin/pip" install faster-whisper==1.2.1 av==16.1.0 evdev python-xlib Pillow
cp -rn skills/. "$H/skills/"
touch "$H/.env"; chmod 600 "$H/.env"
add(){ grep -q "^$1=" "$H/.env" || printf '\n%s=%s\n' "$1" "$2" >> "$H/.env"; }
add API_SERVER_ENABLED true
add API_SERVER_KEY "$(python3 -c 'import secrets;print(secrets.token_hex(24))')"
add LEX_HERMES_START '"lexai gateway run"'
npm install
sudo usermod -aG input "$USER"
cat > "$BIN/lex" <<L
#!/usr/bin/env bash
export PATH="$BIN:\$PATH"
cd "$D" && exec ./node_modules/.bin/electron . --no-sandbox "\$@"
L
chmod +x "$BIN/lex"
mkdir -p "$HOME/.local/share/applications"
cat > "$HOME/.local/share/applications/lex.desktop" <<L
[Desktop Entry]
Type=Application
Name=Lex
Exec=$BIN/lex
Icon=$D/icon.png
Terminal=false
Categories=Utility;
L
echo "Done. Log out and back in, then run: lex"
