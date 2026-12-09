# Blomidon Millworks: trailer footage

Gameplay recorded from the real game in a browser. The game ran offline: nothing was saved to the class database, and no test accounts were created.

- **Video:** 1920×1080, 30 fps, H.264 MP4. **There is no audio**, so add music or game sound in your editor.
- **Length:** most clips are about 10 s. Some minigame clips are shorter because the minigame ends quickly.
- **Stills:** `stills/` has one frame from each clip (1920×1080 PNG). `stills/clean/` has frames without the game's on-screen controls and menus.
- `CONTACT_SHEET.jpg` shows every clip on one page.

## Clip versions

| Folder | What it is |
|---|---|
| `<section>/*.mp4` | The full game screen, including the on-screen controls and menus |
| `<section>/clean/*-clean.mp4` | Only the game world, cropped to 16:9 with no controls, clock or minimap. Best for world shots. |
| `<section>/closeups/*-closeup.mp4` | A close-up of the minigame or dialog window, enlarged to fill the frame |

## Shot list

### 01-world: exploring Blomidon
| Clip | What happens |
|---|---|
| w01_workshop_morning_walk_out | Early spring morning: walk out of the workshop, along the path and over the bridge |
| w02_village_square | Summer: the cobbled village square, the commission board, villagers |
| w03_river_crossing | Crossing the river on the wooden bridge |
| w04_village_lanes | Walking the lanes past the village buildings |
| w05_into_the_woods | Dense forest and a lake to the south |
| w06_rainy_day_village | Autumn rain storm over the square |
| w07_winter_snow | Snow-covered village square in winter |
| w08_autumn_breeze | Autumn leaves blowing past the schoolhouse and town hall |
| w09_golden_hour_river | Golden-hour light along the river and the café |
| w10_night_village_lamps | Night: string lights over the square and glowing windows |
| w11_nells_burnt_house | Nell's burnt house behind its "UNSAFE – KEEP OUT" fence (the story hook) |
| w12_giant_squirrel | A giant squirrel bursts out of a hollow tree and the player runs for it |

### 02-workshop: woodworking gameplay
| Clip | What happens |
|---|---|
| s01_workshop_full_shop_walk | Walking around the fully built workshop with all its machines |
| s02_tape_measure_layout | Measuring parts on the fractional tape measure and marking cut lines |
| s03_hand_saw_cut | Cross-cutting with the hand saw |
| s04_walk_to_assembly | Walking to the assembly table |
| s05_hammer_nails | Hammer minigame: nails driven flush with well-timed strikes |
| s06_building_the_piece | Building animation for the songbird house |
| s08_finish_dryfit / glue / setfast / sand / inspect | The five finishing minigames: dry-fit, glue bead, setting nail heads, sanding, final inspection under a raking light |
| s09_machines_tablesaw_jointer_planer | Table saw, jointer, planer and band saw running |
| s10_machines_lathe_router_drill | Lathe, router table, drill press and scroll saw |
| s11_board_setup_jointer | Turning a board the right way up for the jointer |
| s12_pick_the_drill_bit | Picking the right pilot-hole bit for a screw |
| s13_sharpening | Filing a saw at the correct angle |
| s14_safety_test | A machine safety permit test |
| s15_measuring_in_the_village | Measuring a bench in the village with the tape |
| s16_drafting_table | Drawing a plan to scale on grid paper |

### 03-characters-interiors
| Clip | What happens |
|---|---|
| i01_enter_hardware_shop | Walking into Seymour's Hardware |
| i02_talk_to_seymour | Seymour explains how the village works |
| i03_harbour_cafe | Inside the Harbour Café |
| i04_routledges_sawmill | Inside Routledge's sawmill |
| i05_schoolhouse | Inside the schoolhouse |
| i06_town_commission_board | The commission board with customer jobs and odd jobs |

### 04-story
| Clip | What happens |
|---|---|
| capesplit_part1 … part6 | The Cape Split voyage cutscene: rowing out past the village, the cliffs and sea stacks, and sunset on the Bay of Fundy. These make a good trailer ending. `capesplit_full.mp4` is the whole cutscene (64 s). |
| st02_nells_house_restored | Nell's house after it has been restored |
| st03_inside_nells_house | Inside the restored family house |
| st04_your_homestead | The player's own homestead |
| st05_end_of_day_sleep | Ending the day: fade to sleep |

## Re-recording

`recorder/` holds the scripts that made this footage, using Playwright and ffmpeg. From the repository root, run:

```
node trailer-footage/recorder/world-shots.js       # all world clips
node trailer-footage/recorder/shop-shots.js s05    # one shot, picked by its name prefix
node trailer-footage/recorder/story-shots.js
```

They load `index.html` straight from disk and block the save server, so recording never writes to the class database.
