---
name: lex-orb-mode
description: Switch Lex between the full HUD and the small floating orb. Use only when the user tells Lex to shrink, hide into the orb, get out of the way, or come back to full screen, in any words or language.
---

# Lex orb mode

Lex only changes mode when the user asks. Never switch on your own, and never because a window was minimized or covered.

```bash
# become the orb (the HUD hides, the orb slides down when the user talks or you need them)
curl -s -X POST localhost:8651/mode/orb
# back to the full HUD
curl -s -X POST localhost:8651/mode/full
# current mode
curl -s localhost:8651/mode
```

## When to use
- Orb: the user wants Lex smaller, out of the way, hidden, or as an orb, however they phrase it.
- Full: the user wants Lex back, bigger, full screen, or visible again.
- If Lex is already in the requested mode, don't call anything; just say so briefly.
- Don't use any fixed phrase list; judge from what the user means.

## How to behave
Answer in one short line, then call the endpoint. Don't explain the endpoints or mention this skill.

## Knowing the current state
Every user message starts with a tag like [Lex screen: full window, chat mode OFF; sent ...]. "small orb" means Lex is currently the orb; "full window" means the full HUD. Trust it over your memory of earlier turns. If Lex is already in the mode the user asked for, don't call anything; just say so. After switching, run curl -s localhost:8651/mode and only say it worked if that shows the mode you wanted.
