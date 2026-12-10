# Blomidon Millworks: media for educators

These stills show the game the way a teacher, department head or curriculum lead would look at it. They focus on what students learn, how safety is taught, and what the teacher can see. Everything was captured from the real game and the real teacher dashboard.

- `in-game/`: full-screen stills at 3840×2160.
- `in-game/windows/`: the same windows cropped on their own, ready for slides, brochures and social posts.
- `teacher-dashboard/`: the class dashboard (`teacher.html`) at 3200×2000.

> **The dashboard shows a made-up class.** "PRODTECH11A" and its 14 students (Ava M., Liam R., …) are fictional sample data, built on this computer only to show the dashboard filled in. No real student data appears anywhere, and nothing was sent to the class database. The dashboard's "Live from the class cloud" label is just the label it shows for any class.

## Suggested captions

### Sign-in and assessment
| File | What it shows | Caption idea |
|---|---|---|
| G01_sign_in_no_accounts_needed | Start screen: class code, workshop name, 4-digit PIN | No student accounts or emails. Students type a class code, a workshop name and a PIN. |
| G02_skills_check_intake_welcome | Seymour welcomes a new student | A built-in pre-assessment, run before any gameplay. |
| G03_skills_check_question_with_picture | Intake question: read the tape measure | 10 picture-based questions across Measurement, Using a square, Safety, Wood grain and Tool use. |
| G31_skills_check_exit_results | Exit check results: 4/10 on the first day, 8/10 at the end, by category | Pre/post growth that students can see for themselves, next to their in-game accuracy. |

### Safety first
| File | What it shows | Caption idea |
|---|---|---|
| G04_safety_permit_board | Safety Permit Board: 17 machine permits, some passed and some still to take | A permit for every machine, as in a real shop. |
| G05_safety_test_question | Mitre and chop saw test question, with an illustration | Every safety question has its own illustration. |
| G06_safety_test_results | Test result with what was missed and the safety tips | Students see which questions they missed, then retake the test. |
| G07_safety_permit_review | Band saw permit review: every question and its answer | Passed permits stay available to review at any time. |
| G08_machine_locked_without_permit | Warning: "Safety Permit needed: Table Saw…" (top right) | No permit, no machine. Each attempt is also logged for the teacher. |
| G23 / G24_learn_about_the_… | Table saw and jointer "Learn about it" cards | What each machine does, its stage in production, its safe use and the PPE it needs. |
| G25_tool_wall_edges_and_sharpening | Tool wall with edge condition and sharpening | Dull tools are unsafe. Students keep their edges up. |

### Real shop habits
| File | What it shows | Caption idea |
|---|---|---|
| G12 → G13 → G14_sawdust_… | The same shop clean, then at 45% sawdust, then at 82% with machines tagged out | Housekeeping matters. Sawdust builds up every class day, and at 75% the machines are tagged out until the floor is swept. |
| G15_sweeping_the_shop | Broom and dustpan window | Sweeping is part of the job. |
| G16_while_you_were_away | "While you were away" summary | Chores follow the real school calendar, so coming back each class day pays off. |
| G17_drying_stack_moisture_check | Drying stack with a moisture meter (MC 28%) | Students sticker lumber and check its moisture content until it is kiln-dry. |

### Planning, math and trade knowledge
| File | What it shows | Caption idea |
|---|---|---|
| G18_choosing_wood_for_the_job | Lumber choices with suitability labels (good fit, poor choice…) | Choosing the right wood for the job: indoor or outdoor, hardwood or softwood. |
| G19_project_sheet | Project sheet open beside the bench | Each job comes with a project sheet: cut list, materials and tools. |
| G20 / G21_blueprint_desk… | Blueprint and Trade Certification Desk, and a trade quiz question | Trade questions written for the Nova Scotia Production Technology 11/12 curriculum. |
| G22_certification_exam | Certification exam (board-foot calculation) | Students earn certification tiers by passing exams. |
| G26_building_permit_town_hall | Town Hall permit desk | Bigger builds need a building permit, just like in real life. |
| G27_fraction_calculator | Fraction calculator: 11 3/4 + 2 5/8 = 14 3/8 | A built-in fraction calculator for imperial measurements. |

### Communication and motivation
| File | What it shows | Caption idea |
|---|---|---|
| G09_text_arrives_notification | Incoming "📱 Text from…" alerts (top right) | Neighbours text the student with tips and reminders. |
| G10_phone_texts_from_neighbours | The in-game phone | Tips arrive as text messages, which suits teenage readers. |
| G11_morning_bulletin | The Blomidon Bulletin: weather and today's goal | Every day starts with a clear goal. |
| G28_badges / G29_progress | Badges and the Progress tab | Clear progress tracking that students can see. |
| G30_settings_lite_graphics_for_chromebooks | Settings: Full, Lite and No-effects graphics | Runs in a browser. Lite mode suits school Chromebooks. |

### Teacher dashboard
| File | What it shows |
|---|---|
| T01_dashboard_overview | Class tiles: students, average stars, quiz accuracy, permits, deliveries, skills-check growth, and how many need attention |
| T02_dashboard_full_page | The whole dashboard on one page |
| T03_student_detail_strong | One student's detail: a strong student |
| T04_student_detail_needs_support | One student's detail: a student who needs support |
| T05_most_missed_questions_and_activity | The class's most-missed safety and quiz questions, ready for a warm-up review |
| T06_attention_flags | "Worth a conversation" flags: low quiz accuracy, away for 7 days, abandons builds, used a machine without a permit, finished work not handed over |
| T07_student_table | Sortable student table |

The repository also has printable classroom signs: `signage/out/` holds the door signs and the shop expectations posters, as PDFs and PNGs, in full colour and ink-saver versions.

Re-recording: the capture scripts are `trailer-footage/recorder/edu-game.js`, `edu-dash.js` and `sampleclass.js`. Run them with `SDSF=2`.
