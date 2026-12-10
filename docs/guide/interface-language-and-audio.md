# DUAL_SUB — Interface language and audio

[← Back to the README](../../README.md)

## Interface language (English and Arabic)

The app's own text is available in **English** and **Arabic**. Change it with the language button in the header (it
names the language you can switch to, in that language: *English* / *العربية*) or in **Settings → Interface
language**. The change is immediate: no reload, and nothing you are watching is interrupted.

| Aspect | Behavior |
|---|---|
| Direction | Arabic sets `<html lang="ar" dir="rtl">`, English sets `lang="en" dir="ltr"`. Layout follows the direction through logical Tailwind utilities (`ms-*`, `ps-*`, `inset-e-*`, `text-start`), and the few directional icons flip with `ltr:rotate-180` or by choosing the icon. |
| Default | A saved choice wins. Otherwise the first browser language the app supports (`navigator.languages`, region ignored). Otherwise Arabic, which is what the app was before it had a choice. |
| Persistence | `localStorage` key `ydc:interface-language` (the value is `"ar"` or `"en"`). It is part of the JSON backup. An inline script in `index.html` applies `lang`/`dir` before the first paint, so an English user does not see a right-to-left flash. |
| Page title | Follows the language (`app.documentTitle`). The PWA manifest (name and description) is static and stays Arabic: a manifest cannot change per user. |
| Messages already on screen | Errors that are shown after they happen (backup, subtitle parsing, player loading, the link form) are kept as message keys and translated when rendered, so they change language with the rest of the screen. |

The interface language is **independent** of everything else that has a language: the language you are learning,
the languages of the two subtitle tracks (`ydc:track-languages`), the dictionary lookup language and the
text-to-speech voice (`ydc:speech-voices`). Switching it never changes those; the names of the track languages are
shown in the interface language ("Arabic" / "العربية") but the languages themselves stay as chosen. Subtitle text
keeps `dir="auto"`, so Arabic and Latin subtitles are laid out correctly in either interface direction.

### How it is built

- `src/lib/i18n/` — framework-free: `languages.ts` (supported languages, direction, default and browser detection),
  `translator.ts` (`{name}` interpolation, plural forms, fallback chain) and `runtime.ts` (the language store).
- `src/i18n/locales/{ar,en}/<domain>.ts` — the catalogs, flat typed keys such as `video.volume.mute`. Arabic is the
  source: `MessageKey` is its key set and the English catalog is typed to define exactly the same keys. A test
  also checks matching placeholders, plural forms, unused keys and that English contains no Arabic text.
- `useI18n()` (`src/hooks/useI18n.ts`) returns `{ language, dir, t, tp, setLanguage }`. The store is read through
  `useSyncExternalStore`, so there is no provider and any component or test can use it; components re-render on a
  change. Code outside React (parsers, formatters) calls `translate()` from `runtime.ts`.
- **Lazy loading:** each language is its own chunk. `initI18n()` loads the one in use before the first render
  (`main.tsx`), and the other loads when the user switches (a few KB, already precached by the service worker).
  This keeps the first-page JavaScript within `npm run budget`.
- Missing keys fall back to the other language, then to the key itself, and warn once in development.

### Adding a message or a language

1. Add the key to `src/i18n/locales/ar/<domain>.ts` and the same key to `en/<domain>.ts`; use `{name}` placeholders.
   Plural messages use `<base>.one` and `<base>.other` and are read with `tp('<base>', count)`.
2. Use `t('your.key')` in a component or `translate('your.key')` elsewhere. Never build a message from pieces, never
   store a translated string, and never compare against one: store a key or an id and translate when rendering.
3. A new language needs: an entry in `INTERFACE_LANGUAGES` and `InterfaceLanguage`, a catalog folder, a loader in
   `runtime.ts`, the `lang`/`dir` handling in `index.html`, and `labelXx` in `src/constants/languages.ts`.

## Volume and mute

The video control bar has a mute button and a volume slider for all three sources. Keyboard: **↑ / ↓** change the
level in steps of 10, **M** mutes or unmutes (it is also listed in the shortcuts panel, **?**).

| Source | How the level is set | Reported back |
|---|---|---|
| Local file | `HTMLMediaElement.volume` (0–1) and `muted` | The `volumechange` event, whoever caused it |
| YouTube | IFrame API `setVolume` (0–100), `mute()`, `unMute()` | No volume event exists: re-read on every player state change |
| Vimeo | Player SDK `setVolume` (0–1) and `setMuted` | The `volumechange` event |

All three share one model (`src/lib/audio/`, `useAudioControls`): a level from 0 to 100 and a separate mute switch.
Setting any level above 0 unmutes (Vimeo does not do this by itself, so the mute state is always written
explicitly), level 0 counts as muted, and unmuting from 0 returns to 50. The slider is controlled by the player's
state, so it follows the keyboard, the player and a refused request; a rejected or failed call reverts the slider to
what the player really does instead of showing a value that is not true.

- **Saved:** the level and the mute switch are saved (`ydc:audio`) and applied to the next video when its player is
  ready. Applying them needs no user gesture (muting and setting the level are allowed before one).
- **Wide screens (≥ 640 px):** mute button, slider and the level as text. **Narrow screens:** one button that opens a
  small popover with the mute button and the slider (Escape or a press outside closes it), so the bar stays clear.
- **Devices that ignore `volume`** (iOS and iPadOS Safari; the YouTube and Vimeo players inside the page hit the same
  limit): detected once with a probe, and only the mute button is shown, with an explanation in its description,
  because a slider that does nothing would be misleading.
- **Autoplay:** a browser may start a video muted. The next state change re-reads the real state, so the button shows
  "Unmute" rather than "Mute".
- Volume is separate from the playback speed and from text-to-speech (`ydc:speech-rate`, the voice).
- Reading mode has its own transport dock, which has no volume control; use the keyboard or leave reading mode.
