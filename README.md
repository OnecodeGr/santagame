# 🎅 Santa Claws: Night Shift — by OneCode

A Christmas & New Year rooftop runner for **https://santanight.onecode.win**, built for fun between OneCode, its customers and their people.
Mobile-first, Greek/English, graphics drawn on canvas, original OneCode soundtrack, hosted on **Cloudflare Workers + D1**.

## Gameplay
- **12 progressive levels** across Greece: Koukaki → Plaka → Exarcheia → Piraeus → Ladadika → Patras → Nafplio → Mykonos → Arachova → Chania → Kolonaki → Syntagma. Each has its own landmark, palette, speed, gaps and enemies. Layouts are fixed-seed, so every player gets the same course (fair leaderboard).
- **Air Shift, levels 13–18** (unlocked after level 12): Santa flies the sleigh. Athens Airport Approach → Meltemi over the Aegean → Mount Olympus → Night of the Kallikantzaroi → Low Earth Orbit → **The Bill Zeppelin** (boss). Hold = climb, release = sink, every tap throws a melomakarono. Fly low over chimneys to drop gifts (in orbit: fly through docking rings). Hazards include airliners, helicopters, Canadair water drops, gusts, Zeus' lightning, eagles, hang-gliders, kallikantzaroi, flying souvlaki, the mother-in-law on a broom, satellites, meteors, UFOs that steal gifts, space junk and cartoon missiles. Each reindeer is a life, and each flight level starts with at least 3. Code: `public/js/flight.js`.
- **Controls:** tap / Space = jump, tap again = double jump, hold = glide with the sack. Jump **over chimneys** to drop gifts (+100), stomp cats / pigeons / drones (+50). 3 lives, max 5.
- **13 power-ups + 2 traps:** Freddo Espresso (turbo ×2), Tsipouro (invincible but wobbly), Melomakarono (+1 life), Kourabies (sugar shield), Flouri (×3), Rakomelo (magnet), Text from Mrs Claus 😏 (super speed), Mistletoe (slow-mo), Ouzo (low gravity), Christmas Bonus (+1000), 4am Souvlaki (giant mode), Rudolph Drives (autopilot), Champagne (flight). Traps: Mother-in-law (slow, ½ points), Electricity bill (−300). Air Shift adds Thessaloniki Koulouri (triple shot), Sparkler (clears the screen), Hay (+1 reindeer) and Cretan Honey (magnet).
- **New Year mode:** turns on automatically from Dec 31 to Jan 7 (or with the menu toggle / `?ny=1`). It adds fireworks, a party hat, more champagne and lucky coins, Auld Lang Syne, a countdown to midnight and a **separate leaderboard season** (`ny-2027`).
- **Legend of the Shift:** finishing levels 1–18 in one ranked run (started with *Play*) makes the player a legend. Status is stored server-side in the D1 table `legends` (`GET/POST /api/legend`) and mirrored in `localStorage`. Players who already had a level-18 score were backfilled. Legends get:
  - **🌙 Endless Night**, an endless Air Shift over Athens. A new wave every 6000 px is faster and denser and brings new kinds of hazard. Every 4th wave ends with a bill boss (the Tax Statement, the Final Notice, ENFIA), each one tougher than the last. It has its own leaderboard season (`night-2026`, where the level column is the wave reached). Only legends can submit to it.
  - a permanent **🏆 Gold card** (share image) in the menu
  - the **legend look**: Santa in OneCode pink & navy with black sunglasses, and a tuned racing sleigh (rear wing, number 18, exhaust flames, neon underglow)
- **Leaderboard:** one global board per season (`xmas-2026`, `ny-2027`) with *All time* / *Today* (Athens time) tabs, showing each player's best score. The **Levels** screen offers practice runs that don't submit scores.

## Project layout
```
public/            static game (served as Worker assets)
  index.html, css/style.css
  js/main.js       UI flow, screens, input
  js/game.js       engine: level generator, physics, rendering, HUD
  js/data.js       levels, themes, power-ups
  js/i18n.js       Greek / English strings
  js/icons.js      hand-drawn power-up icons
  js/audio.js      WebAudio SFX + music player (playlists, fades, mute)
  audio/          soundtrack (128 kbps MP3)
  js/api.js        leaderboard client (falls back to localStorage offline)
  brand/          OneCode logo, mark and brush strokes (from onecode.gr)
  fonts/          Manrope (OneCode's brand typeface, includes Greek), woff2
src/worker.js      API: /api/run, /api/score, /api/leaderboard, /api/legend
schema.sql         D1 schema
wrangler.jsonc     Worker config (custom domain santanight.onecode.win)
```

## Run locally
```bash
npm install
npm run db:init:local
npm run dev          # http://localhost:8787
```

## Deploy to Cloudflare
1. Log in (the account that owns the `onecode.win` zone): `npx wrangler login`
2. The D1 database `santa-claws` already exists in the ONECODE Support account with its tables, and its id is in `wrangler.jsonc`. (For a fresh account: `npx wrangler d1 create santa-claws`, put the id in `wrangler.jsonc`, then `npm run db:init:remote`.)
3. Set the score-signing secret (any long random string): `npx wrangler secret put SCORE_SECRET`
4. Deploy: `npm run deploy`. Wrangler attaches the custom domain `santanight.onecode.win` (the `onecode.win` zone must be in the same Cloudflare account).

## Anti-cheat (light)
Each run gets an HMAC-signed token from `/api/run`. A score is accepted only with a valid token, once per run, if it is plausible for the elapsed time, and within a per-IP rate limit. Names are sanitized and run through a small Greek/English profanity filter. This is enough for a holiday game, but it is not a guarantee.

## Install & share

- **Install as an app:** `manifest.webmanifest` + `public/sw.js` make the game installable. Chrome/Edge/Android show the native install prompt from the menu's *📲 Install* chip; on iPhone/iPad the chip opens Add-to-Home-Screen instructions. The service worker is network-first (new deploys show up immediately) and never caches `/api/*` or `/audio/*`.
- **Share card with QR:** *📱 QR* in the menu (invitation) and *Share* on the game-over screen (with the score) draw a 1080×1350 PNG in `public/js/share.js`, with a QR code (`public/brand/qr-santanight.svg`) that opens https://santanight.onecode.win. It can be shared as an image, downloaded, or the link copied.

## Music
| Where | Track |
|---|---|
| Menu (Christmas) | `audio/menu-xmas.mp3` (loops) |
| In-game (Christmas) | `audio/jumper-jingle-1.mp3` → `audio/jumper-jingle-2.mp3`, alternating |
| Menu + in-game (New Year mode) | `audio/new-year-run.mp3` (loops) |
| Level clear / final victory | `audio/sleigh-bell-victory.mp3` (loops) |
| Game over | back to the menu track |

Music starts on the first tap (browsers block autoplay), fades between screens, pauses with the game, and continues the in-game track where it left off after each level-clear screen. The sound button mutes music and effects together. Track mapping lives in `TRACKS` / `PLAYLISTS` at the top of `public/js/audio.js`.

## Customising
- Branding follows onecode.gr: Manrope typeface, primary `#CC3675` (hover `#B5336D`, light `#FF6BA4`), navy `#19162E`, 8px button radius. All defined as CSS variables at the top of `public/css/style.css`.
- Links point to https://onecode.gr.
- Text: `public/js/i18n.js`. Difficulty: `public/js/data.js` (`LEVELS`).
