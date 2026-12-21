# Goat Herd Manager (GHM2027)

A browser game: a football-manager-style sim where you run a goat herd. React 19 + Vite + Tailwind, no backend. All game state lives in one React state object in `src/App.jsx`.

## Layout

- `src/App.jsx`: top-level component. Holds `gameState`, builds the initial state in `handleStartGame`, and wires the save/load/new buttons, modals and screens.
- `src/engine.js`: game simulation. `advanceDay`, `startCompetition` (match resolution), `processEndOfSeason`, `generateMarketGoats`. Functions take the previous state and return a new one.
- `src/utils.js`: goat creation, ids (`getUniqueId`), value calculation, achievements (`checkGlobalAchievements`).
- `src/constants.jsx`: names, teams, starting herds, manager styles, tactical roles.
- `src/save.js`: save/load to `localStorage`. Two slots: `GHM_SAVE` (manual, written by the Save button) and `GHM_AUTOSAVE` (written by `App.jsx` half a second after every state change and when the tab is hidden or closed).
- `src/screens/Screens.jsx`: full-page screens (character creation, dashboard, herd, market, etc).
- `src/components/Modals.jsx`, `src/components/Shared.jsx`: modals and small shared components.

## Save system

The start screen offers the autosave (Continue) and the manual save (Load). The in-game Load button loads the manual save.

The whole `gameState` is stored as JSON. Dates become strings in JSON, so `deserializeGame` in `src/save.js` converts them back and fills in fields missing from older saves. When adding to `gameState`:

- A new `Date` field must be revived in `deserializeGame`.
- A new top-level section or nested object must get a default in `deserializeGame`, or older saves will crash when the code reads it.

Players' existing saves live in their browsers, so changes must stay compatible with saves made by earlier versions.

## Game rules the code relies on

- Team names must be unique across all leagues, including the player's club. League fixtures are matched by name, so a duplicate can stop a season from finishing. `ensureUniqueTeamNames` in `src/utils.js` repairs old saves on load; the rename screen refuses taken names.
- Only one match is played per day (league on Saturdays, cup on Wednesdays, Champions Bleat on Tuesdays, World Cup every 4-5 days). A cup match whose date was taken by another match is played on the next free day (`isDue` in `advanceDay`).
- The season ends (season summary appears) only once the league is finished and the cup, Champions Bleat and World Cup are all over. This check is at the end of `startCompetition`, so every competition branch must reach it.
- `<select>` values are strings but goat ids are usually numbers: convert back before comparing ids.

## Commands

- `npm ci`: install
- `npm run dev`: dev server
- `npm run build`: production build into `dist/`
- `npm run lint`: ESLint (there are some pre-existing unused-variable errors)

## Testing save/load

`scripts/test-save-load.cjs` plays a game in headless Chromium (Playwright), saves, reloads, continues, and checks autosave, old-format, corrupt and missing saves. Run it against the production build:

```
npm run build
npx vite preview --port 4173 &
node scripts/test-save-load.cjs
```

Every check should print `PASS`; the script exits non-zero if any fail.

## Playtesting

`scripts/playtest-bot.cjs` plays whole careers automatically: matches, offers, season ends, World Cups, plus buying, upgrades, training, tools, selling and exhibitions. It reports crashes, seasons that never end, skipped matches, duplicate team names and broken numbers in the save.

```
node scripts/playtest-bot.cjs 8 4            # 4 games of 8 seasons in parallel
STRESS=1 node scripts/playtest-bot.cjs 6 4   # World Cup + Champions Bleat + cup + league in one season
```

`scripts/test-features.cjs` checks the Dice of Destiny, unique team names in new games, club renaming, and the Top O' The World award.

All three test scripts run against the preview server above. Run them after any change to the engine or save code.

## Deployment

GitHub Pages at https://barnandbee.github.io/goats/. `.github/workflows/deploy.yml` builds and deploys on every push to `main`. `vite.config.js` sets `base: '/goats/'` to match the repo name.
