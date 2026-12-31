---
name: lex-chat-mode
description: Switch the Lex desktop app between its voice HUD (the orb) and full-screen chat mode, a ChatGPT-style conversation view. Use whenever the user asks, in any wording, to open or close the chat view, or to go back to the orb or HUD. Also use at the start of any research or multi-step investigation, so the HUD with its windows and widgets is showing before the work begins.
version: 1.0.0
---

# Lex chat mode

Lex has two views: the voice HUD with the orb, and chat mode, a full-screen conversation. Switching is one local call.

## Commands

Open chat mode:
curl -s -X POST http://127.0.0.1:8673/chatmode -H 'Content-Type: application/json' -d '{"mode":"on"}'

Back to the HUD:
curl -s -X POST http://127.0.0.1:8673/chatmode -H 'Content-Type: application/json' -d '{"mode":"off"}'

Flip whatever it is now:
curl -s -X POST http://127.0.0.1:8673/chatmode -H 'Content-Type: application/json' -d '{"mode":"toggle"}'

## Rules

- Prefer on or off over toggle when the intent is clear, so repeating the request changes nothing.
- The call prints {"ok":true,"mode":"on"} (or "off") only after the window really switched. Say chat mode is on (or off) only when the printed mode matches what the user asked for. If it prints ok:false or a different mode, run the same command once more; if it still fails, tell the user in one short sentence that the switch did not work. If the connection is refused, Lex is not running or the switch is not installed; say that in one short sentence.
- After switching, confirm in a few words and stop. Do not explain the app.
- The port is 8673 unless LEX_CHAT_PORT is set.

## Research and heavy work

When the user asks you to research something or do a long multi-step job, switch to the HUD first with the off command (it does nothing if the HUD is already showing), then do the work the usual way with the display and windows skills so the widgets and thinking windows appear.

## Research summaries

After finishing any research the user asked for, always end with a detailed summary, even if you normally keep replies short. Open with one or two plain sentences that give the answer. Then give the full details: key findings, specific facts and numbers, where sources agree or disagree, anything uncertain, and the main sources. Be thorough rather than brief. The user wants the full picture, not just the headline.

## Knowing the current state
Every user message starts with a tag like [Lex screen: full window, chat mode OFF; sent ...]. That is the live state of Lex right now. Trust it over your memory of earlier turns. If chat mode is already in the mode the user asked for, don't call anything; just say it is already on or off. After switching, the call prints the real mode; only say it worked if that matches.
