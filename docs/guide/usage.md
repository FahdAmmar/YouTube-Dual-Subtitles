# DUAL_SUB — Usage

[← Back to the README](../../README.md)

## Usage

### Basic workflow

1. **Open a video** — paste a YouTube or Vimeo URL, or pick a local video file.
2. **Add subtitles** — drop `.srt`, `.vtt`, `.ass` files, paste subtitle text, or drop one **bilingual** file (two lines per cue are split into both tracks automatically).
3. **Assign a language per track** — each file row has a language selector; explicit picks always win over auto-detection.
4. **Sync if needed** — nudge offsets in small steps, or use two-point sync for drifting subtitles.
5. **Watch and learn** — click any word on or next to the video to see its meaning, save it with context, and review it later with spaced repetition.

### Keyboard shortcuts

| Key | Action | Key | Action |
|---|---|---|---|
| `Space` | Play / pause | `T` | Toggle reading mode |
| `←` / `→` | Previous / next line | `S` | Toggle shadowing mode |
| `↑` / `↓` | Volume | `R` | Reveal translation (recall mode) |
| `C` / `X` / `Z` | Faster / slower / reset speed | `B` | Bookmark the current line |
| `F` | Fullscreen | `/` | Focus transcript search |
| `0` / `1` / `2` / `3` | Restart line / repeat 2× / 3× / 4× | `?` | Show the shortcuts panel |

**Vocabulary review keys** (while the review is open, the video shortcuts above are off): `Space` or `Enter` reveals the answer; `1` *didn't remember*, `2` *remembered*, `3` *easy*. The Arabic-Indic digits `١ ٢ ٣` work too.

### If a YouTube video does not play

The player shows what YouTube reported, with its error code:

| Code | Meaning | What to try |
|---|---|---|
| `2` | YouTube rejected the video ID or the player settings | Check the link |
| `5` | The HTML5 player hit a playback error | Try again in a moment |
| `100` | The video was removed or is private | Use another video |
| `101`, `150` | The owner does not allow playback outside YouTube | Use another video |
| `153` | YouTube could not identify the page showing the video (no Referer) | Open the app from its web address, not a saved file, and check that no browser setting or extension blocks the referrer |

If the player itself cannot load, the message points to the connection instead (an ad blocker or a firewall blocking `youtube.com` causes this).

> [!NOTE]
> The app **does not fetch captions itself** — with no server involved it cannot download YouTube captions. Bring your own subtitle files (for example, YouTube auto-captions exported as `.vtt` are ideal because they carry real per-word timings).
