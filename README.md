# Nila’s Star Collector · Rainbow Garden

## Play

Extract the ZIP first. Open **`dist/index.html`** in a current desktop browser. It is the whole game, including illustrations, fonts, styles and scripts. No installation or internet connection is needed. The `index.html` at the project root is the same built game, published for GitHub Pages. Local development uses `dev.html`.

For reliable saving, or if your browser or file viewer restricts local HTML, serve `dist` on localhost. For example, from the extracted folder:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open `http://127.0.0.1:8000` and return using the same address and browser profile. No accounts, ads, analytics, backend or remote assets.

On the first visit, the game asks for the player's name and then whether they are a girl or a boy. That creates a profile. **Profiles** lets a player create another profile or switch. Each profile keeps its own name, gender, avatar and progress in `localStorage` under `star-collector:profiles`. The current tab session remembers the selected profile in `sessionStorage` (`star-collector:current-profile`). Reloading the same tab keeps that profile; a new tab asks who is playing. The game never falls back to Nila as the player. A girl sees the girl explorer; a boy sees the boy explorer.

**Profiles** also lets a player delete a profile with the delete icon. Deleting asks for confirmation, then removes that profile and its saved progress, including its Top 5 results. Other profiles and their scores stay. If the deleted profile was selected, the game switches to another remaining profile, or asks for a new name if none remain.

Pick **Easy** (ages 3–5), **Medium** (ages 5–8) or **Hard** (ages 9+), press **Play**, confirm **Ready to play?**, then follow the one **Ready** star. Each mode has 200 questions. Every game draws ten of them from that mode’s bank. A subject world stays inside that subject. Rainbow Adventure draws two questions from each of maths, shapes, logic, colours and words. A question already shown to that profile in that mode is not drawn again until every other question in the mode has been displayed. Easy keeps gentle play: no timer, a hint after a wrong answer, and unlimited retries. After a wrong Easy answer, the game also names the correct choice, then the player can try again. Easy also offers optional **Read aloud**, which is off by default. Turn it on to hear the question and the answer choices spoken, or leave it off and read them yourself. The choice is remembered under `nila-star-collector:read-aloud`. Medium and Hard have no read-aloud. Medium and Hard use harder questions, a 10-second timer on each question, and only one answer attempt. Leaving a timed question pauses the timer; reopening it continues from the remaining time. Changing difficulty on Home during an unfinished game starts a fresh round at the new difficulty. Stars from the unfinished round are not carried over and are not scored. If time runs out or the answer is wrong, that star is counted as missed, the correct answer is shown, no flower is awarded, and the next star opens. Tap pictures in counting puzzles to mark the order you counted them. Each correct answer grows flowers; press **Continue** after each star. Each newly collected star also gives that profile one seed, cycling Rose, Daisy, then Sunflower. **My garden** is a personal planting patch with eight soil beds. Choose a seed, tap an empty bed to plant a sprout, then tap the sprout to water it into a bloom. Watering uses no seeds. A planted bed stays; it does not wilt. When every bed in the latest patch is planted, **New patch** adds eight more beds. Garden stars are a cumulative count and can grow past 10. At 5, 10 and 20 garden stars the Butterfly, Birdhouse and Stepping stones decorations unlock; they start off and can be turned on from **Decorate**. Open **My garden** from Welcome, the Rainbow Garden map, or the finish screen, even before the first adventure. **Play & earn seeds** continues an unfinished adventure, asks before a first game, or asks before **Play again**. After all ten stars are resolved, Easy offers **Play Medium** and Medium offers **Play Hard**. Hard offers **Play again** or **Home**. Confirm **Play again** for a new draw at the same level, or cancel to keep the garden. Buttons work with touch, mouse, Tab, Enter and Space. System reduced-motion settings are respected.

Sound stays off until the first button press, then a short original loop plays. Every button makes a soft click. Wrong answers, stars, the finish and a new adventure each have their own cue. The speaker button mutes everything and remembers that choice under `nila-star-collector:muted`. Audio pauses when the page is hidden.

The game saves each profile’s current adventure, including the chosen mode, with that profile. Each profile also keeps its own garden, seed pouch, decorations and reward history in the same `star-collector:profiles` store. Older profiles without a garden keep their adventure, scores and question history. The upgrade credits up to 5 earlier garden stars, plants that many starter blooms, and does not invent extra seeds. Already collected stars in the saved adventure are marked so they cannot pay a seed twice. New profiles start with an empty garden. On reload, **Continue** restores the map or the exact unfinished question. After a game is finished, the score (stars) and completion time are recorded, and the profile keeps its best score and time. Completion time runs from the moment the first question opens until the tenth star is resolved. Time spent on the final celebration screen is not included. **Top 5** keeps a separate garden scoreboard for Easy, Medium and Hard. Each board shows that difficulty’s five best results, ranked by stars and then faster time, with rank, profile name, stars, time and mode. A round is scored only on the difficulty it was played on. Results stay in `localStorage` under `star-collector:results`. After completion, Welcome offers **Play again** and **My garden**. The finish screen also offers the next level after Easy or Medium. Saves do not sync across browsers, origins or devices. Private browsing, file URLs and storage settings can limit persistence. If storage throws, a notice appears and the game continues in memory. Closing the tab then loses unsaved progress.

## Develop and verify

Use Node.js 22.12+ or a newer supported LTS version with npm. Run from this folder:

```sh
npm install             # or npm ci for the locked versions
npm run dev             # open the address printed by Vite
```

In a second terminal:

```sh
npm test                 # Vitest: draws, retries, validation, awards and replay
npm run lint             # Biome formatting and lint checks
npm run build            # type-check, then regenerate dist/index.html and the Pages root index.html
npx playwright install chromium
npm run test:browser     # tests the production build on a temporary local port
npm run preview          # optional: try the build in a browser
```

With Google Chrome installed, `BROWSER_CHANNEL=chrome npm run test:browser` on macOS/Linux works instead of downloading Chromium. The browser suite exercises touch across phone, tablet and desktop viewports, keyboard play, reduced motion, save recovery, replay, rapid clicks, minimum button sizes, local-only loading, cue timing, remembered mute and pausing while the page is hidden. These are browser simulations, not physical-device tests. The music is composed in `src/sound.ts`; `src/SoundControl.tsx` starts it on a user gesture and keeps one loop.

## Add a question

1. Append an entry to `questions` in `src/questions.ts` with a new permanent ID, a mode (`easy`, `medium` or `hard`), one existing category (`colour`, `shape`, `counting` or `pattern`), a short `prompt`, exactly three distinct `options`, a `correct` string matching one option, and a gentle `hint`. The option strings are stable IDs and accessible names; do not rename existing ones without a save migration.
2. Optionally supply `items` in display order. Counting objects become tappable; `+` separates groups. Include only the exact requested objects. Patterns can end with `?`.
3. `src/Pictures.tsx` maps picture labels to local images or CSS shapes. For a new illustration, add a WebP in `src/art` and map the label if it is not already recognised. Counting answers use text. For a new word or letter question, also include its ID in the text or word choice logic in `src/Challenge.tsx`.
4. Keep at least 10 questions in each subject and difficulty, and at least 200 questions in each mode. Run the checks above and inspect the new prompt at narrow and landscape sizes. The generator in `src/game.ts` automatically includes new entries in the draw. If stored IDs or options are incompatible, the validator resets the save.

## Assets

The illustrated backgrounds, title, characters and sprites are bundled locally. The screen controls are HTML buttons, not a clickable mockup. See `THIRD-PARTY-NOTICES.txt` for the React, React DOM, Scheduler, Fredoka and Nunito licenses. Keep those notices with the game when redistributing.
