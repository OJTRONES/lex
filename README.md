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

## Warning
Lex can run commands and control windows. It keeps a local event log that may include what you say.
Speech, screenshots and window titles may be sent to the AI services you configure.

## Credits
Orb adapted from VoiceOrbs (MIT). Font: Caveat (SIL OFL).
