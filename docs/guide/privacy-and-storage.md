# DUAL_SUB — Privacy and data storage

[← Back to the README](../../README.md)

## Privacy and Data Storage

| Aspect | Details |
|---|---|
| **No backend** | No server, database, login, or analytics. Local videos and subtitle files are processed in the browser and never uploaded. |
| **One outbound feature** | Clicking a word sends *that word only* to Wiktionary and MyMemory. Disabled via **Settings → Privacy**; results are cached on-device. |
| **Content Security Policy** | Generated at build time: scripts self-only (the inline theme and language script is allowed by hash, not `unsafe-inline`), network only to the dictionary services, embeds only YouTube/Vimeo. The real-Chrome e2e check fails the build on any violation. |
| **Untrusted input** | Subtitle text renders through React (no raw HTML path); exports guard against spreadsheet formula injection; stored data is validated and falls back to defaults on read. |
| **Embeds** | YouTube plays through the official IFrame Player API from `www.youtube.com`, so YouTube may set its own cookies once a video loads (the privacy-enhanced `youtube-nocookie.com` host is not used, although the CSP still allows it). The `Referrer-Policy` is `strict-origin-when-cross-origin`: YouTube refuses to play a video when it cannot identify the page embedding it (error 153), so `no-referrer` must never be used. |

Where data lives:

| Data | Storage |
|---|---|
| Settings, theme, interface language, volume and mute, watch history, sync offsets, vocabulary, bookmarks, learning stats | `localStorage` |
| Subtitle files saved with watch history | `IndexedDB` |
| Word lookup cache (not included in backups) | `localStorage` |
| Full backup/restore | Single JSON export file |

Keeping your data safe:

| Situation | What the app does |
|---|---|
| Many saved words | The vocabulary is never trimmed behind your back. A safety ceiling of 3,000 words refuses the new word with a message instead of deleting an old one; long lists are shown 100 cards at a time with a **Show more** button. |
| The browser refuses to store a change (quota full or storage blocked) | A notice says the last change was not saved, instead of the app behaving as if it were. |
| Damaged vocabulary data | Readable words are kept, and the original text is first parked under the browser key `ydc:glossary:corrupt` (not part of backups) so the next save cannot silently replace it. |
| One panel fails to render | Reading mode, Settings, Vocabulary and Shortcuts each have their own boundary: a notice appears and the player keeps working. |
| The whole app fails to render | The error screen offers a reload, **Download a copy of my data**, and **Reset app data** (asks for confirmation, deletes only this app's data). |
