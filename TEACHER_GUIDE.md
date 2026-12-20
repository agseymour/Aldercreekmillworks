# Blomidon Millworks: Teacher Guide

## Setting up a class
1. Pick a class code (e.g. `PRODTECH11A`).
2. Open `teacher.html` (also linked from the student start screen, "Teacher? Open the class dashboard").
3. Enter the class code and a teacher PIN (4+ characters). The first time you open a new class code you'll also be asked for the school setup code (see `SUPABASE_SETUP.md`), and the PIN you typed becomes that class's teacher PIN.
4. Now tell students the class code to type on the start screen. **Do step 3 first:** once `supabase-classes.sql` has been run, a student can only start a new workshop with a class code a teacher has already opened on the dashboard. A mistyped code is refused ("Class code … isn't set up"), so students don't end up in a class you can't see. Workshops that already exist keep working.

Students don't need accounts: each uses a workshop name plus a 4-digit PIN to protect their save. After the first visit, the start screen lists recent workshops on that browser, so students tap their name and type only their PIN. On their own device they can tick **Keep me signed in** to skip the PIN too. On shared lab computers, remind them to use **Sign out** in the pause menu (Esc).

**Forgotten PIN:** on the dashboard, click the student, then under **Workshop PIN** type a new 4-number PIN (or press **Random**) and press **Reset PIN**. Tell the student the new PIN. Their progress is kept, the old PIN stops working, and a "Too many wrong PINs" lock on that workshop is lifted. (Needs `supabase-teacher-tools.sql`, see `SUPABASE_SETUP.md`.)

**Teacher test panel:** click the workshop name badge at the top-left of the game 5 times quickly, then type the class's teacher PIN (the same one as the dashboard). It stays unlocked until the page is reloaded. Every use is logged and the dashboard flags that workshop as a test account.

## Reading the dashboard
- **Worth a conversation**: flags raised automatically: low quiz accuracy, machines used without permits, rising mistakes, no finished work, stuck on a permit test, failing certification exams, several finished projects not yet handed over, often abandoning builds part-way (dropping a commission after cutting starts loses the wood, so it can't be used to wipe mistakes).
- **Table**: click a column to sort; click a student for detail (mistakes per delivery, quiz topics, permits, drafting, habits).
- **Most-missed questions**: class-wide safety and quiz questions students miss most. Good material for a warm-up or review.
- **Drafting**: lessons completed, designs made, and how accurately students labelled their own plans.
- **Safety tests: class completion**: for every machine safety test, how many students have it **complete at 100%** (a test only counts as complete at 100%), how many tried but aren't at 100% yet, and how many haven't tried. Hover a number to see who. The *Safety tests at 100%* column and the student detail use the same rule.
- **Curriculum outcomes**: each student's progress on the Production Technology 11 and 12 outcomes (2015) that the game can show evidence for (see below).
- **Exports**: class summary CSV, **safety tests spreadsheet** (every student × every test: complete Yes/No, best %, attempts; class completion counts and rates at the bottom), **outcomes spreadsheet** (every student's level and % on each outcome, plus a key of the evidence used), and a raw events CSV (every logged action, by game day). The spreadsheets open directly in Excel or Google Sheets.

## Curriculum outcomes
The dashboard lists all 54 outcomes from *Production Technology 11 and 12 Outcomes (2015)*: unifying concepts A–F and specific outcomes 1.1–7.5. Each outcome can be linked to **evidence** the game records, each with a goal. For example, outcome **7.2** (impact of production on resources and the environment) starts linked to *trees planted* (goal 15), *trees planted per tree felled* (goal 1) and *saplings watered* (goal 10).
- **Score**: each piece of evidence earns progress toward its goal (capped at 100%), and the outcome's score is the average. Levels: **Meeting** 100%, **Approaching** 75–99%, **Developing** 40–74%, **Beginning** 1–39%, **No evidence yet**.
- **Fair evidence**: accuracy rates (quiz topics, measuring, grain) only count after 5+ attempts, so one lucky answer isn't 100%. "At most" goals (no machines used without a permit, few abandoned builds) only count once the student has started a commission.
- **Suggested links**: 26 outcomes start with suggested evidence. The other 28 (patents, the industrial revolution, careers, teamwork and so on) are marked *assessed in class*: the game has no fair evidence for them.
- **Change the links**: press **Edit evidence links**. For any outcome you can add evidence from the list (about 45 kinds, grouped as sustainability, resources and materials, safety, tools and measurement, planning and production, construction, business, community and habits), change a goal, or remove evidence. Changes are saved in this browser for this class code. Use **Export links** to save a file and **Import links** to load it on another computer or for another class. **Reset to the suggested links** puts the starting set back.
- **Reading it**: hover a cell for the evidence behind it, hover an outcome code for its wording, or click a student to see every outcome with its evidence. Treat levels as prompts for your professional judgement, like the flags, not as grades on their own.
- Counts such as trees planted, saplings watered and sweeps are kept as lifetime totals in each save from this version on, so they survive the event log being trimmed. Before that, the dashboard can only count what is still in the log (the latest 600 routine actions).

## Seymour's skills check (pre and post assessment)
- **Intake**: the first time a new workshop signs in, before any gameplay, Seymour welcomes the student and asks **10 quick multiple-choice questions**, two from each of five categories: **Measurement, Using a square, Safety, Wood grain, Tool use**. Each question has a small picture (a tape measure reading, a square against a board, a machine). The questions are drawn at random from a pool of 33. Students are **not told** whether they were right; every question also offers *I'm not sure*, which counts as incorrect, to cut down on lucky guesses.
- **Exit**: the morning after Nell's house is restored, Seymour comes back and asks the **same 10 questions**, with the options reshuffled. The student then sees their intake score, their in-game accuracy in the same five categories, and their exit score.
- **In-game accuracy** comes from what the game already logs: measuring and squaring challenges around the village, drafting plans, trade quizzes, safety permit tests, setting boards down the right way for the grain, choosing drill bits, fastening, and the cabin trade questions.
- **On the dashboard**: the *Skills check* column shows intake → exit (and the change). A student's detail panel has the per-category table and, under a fold, every question with ✓ / ✗ / *not sure* at intake and exit (hover a ✗ to see the answer chosen). The class CSV has the intake and exit totals and, per category, the intake, in-game and exit scores.
- Workshops that already existed get the intake the next time they sign in, as long as Nell's house isn't restored yet. The teacher test panel can run either check at any time.

## Daily chores (real-calendar engagement)
Four small chores follow the **real** calendar, so coming back each class day pays off:
- **Drying stack** (outside the workshop's east wall): students sticker boards and check them once a class day with a moisture-meter mini-game. Three checks bring the boards to kiln-dry grade (+10% pay on a commission built from them). If nobody checks for more than 2 class days in a row, a board cups and is lost (never more than a quarter of the stack).
- **Overnight glue-up** (Assembly Table): a finished piece can be glued and clamped overnight. Unclamped on the next class day or the one after, it earns +10%. Left 3+ class days, the clamps dent it and it must be sanded (time and energy, no bonus).
- **Sawdust** settles every class day (+12%). The broom is on the workshop's north wall. The floor shows visible dust from 20%; at 75% Dr. Alverez tags out the machines until it's swept. Being away never starts a fire.
- **Watering**: every student has a watering can. Watering a young sapling once a day makes it grow a day faster. Thirsty saplings show a water-drop bubble; there's no penalty.

How it stays fair:
- Only **class days** count. Weekends are always off; add holidays, storm days and PD days in **Class days off** on the dashboard.
- The worst outcome is lost quality or a little time, never lost cash, rating or progress.
- The game uses the save server's clock, so changing a computer's date doesn't skip ahead.
- On return, a "While you were away" window explains what happened, with pictures. Neighbours text gentle reminders (at most one per chore per day), and the morning bulletin lists the day's chores.

The dashboard's **Daily care** column shows how many of the last 10 class days each student visited, and a student away 5+ class days in a row is flagged. Student detail shows their drying stack, glue-ups, sweeps and watering.

**Setup:** run `supabase-daily.sql` once in Supabase (after `supabase-secure.sql`). Until then, the game uses each computer's own clock and treats only weekends as days off, and saved days off stay on the teacher's device. To try the chores without waiting, use **Daily chores: next class day** in the hidden test panel.

## Workshop flow, blades and permits
- **Machines are used at the machine.** After marking out at the Layout Bench, students carry their boards to each machine in production order (jointer, planer, table saw...) and press E there. The yellow arrow and the mission bar show the next machine and the whole route. Hand and portable tools (hand saws, jigsaw, circular saw, brad nailer, plunge router) are still used at the bench.
- **Blades dull with use.** Every machine step wears the edge a little (more for hardwood and reclaimed boards). Dull edges cost more energy and can cause tear-out (a mistake). Students can **file** saw teeth and **hone** knives, bits and gouges themselves at the **Tool Wall** (a timing mini-game about holding a steady angle), or pay Seymour. Machine and carbide blades go to Seymour. A commission cut entirely with keen edges pays +5%.
- **Building permits.** Work on public land (the trailhead kiosk, the square bench, the boardwalk, the Town Hall ramp, the row boat, the lighthouse table) needs a permit from Captain Doucet's desk in the **Town Hall** before cutting starts. Each permit shows a short rule (frost lines, seat height, lifejackets, the 1:12 ramp slope, wetlands, heritage materials) and asks one question about it. Wrong answers cost nothing; students just try again.

## Village stories
Each neighbour has a three-part story that opens at 4, 6 and 8 hearts (open the menu's **📜 Stories** tab to see them). Some parts ask for a small favour: bring boards, logs or food, plant saplings, build a particular commission, or pass a message to another neighbour. A village-wide story starts once a student reaches a 2★ rating and has built the trailhead kiosk: a developer wants to put a gate across the Cape Split trail. Students choose whether to take his money for a gate sign, collect petition signatures, and speak at a Village Meeting in the Town Hall. Ranger MacLeod also posts a weekly forest task at the Parks Office.

## The Cape Split Trail (the final story)
Once a student has fully restored Nell's house, Ranger MacLeod texts about reopening the old Cape Split trail. Until then the closed barricade behind the Parks Office is the only hint. To **sponsor** the trail, students need a $2,500 donation, 12 cedar and 6 white oak boards, and the **Frient** badge (more trees planted than harvested). The crew opens the trail the next morning. Students walk off the top of the map beside the Parks Office onto a long forest trail (stairs, two footbridges) that ends at the **lookoff** over the sea stacks. MacLeod meets them there and gives them the **old ranger's cabin** halfway along the trail.

The cabin has **ten renovations**, each with a trade question: the 3-4-5 diagonal check, rafter lengths by Pythagoras, the chimney 3-2-10 rule, the 900 mm guard height, and stove clearances. Some are built on site with cash, lumber, logs and a tool. Three (the door and sashes, the kitchen counter, and a heritage king-size bed frame) are full commissions built in the workshop and delivered to the cabin. One means buying at least 8 furnishings from the neighbours. Finishing all ten earns the **Trailblazer** badge and the title *Keeper of the Split*.

Getting the cabin also unlocks **fast travel**: glowing rings by the workshop door, in the homestead's front yard, and beside the cabin. Press E on a ring to travel (10 game minutes, no energy). Students can sleep at the cabin for free from the first night: on the old ranger's bunk at first, then in the heritage bed once it's built.

## Things to know
- Run `supabase-secure.sql` once (see `SUPABASE_SETUP.md`) to lock down saves. Until the cloud is set up, the dashboard only sees saves made on the same device.
- Safety questions marked unconfirmed in `SAFETY_ANSWER_KEY.md` are not graded until you confirm them.
- Flags are prompts for a conversation, not grades.
- **Slow Chromebooks:** press Esc, then **⚙️ Settings**. *Lite* graphics (the default on Chromebooks) keeps the look with simpler rain and fewer effects; *No Effects* turns off weather particles, shadows, smoke and colour effects for the smoothest play. The same window lets students rebind movement and action keys. Settings are saved per computer, not per student.

## Classroom signs
Open `signage/editor.html` (the **Sign Maker**) to make and print signs in the game's style: door signs, posters, business-card machine tags (10 per page, Avery 8371/5371 layout) and the sawdust meter. Tick **Ink-saver** for a white-background version. Start from any of the ready-made signs in **Start from an example**, change the words, pictures and colours, then **Download PNG** or **Print** (choose Margins: None and turn on Background graphics; Save as PDF for a PDF). Designs are saved in that browser; use **Export** to back them up.
