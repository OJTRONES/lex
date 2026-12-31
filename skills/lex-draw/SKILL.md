---
name: lex-draw
description: Draw boxes, arrows, circles, highlights and text labels on the user's screen through Lex's overlay. Use it on your own whenever pointing at something on screen makes an explanation clearer (the user asks what something on screen is, how to do something in an app, or to look at a part of the screen). Skip it for chat that has nothing to do with the screen.
version: 1.0.0
platforms: [linux]
metadata:
  lexai:
    tags: [lex, overlay, screen, annotate, draw, highlight]
    category: desktop
    related_skills: [computer-use]
---

# Lex screen drawing

Lex runs a small overlay that draws on top of the user's screen. It is click-through, so it never blocks the user. You call it with curl through the terminal tool.

## When to draw (decide this yourself)

Draw when pointing at one specific thing on screen makes your answer clearer:
- The user asks what something on screen is, or to explain part of what they are looking at.
- The user asks where a button, menu, field or line is.
- You are walking the user through steps in an app and the next target is on screen.

Do NOT draw for general questions, small talk, or when the answer does not depend on a spot on the screen. If drawing would not help, just answer. Never draw to decorate.

## Highlighting text (use this first, it is exact and fast)

If the target is text on screen (a word, phrase, label, menu item, button name, line of a formula), do NOT capture the screen or use vision. Send the text itself and Lex finds it with OCR:

    PORT=$(grep '^LEX_DRAW_PORT=' ~/.lexai/.env | cut -d= -f2); curl -s -X POST 127.0.0.1:${PORT:-8671}/draw -d '{"find":"mitochondria","text":"this one"}'

- Write the text exactly as it appears on screen, 1 to 6 words. One call per phrase.
- The reply is {"ok":true,"found":N}. If found is 0 (not text, or OCR missed it), use the vision method below instead.
- Add "fresh":true only if the screen changed in the last few seconds (a video moved on, a page just loaded).

## How to find coordinates (only for non-text targets, or when find returned 0)

1. Capture the screen with the terminal tool: `scrot -o /tmp/lex_screen.png`. Do not use computer_use or get_desktop_state, they do not work on this machine.
2. Look at /tmp/lex_screen.png with vision_analyze. Ask for the target's bounding box as percentages of the image width and height (the screen is 1366x768). Describe what is actually visible at that spot and say when unsure, do not guess app names.
3. Use unit "pct". A slightly generous box is better than a tight one.

## How to draw

Find the port: LEX_DRAW_PORT in ~/.lexai/.env (default 8671).

```
PORT=$(grep '^LEX_DRAW_PORT=' ~/.lexai/.env | cut -d= -f2); PORT=${PORT:-8671}
curl -s -X POST 127.0.0.1:$PORT/draw -d '{"unit":"pct","replace":true,"shapes":[{"type":"box","x":30,"y":30,"w":40,"h":20,"text":"this formula"}]}'
```

Shape types (all coordinates in percent when unit is "pct"):
- box: x, y, w, h (outline)
- highlight: x, y, w, h (translucent filled area)
- circle: x, y, r
- arrow: x, y, x2, y2 (arrowhead at x2, y2)
- line: x, y, x2, y2
- text: x, y

Optional on every shape: text (a short label, a few words), color (hex, default yellow). Top-level options: replace (true wipes older marks first), ttl (seconds before the marks fade, default 15).

Clear early with:

```
PORT=$(grep '^LEX_DRAW_PORT=' ~/.lexai/.env | cut -d= -f2); curl -s -X POST 127.0.0.1:${PORT:-8671}/clear
```

## Rules

- Keep it light: at most 3 shapes per call, short labels. The machine is old.
- Use replace true so marks from an earlier answer do not pile up.
- Draw while you explain, not instead of explaining. Say what you are pointing at.
- Clear the marks when the topic changes or the user says to remove them.
- If curl fails (no connection), Lex is not running its overlay. Just explain in words and do not retry in a loop.
