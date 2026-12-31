---
name: lex-player
description: Control the song or video that is currently playing in Lex: pause, resume, skip forward or back by some seconds, restart, jump to a time, change volume, mute, or close the player. Use whenever the user's intent is about the playback that is already on screen, whatever words they use. Starting a new song is a different job and is done with lexmusic.
---

# Lex player

Run these in the terminal. They act on the music window instantly and need no search or download.

```
lexplayer pause | play | toggle | restart | mute | unmute
lexplayer forward 20        # skip ahead 20 seconds (any number)
lexplayer back 10           # go back 10 seconds
lexplayer goto 90           # jump to 1:30
lexplayer volume 40         # 0 to 100
lexplayer close             # close the music window
```

- Work out the intent and the number from what the user said, in any phrasing or language. "A bit forward" with no number means 10 seconds.
- Closing the song means `lexplayer close`. That removes the music window.
- Use `lexplayer`, not a new search, for anything about the song that is already playing. Only start a new song (with `lexmusic`) if they ask for a different one.
- For a video that is not the music window, add `--id <widget id>`.
- Reply with one short line. The change itself is the answer.
