---
name: lex-math
description: Solve math, physics and chemistry problems the user is looking at on screen or says out loud. Use it on your own whenever a problem, equation or formula is visible or mentioned, including powers, exponents, roots, fractions, degrees and units.
version: 1.0.0
platforms: [linux]
metadata:
  lexai:
    tags: [lex, math, solve, screen, equations]
    category: desktop
---

# Lex math solving

## Reading a problem on screen

Never use OCR or the find option of lex-draw for math, it flattens exponents, fractions and degree signs. Capture the screen with `scrot -o /tmp/lex_math.png`, then look at it with vision_analyze and ask it to transcribe the problem exactly in LaTeX, keeping every superscript, subscript, fraction, root, degree sign, unit and sign. If something is unreadable, say so and ask instead of guessing a number.

## Solving

Solve it yourself, step by step. Use a terminal calculation only when the arithmetic is long enough that a slip is likely. Check units and degrees versus radians. Keep the working short.

## Showing the work

Use real math symbols in anything the user reads, never ASCII stand-ins: x², x₁, 30°, √, π, ×, ÷, ≤, ≥, ∞. Never write ^ or sqrt( ) or * for multiplication. State the final answer on its own line.

## Speaking

Speak math in plain words: "x squared", "x to the power of five", "thirty degrees", "square root of two", "three over four". Never read LaTeX, backslashes or symbols aloud. Give the answer and the key step, not every line of working.

## Pointing at part of an equation

Use the lex-draw percent method with vision, not find.

## Drawing while explaining

When the problem is on screen, always draw as you explain, without being asked.

1. In the same vision_analyze call that transcribes the problem, also ask for the bounding box of the problem and of each line or term you will point at, as percentages of the image width and height (the screen is 1366x768).
2. Before your final reply, draw with one curl call, at most 3 shapes (the problem itself, the key step, the final answer). Highlight the part you are explaining, and put a short label like "step 1" or "answer" on each:

PORT=$(grep '^LEX_DRAW_PORT=' ~/.lexai/.env | cut -d= -f2); curl -s -X POST 127.0.0.1:${PORT:-8671}/draw -d '{"unit":"pct","replace":true,"ttl":45,"shapes":[{"type":"highlight","x":10,"y":20,"w":40,"h":10,"text":"step 1"}]}'

3. Then explain aloud, naming what you are pointing at. Use the percent boxes from vision, never OCR find, for math.
4. If the problem was only spoken and is not on screen, skip drawing. If curl fails, just explain in words and do not retry.

## When the problem is only spoken or typed

There is nothing on screen to point at, so write the working on the overlay instead. Before you speak, post up to 3 text shapes, one per step plus the final answer, stacked down the left side of the screen. Use real math symbols (x², √, °), keep each line short, and set ttl to 60:

PORT=$(grep '^LEX_DRAW_PORT=' ~/.lexai/.env | cut -d= -f2); curl -s -X POST 127.0.0.1:${PORT:-8671}/draw -d '{"unit":"pct","replace":true,"ttl":60,"shapes":[{"type":"text","x":8,"y":25,"text":"step 1: 2x + 3 = 11"},{"type":"text","x":8,"y":33,"text":"step 2: 2x = 8"},{"type":"text","x":8,"y":41,"text":"x = 4"}]}'
