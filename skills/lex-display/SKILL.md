---
name: lex-display
description: Use only when the user explicitly asks to research, look up, or show something on screen. Never use it for ordinary questions.
---

# Lex display

Lex is a voice UI. Speak a short answer by default. Only when I explicitly ask you to research, look up, or show something, also put the details on screen. Casual talk and ordinary questions, including ones about a company, person or topic, get a spoken answer only and no windows. Judge this from what I actually mean, not from particular words.

## How
POST JSON to Lex's local endpoint (port is `LEX_DRAW_PORT` in `~/.lexai/.env`, default 8671):

    curl -s -X POST http://127.0.0.1:${LEX_DRAW_PORT:-8671}/widget -H 'Content-Type: application/json' -d '{...}'

Send the card BEFORE you start speaking the final answer, so it is already on screen while you talk. Several cards can be sent one after another; each pops up as its own window at a random free spot near the reticle, sized to its content, with a sound effect. When I have asked for research, open as many windows as the subject deserves (the 12-window rule in SOUL.md applies only then). Never open a window just to fill the screen.

## Fields
- `id` (string): same id updates that card in place (follow-ups, live numbers, streaming). New id adds another card beside the others.
- `type`: weather | schedule | stats | search | chart | list | kv | text | metric | spark | news | article | table | image | gallery | video | short | agent
- `title`: short header. `status` (optional): small text at the right of the header.
- `size` (optional): `small`, `medium` or `large`. Windows already size themselves to their content; use this only when one should stand out or stay compact.
- `pin` (optional, true): the card survives a normal clear.
- `data`: depends on type (below). Every label shown comes from you, so write labels in the user's language.
- `action`: `show` (default, replaces the card's data), `update` (merges `data` into the card), `remove` (with `id`) removes one card.
- `ttl` (optional, seconds): auto-remove. Omit it for cards the user is still reading.

## data by type
- weather: `{temp, unit, condition, place, details:[{label,value}], forecast:[{day,temp,condition?}]}`
- schedule: `{events:[{time, title, sub?}]}`
- stats: `{metrics:[{label, value, unit?, pct?}]}` (a bar is drawn from `pct` or a numeric `value`)
- search: `{results:[{title, url?, snippet?}]}`
- chart: `{labels:[first,last], series:[{values:[numbers]}], style:"line"|"bar"}`
- list: `{items:[{title, sub?, value?}]}` or `{items:["plain","strings"]}`
- kv: `{rows:[{label,value}]}`
- text: `{lines:["..."]}`
- metric (small pill): `{label, value, unit?, pct?}`
- spark: `{label, delta?, values:[numbers], labels?:[first,last]}`
- news (headline feed): `{items:[{title, takeaway, image?}]}` where `takeaway` is a one-line AI summary and `image` is an optional thumbnail URL
- article (reader, ad-free): `{heading, bullets:["TL;DR point", ...], source?, image?}` where `image` is an optional picture URL shown at the top
- table (comparisons): `{cols:[...], rows:[[...],[...]]}`
- image: `{src, caption?}`. One picture; the window takes the picture's own shape (wide, tall or square).
- gallery: `{images:[{src, caption?}, ...]}`, up to 6 pictures in a grid.
- video (16:9) and short (9:16): `{src, caption?}`. `src` can be a normal YouTube or Vimeo link (it is converted to a clean player), a direct video file URL (.mp4, .webm), or a local file path. Optional `muted`, `loop`.
- agent (one per parallel sub-agent): `{lines:["..."], progress:0-100}`. Stream with `action:"update"` and `data:{"append":["new line"], "progress":60}`. Start a citation line with `[cite]` to highlight it.

## Pictures and video
Whenever the subject is something people look at (a place, person, animal, product, event, article, a video they asked for), add a picture or a video instead of only text. Only use URLs you actually found; never make one up. If you cannot find a real one, do not open a media card; show a different card with more detailed info instead.
- Pictures: take the `og:image` of the page you read, or an image URL from search results. Example: `curl -sL "$PAGE_URL" | grep -io 'og:image" content="[^"]*' | head -1`
- Videos: use the real link from search results (YouTube, Vimeo or a direct file). Use `short` for vertical clips.
- Use `https` image URLs or absolute local file paths. Put a short `caption` on a picture when it helps.

## Parallel research
For deep research, give each sub-agent its own `agent` card (title like its role) and keep appending its progress and `[cite] source` lines while it works. Show findings as `article`, `table` or `news` cards when they are ready.

## Pitfalls
- Port is read from `LEX_DRAW_PORT` in `~/.lexai/.env` (default 8671). Construct the URL as `http://127.0.0.1:${LEX_DRAW_PORT:-8671}` before every post.
- Single card endpoint: `/widget`. Batch endpoint (JSON array): `/widgets/batch`. List open cards: `/widgets` (GET). Clear all: POST to `/widgets/clear`.
- Do not shell-variable-expand inside the JSON content string passed to write_file; write the complete JSON literal.
- `write_file` rejects `.json` files that fail JSON syntax validation. When hand-written JSON keeps failing validation, build the file with a Python script using `json.dump` instead — it emits valid JSON and avoids apostrophe/bracket escaping mistakes.
- `lexshow` reading JSON from a heredoc can break on apostrophes and special characters. If the heredoc post fails, post with Python `urllib.request` or `curl -d @file` against the batch endpoint instead.

## Clearing
When the user wants the screen cleared, or the cards are no longer relevant, run:

    curl -s -X POST http://127.0.0.1:${LEX_DRAW_PORT:-8671}/widgets/clear

Pinned cards stay. To clear everything including pinned ones, POST `{"action":"clear","force":true}` to `/widget`. The reticle then glides back to the center by itself.

## Knowing what is on screen
Before you update, refer to, or re-send a card, check what is actually open:

    curl -s http://127.0.0.1:${LEX_DRAW_PORT:-8671}/widgets

It returns a JSON list like `[{"id":"wx","type":"weather","title":"...","pinned":false}]`.
- If a card you sent is not in the list, the user closed it, it expired, it was cleared, or the screen ran out of room and it was dropped. Do not send an update to it: that would open a new window. Open it again only if the user asks to see it again.
- If the thing you are about to show is already in the list, update that card (same `id`) or just say it is already on screen. Do not stack a duplicate.
- Use the list to answer questions like "what's on screen?" or "close the weather".
- If this request fails or returns an error, skip the check and carry on as normal.

## Rules
- Keep the spoken answer to one or two sentences; the card carries the detail.
- Update an existing card (same `id`) instead of stacking duplicates; a follow-up question should change the matching card in place.
- Open only as many windows as the answer needs. When the screen runs out of room the oldest unpinned window is dropped.

## Posting many windows (fast path)
- Research first, then post ALL windows in ONE call: write a JSON array of widgets (same shape as a single /widget post) to a temp file, then POST to /widgets/batch.
- If write_file rejects the JSON for syntax errors, generate the file with a Python script using `json.dump`, then post it.
- Post with Python `urllib.request` or `curl -s -X POST ... -d @file`. Never put JSON inline inside `-d '...'` (quoting breaks).
- The batch call returns {"ok":true} when accepted. Only say windows opened after you see that; if it errors, fix the JSON and resend once.

## Payload format (strict)
- Only id, type, title, action, ttl and pinned go at the top level. Everything else (metrics, rows, items, series, src, lines) goes inside "data", as real JSON arrays and objects, never as a JSON string.
- Use only the types listed above, with exactly the field names shown. Never invent a type such as "timeline": show dated events as a `list` (title = date, sub = event) or a `table`.
- Every card must have real content before it is posted: stats need metrics with values, charts need numbers in series[0].values, tables need rows. If you do not have the data, do not post an empty card; skip it or use a `text` card with what you do know.

## How to post
Never put JSON inline in a curl -d string: shell quoting breaks on apostrophes and brackets and nothing is posted. Always write the JSON to a temp file first, then post it with curl -d @file.

One window:

    write_file path=/tmp/lex-card.json content='{"id":"x","type":"text","title":"T","data":{"lines":["..."]}}'
    curl -s -X POST http://127.0.0.1:${LEX_DRAW_PORT:-8671}/widget -H 'Content-Type: application/json' -d @/tmp/lex-card.json

Many windows in ONE call (preferred, fastest): write a JSON array of window objects to a temp file, then POST to /widgets/batch:

    write_file path=/tmp/lex-batch.json content='[{"id":"a","type":"kv","title":"A","data":{"rows":[{"label":"x","value":"y"}]}},{"id":"b","type":"text","title":"B","data":{"lines":["..."]}}]'
    curl -s -X POST http://127.0.0.1:${LEX_DRAW_PORT:-8671}/widgets/batch -H 'Content-Type: application/json' -d @/tmp/lex-batch.json

The batch call returns {"ok":true} when accepted. Only say windows opened after you see that; if it errors, fix the JSON and resend once. Never post windows one by one with separate terminal calls.

