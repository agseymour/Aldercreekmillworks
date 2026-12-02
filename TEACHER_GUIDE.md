# Blomidon Millworks: Teacher Guide

## Setting up a class
1. Pick a class code (e.g. `PRODTECH11A`) and tell students to type it on the start screen.
2. Open `teacher.html` (also linked from the student start screen, "Teacher? Open the class dashboard").
3. Enter the class code and a teacher PIN (4+ characters). The first time you open a new class code you'll also be asked for the school setup code (see `SUPABASE_SETUP.md`), and the PIN you typed becomes that class's teacher PIN.

Students don't need accounts: each uses a workshop name plus a 4-digit PIN to protect their save. After the first visit, the start screen lists recent workshops on that browser, so students tap their name and type only their PIN. On their own device they can tick **Keep me signed in** to skip the PIN too. On shared lab computers, remind them to use **Sign out** in the pause menu (Esc).

## Reading the dashboard
- **Worth a conversation**: flags raised automatically: low quiz accuracy, machines used without permits, rising mistakes, no finished work, stuck on a permit test, failing certification exams, several finished projects not yet handed over, often abandoning builds part-way (dropping a commission after cutting starts loses the wood, so it can't be used to wipe mistakes).
- **Table**: click a column to sort; click a student for detail (mistakes per delivery, quiz topics, permits, drafting, habits).
- **Most-missed questions**: class-wide safety and quiz questions students miss most. Good material for a warm-up or review.
- **Drafting**: lessons completed, designs made, and how accurately students labelled their own plans.
- **Exports**: class summary CSV and a raw events CSV (every logged action, by game day).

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

## Things to know
- Run `supabase-secure.sql` once (see `SUPABASE_SETUP.md`) to lock down saves. Until the cloud is set up, the dashboard only sees saves made on the same device.
- Safety questions marked unconfirmed in `SAFETY_ANSWER_KEY.md` are not graded until you confirm them.
- Flags are prompts for a conversation, not grades.
- **Slow Chromebooks:** press Esc, then **⚙️ Settings**. *Lite* graphics (the default on Chromebooks) keeps the look with simpler rain and fewer effects; *No Effects* turns off weather particles, shadows, smoke and colour effects for the smoothest play. The same window lets students rebind movement and action keys. Settings are saved per computer, not per student.

## Classroom signs
Open `signage/editor.html` (the **Sign Maker**) to make and print signs in the game's style: door signs, posters, business-card machine tags (10 per page, Avery 8371/5371 layout) and the sawdust meter. Tick **Ink-saver** for a white-background version. Start from any of the ready-made signs in **Start from an example**, change the words, pictures and colours, then **Download PNG** or **Print** (choose Margins: None and turn on Background graphics; Save as PDF for a PDF). Designs are saved in that browser; use **Export** to back them up.
