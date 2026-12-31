# Lex (beta)
**Talk to your Linux PC. It talks back, shows you things and gets stuff done.**

A voice-first desktop assistant with a holographic HUD, for X11.

![Lex in action](docs/lex-hud.png)

## Features
### Voice
- Hold Right Ctrl to talk, from anywhere on the desktop
- Spoken replies with Fish Audio
- Steer or stop a running task, and approve actions by voice

### Interface
- Holographic HUD with animated effects and a live thinking display
- Floating orb mode and full-screen chat mode, switched by voice
- A notch at the top of the screen (turn off with `LEX_NOTCH=0`)
- Popup windows for research, with charts, lists, pictures and video

### Screen help (experimental)
- Circle to search: hold Right Alt + Right Ctrl and circle anything
- Draws boxes, arrows, highlights and labels on your screen, using OCR to find text
- Solves math, physics and chemistry problems on a whiteboard
- Sketches diagrams such as cells, a water drop or a tree

### Music and video
- Plays YouTube songs and videos, with an iPod-style player and a library
- Pause, resume, seek, restart, mute and change volume by voice

### Desktop control
- Move, snap, tile, shake, minimize, maximize and close your windows

### Awareness
- Knows the time, its recent history, time away and your open windows
- Checks its own health and can give a startup briefing

### Settings panel (powered by Hermes)
- Models, backup models, saved logins and secret sources
- Tools, skills, plugins, MCP servers and memory providers
- Messaging (Telegram, Discord, Slack, WhatsApp) and scheduled jobs
- Voice output, browser mode, command runner and safety approvals
- Update, backup, health check and command console

### More
- Type to Lex as well as talk, with file attachments
- Starts Hermes by itself if it is off
- Keeps one conversation per day and welcomes you back when you reopen it
- Reasoning stays viewable in chat mode
- Weather, schedule, stats, search, chart, list and table windows
- Sound and scan-in animations when windows open
- Playful window moves such as shake and dodge
- Local event log so Lex can tell you when it was started or closed
- First-run setup box for missing API keys
- Local servers block requests from other websites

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
