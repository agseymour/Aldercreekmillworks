# Blomidon Millworks: what a Steam (consumer) version would change

A planning list, not a commitment. Effort is in **focused working days** for one person working with an AI
coding assistant, and is a rough guess: treat it as ±50%. Nothing here changes the school version.

## The short version

| Build | What it includes | Rough effort |
|---|---|---|
| **Minimum Steam build** | Desktop app, local saves + Steam Cloud, classroom features removed, chores on the game calendar, keyboard and mouse only | **about 4–6 weeks** |
| **Proper consumer version** | All of the above, plus quizzes turned into gameplay, controller and Steam Deck support, French, a demo, store assets | **about 3–5 months** part-time |

The two biggest jobs are **turning the quizzes into gameplay** (section 5) and **controller support for the HTML menus** (section 6).
Everything else is fairly mechanical.

---

## 0. One codebase, two editions (1–2 days)

Keep one codebase with an edition switch (`ACM.EDITION = "school" | "steam"`) and a small build script that
copies the game into a `dist-steam/` folder and leaves out the school-only files (`cloud-sync.js`,
`teacher.html`, `cheat.js`, the `supabase-*.sql` files, `signage/`, `google-apps-script.js`).
Bug fixes and new content then reach both versions. Two separate copies of the code would drift apart quickly.

## 1. Desktop packaging (2–4 days)

- Wrap the game in **Electron** and use **steamworks.js** to talk to Steam. This is the most common route for web
  games on Steam. Tauri gives smaller downloads, but its Steam support is less mature.
- Build for Windows first, then Linux (needed for the Steam Deck). Add macOS only if you have a Mac to test and sign on.
- **Bundle the font.** `index.html` loads Patrick Hand from Google Fonts over the internet. The game has to work
  offline, so ship the `.woff2` file, which is already in `signage/fonts/`. Patrick Hand uses the Open Font Licence, which allows commercial use.

## 2. Saves and the start screen (3–5 days)

- Replace `cloud-sync.js` with **local save files**: 3 save slots plus an autosave, written to the app's data folder.
- Turn on **Steam Auto-Cloud** for that folder. It's a setting in Steamworks and needs no code.
- Replace the start screen's class code, workshop name and PIN with **Continue / New Game / Load / Settings / Quit**.
- Add a save **version number** and a small upgrade step, so updates after launch don't break old saves.

## 3. Remove the classroom features (1–2 days)

- Remove: the teacher dashboard link, PIN sign-in, "Keep me signed in", Sign out, and logging of learning events (`LEARNING_EVENTS` in `main.js`).
- **Leaderboard:** drop it, or swap it for Steam leaderboards (for example, best rating or most commissions in a season). Either is optional.
- **Test panel:** keep it only in development builds, never in the Steam build.
- Do a **text pass** for school wording: "your teacher will confirm this one" (`safety.js`), "class days", "students" and so on.

## 4. Daily chores on the game calendar (3–5 days, plus balancing)

`daily.js` currently works in **real school days** (weekends and teacher days off skipped, server clock).
Home players play several in-game days per sitting, so:

- Count chore time in **in-game days**, which the game already tracks ("Spring • Day 1"), instead of real dates.
- Rebalance: the drying stack, glue-ups, sawdust and watering were tuned for one visit per school day.
- Remove the "While you were away" window, or keep a light version for when a player sleeps several days.

## 5. Quizzes → gameplay (2–4 weeks; the biggest design job)

Home players don't want tests. The game has 17 safety permit topics, about 50 curriculum questions,
tier certification exams, and permit questions at the Town Hall. Options, cheapest first:

1. **Make them optional:** an in-game "trade school" for bonus cash or badges, so nothing is locked behind a quiz. (~3–5 days)
2. **Turn the knowledge into actions.** Instead of "Which way should the blade guard sit?", the player sets the guard
   before the first cut, and a wrong setup causes a near-miss, a kickback cutscene or ruined stock. Most of the
   mini-games are already the right shape for this (`setup-games.js`, `minigames.js`). (~2–3 weeks for all topics)
3. **Certification as demonstrations:** Seymour watches you do a task and grades it, instead of a written exam.

Option 2 makes the safety teaching *better*, not just less visible. Some of it could go back into the school version too.

## 6. Controls, controller and Steam Deck (1–3 weeks)

- **No gamepad support yet** (no Gamepad API use). Walking around is easy to add. The costly part is the **HTML menus
  and modals**: every button needs controller focus, a visible highlight and D-pad navigation.
- For **Steam Deck Verified**: text readable at 1280×800, no keyboard needed for text entry (the start-screen
  text boxes go away in section 2), and on-screen button prompts that show controller buttons.
- **Shortcut:** launch with keyboard and mouse only, labelled "partial controller support", and add full support in an update.

## 7. Display and settings (2–3 days)

- Fullscreen / windowed toggle, a scale setting for pixel art (whole-number zoom), and a frame-rate cap.
- **Volume sliders** for music and sound effects (today they're on/off buttons).
- `layout-fit.js` and the Lite / No Effects graphics modes already help here.

## 8. Steam features (2–3 days)

- **Achievements:** map the existing `achievements.js` list to Steam achievements and add a few more (players expect 20–40).
- Steam Cloud (section 2), and optionally Rich Presence ("Building a Songbird House in Spring").

## 9. Polish players will notice

- **Emoji:** the interface uses about 375 emoji, which look different on each system and read as
  "web app". Swap the most visible ones (HUD, menus, badges) for pixel icons in the same style as `art-icons.js`. (3–5 days)
- **Length and replay value:** a $12–15 cozy sim is expected to last 10–20+ hours. Play it from start to finish and time it
  (24 commissions, 19 neighbours with stories). Then decide whether it needs post-game goals: more seasons,
  bigger commissions, decorating the homestead, or harder custom requests. (unknown until it's measured)
- **Save anywhere / autosave** messages and a proper "are you sure you want to quit?" prompt.

## 10. French (1–2 weeks, optional but good value)

The setting is Nova Scotia, and French is cheap to add for a Canadian game. All the text would first have to move into
string tables, which is the bulk of the work. Translation itself can be paid for or done with help and then reviewed.

## 11. Store, demo and launch (ongoing; start early)

- **Steam page live 6–12 months before launch**, so wishlists can build up. Add capsule art in several sizes, 5+ screenshots and a 30–60 second trailer.
- **Demo:** the first season. Enter **Steam Next Fest** with it.
- Post short clips regularly (planing, sawdust, glue-ups, the Cape Split cutscene).
- Do a small **itch.io** release or a playtest first to see whether players care before spending months.

## 12. Paperwork

- Steamworks fee: **US$100 per game**, paid back after US$1,000 in gross sales. Tax and bank forms in Steamworks.
- Age rating through Steam's free IARC questionnaire.
- Steam's **content survey asks about AI-generated content.** If any art, music, text or code
  was made with AI tools, it has to be disclosed there. The game's art is drawn in code (`art-*.js`), which is simple
  to describe, but answer honestly for all of it.
- Check that every font, sound and music file allows commercial use. Patrick Hand (OFL) does. The music and
  sound are made in code (`music.js`, `audio.js`), so they should be fine.
- Real places (Blomidon, Cape Split) are fine to use. Avoid real business names and logos.

---

## Suggested order

1. Sections 0–4 → a playable desktop build with no classroom features. Test it with a few non-teacher players. **(~4–6 weeks)**
2. If they enjoy it: put up the Steam page, then do sections 5–9 while wishlists build up.
3. Demo at Next Fest, then launch. Sections 6 (full controller support) and 10 (French) can come in updates after launch.
