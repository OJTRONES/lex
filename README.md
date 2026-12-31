# Lex (beta)
A voice-first desktop assistant for Linux (X11).

## Built on Hermes Agent
Lex runs on [Hermes Agent](https://github.com/NousResearch/hermes-agent) by Nous Research (MIT).
Hermes provides the agent: models, tools, memory and skill system.
Lex adds the desktop app, voice interface, visuals and its own skills.

## Status
Developer preview. `bash install.sh` installs the desktop app only (Electron runs with --no-sandbox). Hermes, the Python venv and the skills need manual setup.
Needs Hermes Agent, Node/Electron, Python and API keys.
Drawing, circle-to-search and window control are experimental.

## Warning
Lex can run commands and control windows. It keeps a local event log that may include what you say.
Speech, screenshots and window titles may be sent to the AI services you configure.

## Credits
Orb adapted from VoiceOrbs (MIT). Font: Caveat (SIL OFL).
