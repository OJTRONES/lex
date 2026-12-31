# Lex (beta)
**Talk to your Linux PC. It talks back, shows you things and gets stuff done.**

A voice-first desktop assistant with a holographic HUD, for X11.

## Features
### Voice
- Hold Right Ctrl to talk, from anywhere on the desktop
- Spoken replies with Fish Audio
- Steer or stop a running task, and approve actions by voice

### Visuals
- Animated HUD, orb mode and a live thinking display
- Popup windows for weather, search, charts, pictures, video and more
- Full-screen chat mode

### Screen help (experimental)
- Circle to search: hold Right Alt + Right Ctrl and circle anything
- Draws, highlights and teaches on a whiteboard over your screen

### Control
- Move, resize, snap, minimize and close desktop windows
- Play YouTube songs and videos
- Runs tasks through Hermes tools, including from Telegram if you set it up

### Awareness
- Knows the time, its recent history and your open windows
- Checks its own health
- Startup briefing if you ask for one, and a setup box for missing keys

## Built on Hermes Agent
Lex runs on [Hermes Agent](https://github.com/NousResearch/hermes-agent) by Nous Research (MIT).
Hermes provides the agent, tools, memory and skill system. Lex adds the desktop app, voice, visuals and its own skills.

## Install
Developer preview. `bash install.sh` installs the desktop app only (Electron runs with --no-sandbox).
Hermes, the Python venv and the skills need manual setup.

## Requirements
- Linux with X11 (built and used on LXQt with Openbox)
- Node.js, npm, Python 3 and Hermes Agent
- A Python venv at `~/.lex/venv` for the voice and input helpers
- `scrot`, `xprop` and `tesseract` for the screen features
- API keys for your model, OpenRouter and Fish Audio

## Things to try
- "What's the weather this week?"
- "Research this and show me what you find."
- "Play a song on YouTube."
- "Move this window to the left."
- Circle something and ask "What is this?"

## Settings
Set these in `~/.lexai/.env`:

| Setting | What it changes |
| --- | --- |
| `LEX_FISH_VOICE` | Voice used for replies |
| `LEX_ORB_SIZE` | Size of the orb |
| `LEX_PILL_WIDTH` | Width of the thinking pill |
| `LEX_AUTO_ORB` | `0` stops Lex turning into the orb by itself |
| `LEX_DRAW_PORT` | Port for drawing and widgets |
| `LEX_CONTROL_PORT` | Port for orb and full-screen control |

## Known issues
- Explaining with drawings can be slow
- Highlights and circle selection can miss
- Speed depends a lot on the model you pick
- Only tested on one machine so far

## Troubleshooting
- Recent events: `tail -n 20 ~/.lexai/lex-events.log`
- Health check: `python3 ~/.lexai/skills/lex-awareness/aware.py`

## Roadmap
- One-step installer
- Privacy switch for the event log
- Testing on more desktops

## Feedback
Found a bug? Open an issue with your distro, desktop and what happened. Remove any keys or private text first.

## Warning
Lex can run commands and control windows. It keeps a local event log that may include what you say.
Speech, screenshots and window titles may be sent to the AI services you configure.

## Credits
Orb adapted from VoiceOrbs (MIT). Font: Caveat (SIL OFL).
