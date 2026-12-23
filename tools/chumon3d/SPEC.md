# 注文の多い料理店 — BUILD SPEC v1

Replaces everything in `play/chumon/`. No code, texture, UI or sound of the rejected build is reused. Kept from outside it: site shell (`/js/analytics.js`, `/play/_kit/kit.js`, `/play/games.js` entry), the approved images, the painted textures in `tools/chumon3d/tex/`, and the Blender toolkit `tools/chumon3d/kit.py`.

Status words: **[computed]** = checked by projection maths for this spec. **[measured]** = read from the files. Everything else is a design value to tune.

## 0. Decision

| | Fun in first 30 s | Story fidelity | Visual payoff | Buildable in a day by parallel agents | Shareable | Total /50 |
|---|---|---|---|---|---|---|
| tactile | 7 | 7 | 8 | 6 | 8 | 36 |
| escape | 6 | 6 | 7 | 5 | 9 | 33 |
| **cinema** | **9** | **9** | **9** | 6 | 8 | **41** |

**Base: cinema.** Half of the orders in the book are written on the back of the door you just came through, and the house itself appears when the men look back. So「ふりむく」(turn round) is both the way to follow the story and the way to catch the house.

**Grafted in**
- tactile: the screen is your face; the gesture feedback contract; the purr that rewards obeying and then stops.
- escape: doors are pushed forward and pulled back, and the ending「引けばよかった」; the glasses you are already looking through; the safe key that locks the last door; spoons in the glasses' place.

**Cut from the designs:** notices with backs, kitchen slips, acorns, bullet hiding, watched/unwatched stealth light, tie-pin lock picking, gun shot, painted false doors, three-door puzzle, ticking watch, mirror-ball reflection puzzle, label scratching, wallpaper silhouettes, straightening the picture, salt throwing, "6 orders fooled" ending, eye searchlights. Do not add them back.

## 1. Pillars and tension curve

1. **Obeying gives the original story, in order, in the original words.** Additions are silent, except the few strings marked NEW in 3.9.
2. **ふりむく.** Read behind you, act in front, look back and something has changed. Changes happen only while the object is outside the view frustum by 10° or more. Exceptions, from the text: the brush fading and the house turning to smoke.
3. **The screen is your body.** Bottom edge = yourself (pocket, mouth). Top edge = head. Left and right edges = ears. Whole glass = face. No hand, sleeve, body or figure is ever drawn.
4. **Obeying feels good.** Every correct stroke raises a low warm purr under the music. In the salt room it stops, then returns from behind the last door with a throat in it.
5. **Few verbs, each excellent.** If time is short, use the cut order in 9.3, never lower the finish.

**Only two ways to doubt, never explained in text:** pull the door behind you, or keep an item (glasses, key).

| # | id | Place / approved image | Doors passed on entry | First-run time | Tension | One big moment |
|---|---|---|---|---|---|---|
| 0 | field | Pampas field, house (sc01), porch (sc02) | 0 | 40 s | 2 | Turn round: the house is there |
| 1 | hall | Pink hall (sc03) | 1 | 20 s | 1 | Wind cut off, sudden warmth |
| 2 | mirror | Mirror room (sc04) | 2 | 45 s | 3, spike 5 | Brush dissolves, wind bursts in |
| 3 | gun | Lilac room (sc05) | 3 | 50 s | 4 | Rows of old shoes under the bench |
| 4 | safe | Rose dining room (sc06) and cream alcove (sc07) | 4 | 75 s | 4, comic 3, end 6 | Cream over the whole screen; every chair now faces you |
| 5 | perfume | Lemon room (sc08) | 5 | 40 s | 7 | Perfume turns the world sour; the apron is gone |
| 6 | salt | Red room (sc09) | 6 | 75 s | 8, 10, release | Wiping tears, the door nearer each time |
| 7 | epilogue | Field (sc10) or plate (sc11) | – | 12 s | 1 | House becomes smoke |

Total about 5:55 when everything is read. Expected median 4:30, repeat run under 2:00. Over 6:00 in tests: shorten perfume first.

**Parameters that change every room**

| id | Light | Music (one waltz in 3/4, 84 bpm) | Reverb | Uninvited event |
|---|---|---|---|---|
| field | Violet-orange dusk | Three celesta notes at the bell | Open air | House appears |
| hall | Bright pink, window lattice | Full music box | Wood, 0.5 s | Farthest lamp goes out as you touch the glass door |
| mirror | White-green sun shaft | Full; wind cuts it for 2 bars | Dry, 0.3 s | Wind through a closed window |
| gun | Lilac, lower sun | Low strings missing | Close, 0.35 s | Something walks when you walk, stops half a step late |
| safe | Warmest, widest | Cello joins, celesta missing after the safe | Soft, 0.7 s | Chairs turn |
| perfume | Low amber, long shadows | 30 cents flat, slower | Long corridor, 0.9 s | Knife sharpening behind the wall, on the beat |
| salt | Red sconces only | **Silence** | Tight, dead | Eyes |

## 2. Build contract

### 2.1 Coordinates and units
- Blender/kit: 1 unit = 1 m, Z up, forward = **+Y**. Browser: `(x, z, -y)`.
- Each room has its own local frame. Origin = floor centre of the **back** door opening, on the inner face of the back wall. The front wall inner face is at `y = L`.
- Walls between rooms are 0.16 m thick. Next room origin = (exit door x, L + 0.16).
- Only the current and previous rooms are in memory, plus the next one while a door can open. Rooms may overlap in world space; the inactive one is `visible=false`.

### 2.2 Doors (all interior doors 2, 3, 4, 5, 6)
- Leaf 0.95 × 2.15 × 0.045 m. Casing outer width 1.24, top at 2.30. Hinge on the left seen from the front. Knob at z 1.05.
- **Doors swing away from the walker (push).** Keep the area x −0.5…0.55, y 0…1.0 of every room free of props.
- After passing `y > 1.2` the door closes by itself in 1.4 s and clicks.
- Front face: carved panels plus the pinned paper from the approved image. Back face: one flat lettering field 0.74 × 0.95 m at z 1.05–2.00 with a moulded border, writing painted directly on it. `kit.panel_door()` carves both faces alike today, so add a `back_plain` option.
- Each room exports its own copy: `door_next` (front wall) and `door_prev` (back wall, same model showing its back). Swap copies when the walker crosses the threshold.
- Small enamel plate 9 × 6 cm above the knob: front「押」, back「引」. Present on every door from the glass door on. In the salt room the plate hangs by one screw, scratched but readable at 60 cm.
- **From mirror to salt a framed picture hangs above the back door**: 0.82 × 0.63 m, z 2.42–3.05. The glass door in the hall has none.

### 2.3 Camera
- Eye height 1.57, or 1.54 without shoes. Vertical FOV 75 when aspect < 0.8, 62 when aspect > 1.2, linear between.
- Entry pose: x 0, y 1.25, with the yaw/pitch in the table below. After passing a door the camera eases to it over 0.6 s, but only if the player is not dragging.
- Turn pose: 180° in 0.6 s, steps to y = 2.0, pitch +8°. Door writing and picture are both fully in frame **[computed]**.

**Frame check at entry, % of each object in frame / % of the frame its bounding box covers [computed]**

| Room | Yaw° (right +) / pitch° | 390×844 | 360×640 | 1280×720 |
|---|---|---|---|---|
| hall | +8 / −3 | door 100/13, picture 95/9, lamp 100 | 100, 100, 100 | 100, 100, 94 |
| mirror | −3 / −5 | mirror 100/11, door 92/16, shelf 100, lamp 100, mat 98 | all 100 | 93–100 |
| gun | +4 / −8 | bench 83/14, door 100/15, lamp 100, rail 77 | 93, 100, 100, 100 | bench 99, door 100, lamp 53 |
| safe | −6 / −7 | safe 89/18, arch 89/29, lamp 87 | 98, 100, 87 | 100, 100, lamp 29 |
| safe, alcove stop (0.15, 5.55) | +3 / −14 | bowl 97/13, door 84/35 | 100, 98 | 100, 100 |
| perfume | 0 / −8 | bottle 100, pedestal 100/11, pot 100/7, door 100/17, lamp 100 | all 100 | 98–100 |
| salt | +3 / −3 | door 100/33, jar 100/3 on pedestal 100/9, sconce 100 | all 100 | 99–100 |

In landscape the ceiling lamp may leave the frame; the window or its sun patch is then the visible light source.

### 2.4 Materials and light
- **GLB holds geometry only:** positions, normals, `UVMap`, `LM`, `COLOR_0` and material *names*. `src/materials.js` maps each name to a `MeshStandardMaterial`. Textures load separately and are shared between rooms.
- **Two lightmaps per room**, both Cycles DIFFUSE direct+indirect without colour: `lmA` = sun, sky and windows (2048²); `lmB` = lamps (1024²). Runtime light = `A·uSun + B·uLamp`. This gives lamp sway, flicker and the dark escape version without a third bake.
- `kit.bake()` writes one map and a `range`. Extend it to run twice with the other light group disabled. Store `rangeA`, `rangeB` in `room.json`.
- Bake with metalness 0 for every material, otherwise metal bakes black. At runtime metal uses metalness ≤ 0.6, and specular is multiplied by `mix(0.35, 1.0, lightmap luminance)` so metal does not glow in shade.
- Reflections: at room load, one 128 px cube render from the room centre at z 1.5, through PMREM.
- **Painted edges:** bevel faces get `COLOR_0` = albedo × 1.35, warm, broken by noise. This gives the worn light edges seen on the black door and bench in sc05. All other vertices are white.
- Dynamic objects carry a soft blob shadow plane that follows them. No live shadow maps.
- Shadows are never neutral gray: grade tints the lowest quarter toward `#4A2A55`.
- Texel density: 512 px/m within reach, 256 px/m elsewhere.

**Post, one combined pass:** render to a half-float target with 4× MSAA, then one full-screen shader: tone curve, room grade, lens layer (cream, water, salt), sour tint, vignette. Two extra quarter-resolution blur passes run only while the glasses are off or cream is on the glass.

**Tone targets: luminance of the approved images [measured, 768×512, Rec.709 weights on sRGB values]**

| Image | mean | SD | p2 | p98 |
|---|---|---|---|---|
| sc01 | 160 | 32 | 100 | 224 |
| sc02 | 155 | 37 | 93 | 225 |
| sc03 | 177 | 36 | 98 | 231 |
| sc04 | 182 | 30 | 107 | 237 |
| sc05 | 140 | 57 | 35 | 227 |
| sc06 | 119 | 53 | 37 | 223 |
| sc07 | 169 | 41 | 82 | 232 |
| sc08 | 138 | 43 | 74 | 213 |
| sc09 | 115 | 47 | 49 | 206 |
| sc10 | 161 | 29 | 89 | 212 |
| sc11 | 92 | 72 | 6 | 229 |

Same-camera game renders: mean within ±15, p98 ≤ 240, under 0.5% clipped pixels outside bulbs.

### 2.5 Files and ownership

| Work package | Owns | Delivers |
|---|---|---|
| A Engine | `play/chumon/src/{main,rooms,doors,walk,interact,materials,post}.js` | Loader, camera, doors, unseen-change queue, debug hooks |
| B Field art | `tools/chumon3d/room_field.py`, `room_plate.py` | `field`, `plate` |
| C Rooms 1–3 | `room_hall.py`, `room_mirror.py`, `room_gun.py` | `hall`, `mirror`, `gun` |
| D Rooms 4–6 | `room_safe.py`, `room_perfume.py`, `room_salt.py` | `safe`, `perfume`, `salt` |
| E Lens and finale | `src/{lens,finale,escape,dissolve}.js` | Cream, water, salt, tears, eyes, dogs, smoke, escape |
| F Sound | `src/audio.js`, `tools/chumon3d/sfx/*.py` | 5 |
| G UI and results | `index.html`, `style.css`, `src/{ui,results}.js`, `r/`, `og/` | 6 and result pages |
| H 2D art | `tools/chumon3d/{textures,lettering}.py`, `tex/` | Paintings, notices, backdrops, fonts |

`kit.py` changes go through C only. Room output: `play/chumon/a/<id>/{room.glb, lmA.webp, lmB.webp, room.json}`. Shared textures: `play/chumon/a/tex/`. Text: `src/text.js`, generated from section 3.9 with no retyping.

Debug hooks required on `window.__chumon`: `goto(id)`, `pose(name)`, `state`, `ui(false)`, `set({kept, given, cream…})`, `stats()`. Pose names: `entry`, `turn`, `stop`, plus `ref` = the approved image's camera.

All Blender bakes run under one lock (`flock /tmp/claude-0/s/811223654967/scratchpad/bake.lock`) because the 4 cores are shared. Bake time has not been measured: time the mirror room first and set sample counts from it (start at 64 with denoise).

**Known traps in the existing kit [measured]**
- The proof render `scratchpad/poc/poc_a.png` shows floor tiles too big. In sc04 a tile is about 0.34 m, so use `size=0.68` for `floor_check` in the mirror room.
- Its mirror is outside the portrait frame because it hangs on the side wall. That is why the mirror moves to a diagonal wall here.
- Its ceiling is too orange and the lamp shade clips. Lower the shade emission until p98 ≤ 240.
- `ornate_mirror_01` is only 0.49 × 0.74 m and faces −Y. `round_wooden_table_01` is 1.40 m wide.
- `grass_medium_01` has 1.6 million polygons, `island_tree_01` 3.7 million, `tree_small_02` 4.7 million. Do not use them.

## 3. Rooms

**Poly Haven models used** (all ids present in `poc/models.json`; ornate surfaces are repainted with our textures, raw scans would clash):

| id | Native size mm / polygons | Use | Triangle limit after decimation |
|---|---|---|---|
| `ornate_mirror_01` | 486×26×744 / 14,246 | Mirror, scaled ×1.75 → 0.85 × 1.30 m | 9k |
| `fancy_picture_frame_02` | 661×89×771 / 35,102 | Large hall picture, turned 90°, → 1.60 × 1.25 m | 9k |
| `fancy_picture_frame_01` | 603×20×464 / 938 | Picture above doors, ×1.36 → 0.82 × 0.63 m | 1k |
| `bolt_action_rifle_7_62` | 1231×67×205 / 19,985 | Your gun and his gun. Remove the scope if it is a separate part | 8k, instanced |
| `round_spectacles` | 158×149×46 / 11,810 | Your glasses | 5k |
| `side_table_tall_01` | 384×384×761 / 6,408 | Small stand in the perfume room | 4k |
| `stone_01` | check on import | Boulders by the path, instanced | 0.6k each |

Everything else is modelled in Blender. Rejected after checking: `fishermans_hat` (soft bucket hat, the images show a felt hat with a band), `dining_chair_02` (modern leather, the images show bentwood), `Chandelier_01` and `brass_candleholders` (not in any image).

Node naming: static merged parts `<id>_static_*`. Everything interactive or animated is a separate node with its pivot at its real hinge or hook, named as listed.

### 3.0 `field` — field, house and porch

**Plan.** House door plane at y = 0, facing −Y. Player starts at (0, −15) looking **away** from the house (−Y). S-shaped path 1.4 m wide, side swing ±1.6 m, from y −15 to −2.4. Playable strip about 8 × 17 m, bounded by dense pampas.

**House (sc01), all modelled:**
- White brick gable, 6.0 m wide and 7.5 m high, with a curved baroque outline and finial, leaded round window ⌀1.0 at z 5.4.
- Wing to the left 3 m, to the right 8 m, eaves at 3.4 m. Purple hipped roof with standing seams, two dormers, brick chimney.
- Glazed bay on the right 3.6 m wide, inside it warm card with lamps and curtained tables set 1 m back. Arched windows left and right of the entrance.
- Domed purple canopy, radius 2.0, on two posts, with a hanging globe lamp. Stone step 0.15 m. Red autumn shrubs, low stone wall.
- Entrance (sc02): opening 1.80 × 2.40 m, green double doors, each glass 0.62 × 1.45 m, gold scrollwork as thin relief, long brass handles, fanlight above. Lanterns at x ±1.35, z 1.95.
- Sign board 1.40 × 0.80 m hanging from the canopy at y −2.0, z 2.65–3.45. At 5 m, 山猫軒 is about 33 px per character.

**Landscape:** painted sky panorama, 3 mountain layers separated by haze, dead branching tree at (−2.2, −20) used again in the ending, boulders. Pampas: 5 clump meshes of curved plume cards with alpha-to-coverage, about 900 instances, denser along the path edge so it is never visible as a line. Wind in the vertex shader.

**Light:** sky `#C494CC` to `#FBA6AE`, low orange sun behind the mountains from −Y left, lanterns and windows 2700 K. Colours sampled from sc01: path `#C79391`, roof `#9663A3`, far mountains `#868BD0`.

**Nodes:** `field_house` (whole house, hidden until the bell), `field_door_L`, `field_door_R`, `field_lantern_L/R`, `field_globe`, `field_sign`, `field_smoke`, `field_grass_*`, `field_winlight` (material uniform per window group for the lights going out), `field_tree`, `field_leads` (two dog leads with collars in flattened grass at (0.5, −16.6)), `field_pawtrail` (paw prints that end at the leads). For the ending: `end_coat`, `end_hat`, `end_shoe_L/R`, `end_wallet`, `end_glasses`, `end_pin`, `end_smoke`, all hidden at start.

**Sight-lines.** Start, looking −Y: pampas in the lower third, leads and tree centre-left, mountains, sunset. Reveal at yaw 0, pitch +4: gable covers 57% of the width **[computed]**. Porch stop at y −3.4: both door leaves fill 83% of the width **[computed]**.

**Load:** the hall streams in while the player walks the path, and is then the real room seen through the glass.

### 3.1 `hall` — sc03

| Item | Value |
|---|---|
| Size | x −1.30…1.30, L 6.0, H 3.4 |
| Exit door | Blue, x 0, y 6.0 |
| Windows | Left wall, centres y 2.4 and 4.8, 1.3 wide, z 0.95–2.60, reveal 15 cm. Lace café curtains to z 1.75 |
| Hero | Large picture on the right wall, y 3.7–5.3, z 1.35–2.60: relief plate, fork, knife on rose ground |
| Lamp | (0.2, 3.6), shade bottom z 2.35 |
| Surfaces | `wall_0` stripes, rose-brown wainscot h 0.92, `floor_check` at 0.36 m tiles, `m_plaster` ceiling, cornice |
| Light start values | Sun from left, strength 5, `#FFDDB0`, 35° high; sky `#8FB4FF` 0.9; lamp 24 W `#FFCF94` |
| Backdrop | Day, blue sky, wooden village roofs |
| Detail | Floor worn in a strip leading inward only |

Nodes: `door_prev` (glass double, `door_prev_L/R`), `door_next`, `hall_lamp`, `hall_curtain_1/2`, `hall_picture`, `hall_farlamp`.
Idle: lamp sway ±1.2°, curtain swell, dust in the sun shaft.

### 3.2 `mirror` — sc04. **Quality gate room**

| Item | Value |
|---|---|
| Plan | x −1.50…1.50, L 5.2, H 3.2, with a **45° wall** from (−1.50, 3.90) to (−0.20, 5.20) |
| Exit door | Cream, **x +0.60**, y 5.2 |
| Hero | Mirror on the 45° wall, centre (−0.87, 4.53), z 1.15–2.45 |
| Shelf | Below it, 0.95 × 0.24 m, top z 1.00, brackets. Brush, long handle, 0.36 m, pale bristles |
| Window | Right wall, y 1.9–3.4, z 0.95–2.60. Lace curtains on brass rings, one blowing inward |
| Mat | Coir mat with iron boot scraper, (0.60, 4.68), 0.80 × 0.50 m |
| Lamp | (0.1, 3.6), shade bottom z 2.35 |
| Surfaces | `wall_1b` lightened to the sage of sc04, repeat 0.64 m; cream wainscot h 0.92; `floor_check` size 0.68 |
| Light start values | Sun from right, strength 5.5, `#FFDBA8`, 32° high, lattice falling over floor and door; sky `#8CADFF` 0.9; lamp 28 W `#FFCC8C` |
| Backdrop | Day, blossom, red roof |

**Mirror:** planar reflection 384 × 512, every second frame, only while on screen. Painted-glass distortion. Where the player would stand there is an oval of breath fog that follows them, so there is never a figure. The reflection draws `mirror_doorghost`: from the moment the brush is gone, the blue door stands **open in the mirror only**.

Nodes: `door_prev`, `door_next`, `mirror_glass`, `mirror_doorghost`, `mirror_brush`, `mirror_shelf`, `mirror_mat`, `mirror_curtain_1/2` (morph targets `rest`, `blow`, `gust`), `mirror_lamp`, `mirror_picture`, `mirror_leaf_1…4`.

### 3.3 `gun` — sc05

| Item | Value |
|---|---|
| Size | x −1.35…1.30, L 5.6, H 3.3, dark beams with underside at 3.12 |
| Exit door | Black lacquer, **x −0.40**, y 5.6, 1 large panel above 2 |
| Windows | Left wall, centres y 2.0 and 4.2, 1.0 wide, z 0.95–2.55, lace drapes with tassel ties |
| Hero | Black lacquer bench, x 0.65–1.25, y 3.1–5.3, top z 0.78, turned legs, stretchers, worn gold edges |
| On the bench | Gun cradle, felt cartridge block with **six holes** |
| Hook rail | Right wall, y 3.9–5.3, z 1.75, six brass hooks |
| Under the bench | Nine pairs of old shoes in a neat row, grey with dust, different sizes |
| Floor | Pink check 0.32 m. Three sets of claw gouges with normal and AO detail, varied depth, running toward the door |
| Lamp | (0, 3.6), shade bottom z 2.40 |
| Surfaces | `wall_2`, plum wainscot h 0.92, lacquer roughness 0.18 |
| Light start values | Sun from left, strength 4, `#FFC9A0`, 26° high; sky `#B7A4FF` 0.8; lamp 24 W `#FFC58A` |
| Backdrop | Late afternoon, snow mountain |

Nodes: `door_prev`, `door_next`, `gun_yours`, `gun_his`, `gun_belt`, `gun_round_1…6`, `gun_hat_yours`, `gun_hat_his`, `gun_coat_yours` (morph `hang`, `swing`), `gun_coat_his`, `gun_shoe_L/R`, `gun_hook_1…6`, `gun_lamp`, `gun_curtain_1…4`, `gun_picture`.
`gun_his`, `gun_hat_his` and `gun_coat_his` appear while unseen, always just before you do the same act. This is the only way the other gentleman is ever visible.

### 3.4 `safe` — dining room sc06 and cream alcove sc07

| Item | Value |
|---|---|
| Dining room | x −1.50…2.60, y 0…5.0, H 3.6, two dark beams |
| Arch | Wall y 5.0–5.2, opening x −0.80…1.00, h 2.50, dark wood casing with the fan-light of sc06 above |
| Alcove | x −1.10…1.90, y 5.2…8.2, H 3.2, polished dark boards that reflect |
| Exit door | Cream-white, worn, **x +0.75**, y 8.2 |
| Hero 1 | Safe, centre (−0.95, 4.00), turned −20°, 0.85 × 0.85 × 1.40 m. Rounded body, gold line, crown and laurel, 3 bolts, 3 shelves, clover key. Middle shelf: velvet tray with four recesses: pin, pair of cufflinks, wallet, **two joined circles** |
| Hero 2 | Glass bowl ⌀0.60 with two handles, z 0.78–1.10, on a white turned pedestal, centre (0.0, 7.10) |
| Tables | Round ⌀0.85, h 0.72, lace cloth: (1.45, 3.30) and (1.95, 4.35). Table 1: rose vase, **two teaspoons**. Three bentwood chairs, seat 0.45 m |
| Blackboard | 1.30 × 0.95 m, crowned frame, right part of the arch wall, centre (1.85, 5.0), z 1.80 |
| Windows | Left wall, centres y 1.7 and 3.2, 1.2 wide, rose drapes with gold tassels. Alcove: left wall, y 6.7, with lace |
| Lamps | (0.1, 3.4), shade bottom z 2.45; alcove wall lamp (−0.75, 8.2), z 2.05 |
| Surfaces | `wall_3b` lattice; alcove new `wall_3c` rose damask; mahogany wainscot h 0.95; `floor_plum` at 0.38 m |
| Light start values | Sun from left, weak 2, `#FFB98A`; sky `#C6A2E8` 0.6; lamp 45 W `#FFC27A`; alcove lamp 22 W `#FFD0A0` |
| Backdrop | Blossom branches at dusk |

Deviation from sc06, on purpose: its glazed end door becomes an open arch, because the book has only one door here and the cream room must be visible from the safe.

Nodes: `door_prev`, `door_next`, `safe_door`, `safe_key`, `safe_bolt_1…3`, `safe_tray`, `safe_pin`, `safe_cuff_1/2`, `safe_wallet`, `safe_glasses`, `safe_spoon_1/2`, `safe_chair_1…3`, `safe_board_chalk` (texture index 0 empty, 1 drawing of two small hats on a plate), `cream_bowl`, `cream_fill` (morph `full`, `half`, `empty`), `cream_drape` (cloth to wipe on), `safe_lamp`, `cream_lamp`, `safe_picture`.

### 3.5 `perfume` — sc08

| Item | Value |
|---|---|
| Size | x −1.40…1.40, L 5.2, H 3.2, beams with underside at 3.08 |
| Exit door | Dark red-brown, x 0, y 5.2 |
| Hero | Fluted white pedestal (0, 3.3), ⌀0.42, h 1.00. Gold ribbed perfume bottle 0.24 × 0.32 m with pink faceted stopper, lit from inside |
| Pot | `side_table_tall_01` at (−0.69, 3.94), lace mat, small lidded cream pot with lemon |
| Apron | Hook board on the right wall, (1.40, 4.6), z 1.75 |
| Windows | Left wall, centres y 1.8 and 3.5, 1.4 wide, z 0.95–2.75, lace café curtains |
| Floor | Boards, rose runner 1.3 m wide |
| Lamp | (0, 4.2), shade bottom z 2.35 |
| Surfaces | `wall_4b`, motif about 0.35 m; mahogany wainscot h 0.95 |
| Light start values | Sun from left, strength 6, `#FF9E52`, 16° high, long bars over the runner; sky `#FFB0B0` 0.5; lamp 20 W; bottle 6 W `#FFC24A` |
| Backdrop | Sunset, pink peaks, timber house |

Nodes: `door_prev`, `door_next`, `perf_bottle`, `perf_stopper`, `perf_pot`, `perf_potlid`, `perf_apron`, `perf_hook`, `perf_lamp`, `perf_curtain_1/2`, `perf_picture`.

### 3.6 `salt` — sc09

| Item | Value |
|---|---|
| Size | x −1.50…1.50, L 5.2, H 3.8, vaulted over the door |
| Last door | x 0, y 5.2, leaf 1.15 × 2.50 m, dark plum. Arched surround 1.70 wide, 3.0 high, pilasters, shell pediment |
| On the door | Silver fork and knife in relief, z 1.75–2.35. Two keyhole plates 0.27 × 0.44 m at x ±0.20, centre z 1.38, with **real openings**, round part ⌀0.17. Lower panel z 0.35–0.95 with silver lettering |
| Eyes | Balls ⌀0.13, 0.10 m behind the holes: blue iris, slit pupil, catchlight, lids. At 2 m each opening is about 47 px wide in portrait |
| Hero | Blue-and-white salt jar with lid, 0.34 × 0.35 m, on fluted pedestal (0.72, 3.72), h 0.95 |
| Walls | `wall_5b` stripes without printed plates; 14 real relief plates and 18 real shakers, irregular, on their own nodes |
| Window | Left wall, y 2.2–3.4, z 0.95–2.60, lace with red bow |
| Sconces | (±0.98, 5.08), z 2.10, petal glass on brass arms |
| Surfaces | Wine wainscot h 0.95, `floor_red` at 0.24 m |
| Light start values | Window dusk `#C08BD8` 0.4, no sun; sconces 16 W each `#FF9A5C` |

Nodes: `door_prev`, `salt_door`, `salt_eye_L/R`, `salt_lid_L/R` (eyelids), `salt_jar`, `salt_jarlid`, `salt_plate_1…14`, `salt_shaker_1…18`, `salt_sconce_L/R`, `salt_curtain`, `salt_picture`, `salt_pawtrail` (timed decal strip), `salt_spill` (spreading salt, morph).

### 3.7 `plate` — sc11
Black void. Table 1.6 m with folded cloth, one white plate, fork, knife, napkin, one petal lamp above, the two black door leaves at the sides. Nodes: `plate_lamp`, `plate_cloche`, `plate_door_L/R`.

### 3.8 Pictures above the doors (one painter, one composition, 512 × 392)

| Room | Picture |
|---|---|
| hall (large, side wall) | Empty plate, fork, knife |
| mirror | The same plate, a folded napkin beside it |
| gun | Salad leaves laid out on the plate |
| safe | Leaves with **two hollows in the middle** |
| perfume | Cream piped round the hollows, a cruet beside the plate |
| salt | Plate gone. Bare tablecloth |

Nobody mentions them, and the game never points at them.

### 3.9 Text
`／` = line break. Every SIGN and LINE is verbatim from `story.txt` once `／` is removed. Do not add or drop punctuation.

**Signs.** Char height is the design size on the object. Two typefaces only (6.1).

```
SIGN|board|canopy sign, white and gold on plum enamel|RESTAURANT／西洋料理店／WILDCAT HOUSE／山猫軒
SIGN|glass_front_L|gold leaf on glass, 8.5cm|どなたもどうか／お入りください。
SIGN|glass_front_R|gold leaf on glass, 8.5cm|決してご遠慮は／ありません
SIGN|glass_back_L|gold leaf on glass, 9cm|ことに肥った／お方や若い／お方は、
SIGN|glass_back_R|gold leaf on glass, 9cm|大歓迎／いたします
SIGN|blue_front|yellow on dark blue card, 6cm|当軒は注文の／多い料理店ですから／どうかそこは／ご承知ください
SIGN|blue_back|yellow paint on the leaf, 7cm|注文はずいぶん／多いでしょうが／どうか一々／こらえて下さい。
SIGN|mirror_front|red ink on curled paper, 5cm|お客さまがた、／ここで髪を／きちんとして、／それからはきものの／泥を落してください。
SIGN|mirror_back|dark red paint on cream leaf, 8cm|鉄砲と弾丸を／ここへ／置いてください。
SIGN|black_front|black ink on pinned paper, 6cm|どうか帽子と／外套と靴を／おとり下さい。
SIGN|black_back|white paint on black lacquer, 6cm|ネクタイピン、／カフスボタン、／眼鏡、財布、／その他金物類、／ことに尖ったものは、／みんなここに／置いてください
SIGN|cream_front|rose ink on torn paper, 6cm|壺のなかの／クリームを／顔や手足に／すっかり塗って／ください。
SIGN|cream_back|rose paint on cream leaf, 7cm|クリームを／よく塗りましたか、／耳にもよく／塗りましたか、
SIGN|perfume_front|gold on dark paper, 5cm|料理はもうすぐ／できます。／十五分とお待たせは／いたしません。／すぐたべられます。／早くあなたの頭に／瓶の中の香水を／よく振りかけて／ください。
SIGN|perfume_back|cream paint on dark leaf, 6cm|いろいろ注文が多くて／うるさかったでしょう。／お気の毒でした。／もうこれだけです。／どうかからだ中に、／壺の中の塩をたくさん／よくもみ込んで／ください。
SIGN|last_front|silver inlay, 6cm|いや、わざわざ／ご苦労です。／大へん結構に／できました。／さあさあおなかに／おはいりください。
```

Portrait scale **[computed]**: 275 px/m at 2.0 m, 367 px/m at 1.5 m, 524 px/m at 1.05 m. So 6 cm letters are 16.5 px at the turn pose, 22 px at 1.5 m and 31 px in the lean-in. `mirror_front` and `perfume_front` are read at 1.5 m or closer (18 px).

**Dialogue.** C = the other gentleman, voice behind your shoulder, caption right-aligned. Y = you, caption left-aligned. N1, N2 = the two voices behind the keyholes.

```
LINE|field.start|C|どうも腹が空いた。
LINE|field.leads|Y|ああ困ったなあ、／何かたべたいなあ。
LINE|field.sign|C|ここはこれで／なかなか開けてるんだ。
LINE|field.porch|C|このうちは料理店だけれども／ただでご馳走するんだぜ。
LINE|hall.back_read|C|君、ぼくらは／大歓迎にあたっているのだ。
LINE|hall.back_read2|Y|ぼくらは両方兼ねてるから
LINE|hall.door|C|どうしてこんなにたくさん／戸があるのだろう。
LINE|mirror.front_read|C|作法の厳しい家だ。
LINE|gun.back_read|C|なるほど、鉄砲を持って／ものを食うという法はない。
LINE|gun.shoes_seen|C|よほど偉いひとが／始終来ているんだ。
LINE|gun.front_read|C|どうだ、とるか。
LINE|gun.front_read2|Y|仕方ない、とろう。
LINE|safe.locked|C|勘定は帰りに／ここで払うのだろうか。
LINE|safe.locked2|Y|どうもそうらしい。
LINE|safe.cream_read|C|クリームをぬれというのは／どういうんだ。
LINE|safe.cream_read2|Y|ひびがきれるから、／その予防なんだ。
LINE|perfume.ears|C|あぶなく耳に／ひびを切らすとこだった。
LINE|perfume.poured|C|この香水は／へんに酢くさい。
LINE|perfume.poured2|Y|まちがえたんだ。
LINE|escape.start|C|ぼくはもう／戻ろうとおもう。
LINE|salt.read|C|どうもおかしいぜ。
LINE|salt.read2|Y|ぼくもおかしいとおもう。
LINE|salt.realise|C|沢山の注文というのは、／向うがこっちへ注文してるんだよ。
LINE|salt.push|C|遁げ……。
LINE|salt.v1|N1|だめだよ。／もう気がついたよ。
LINE|salt.v2|N2|あたりまえさ。／親分の書きようがまずいんだ。
LINE|salt.v3|N1|どうせぼくらには、／骨も分けて呉れやしないんだ。
LINE|salt.v4|N2|お皿も洗ってありますし、／菜っ葉ももうよく塩でもんで／置きました。
LINE|salt.v5|N1|それともサラドは／お嫌いですか。
LINE|salt.v6|N2|そんなに泣いては折角の／クリームが流れるじゃありませんか。
LINE|salt.salting|N1|はやくいらっしゃい。
LINE|salt.dogs|SFX|わん、わん、ぐゎあ。
LINE|salt.dogs2|SFX|にゃあお、くゎあ、ごろごろ。
LINE|end.hunter|SFX|旦那あ、旦那あ、
LINE|end.kamikuzu|narration|顔だけは、東京に帰っても、／お湯にはいっても、／もうもとのとおりに／なおりませんでした。
```

**NEW strings (not in the book, need the user's OK):**
- `escape.caught` N1:「お客さん、こちらです。」
- `salt.pulled` N2:「…あ。」
- `salt.locked` N1:「親分、しめられました。」
- enamel plates「押」「引」

A LINE has at most 2 caption lines of 18 full-width characters. `salt.v4` and `end.kamikuzu` are shown as two consecutive captions (2 + 1 and 2 + 2 lines). A line belongs to its room and trigger; it is dropped, never queued, when the trigger is no longer valid.

## 4. Interactions

### 4.1 Input

| Action | Touch, one thumb | Mouse / keyboard |
|---|---|---|
| Look | Drag | Drag; arrow keys |
| Walk | Tap floor or object: walk there. Hold still 0.25 s: walk forward, slide to steer | Click; W A S D |
| Turn round | Brass button「ふりむく」, 56 px, bottom right | Same; Space |
| Step up to an object | Tap it | Click; E on the nearest one in view |
| Handle | Drag the object, or drag from the screen edge that holds it | Drag |
| Step back | Same button, now「はなれる」; tap outside | Same; Esc |
| Open the door ahead | Swipe **up** on it, or tap | Drag up; E |
| Pull the door behind | Drag **down** on it. A tap or an upward swipe pushes: it rattles and stays | Drag down; S + E |

- Walk 2.0 m/s, 1.7 barefoot. Escape 2.7 / 2.2.
- A press counts as a drag after 10 px. Handling mode turns look-drag off.
- Hit areas are at least 48 CSS px. An object can be tapped only within 12° of the ray and in clear sight.
- Collision: circle radius 0.25 against wall segments and prop boxes from `room.json`. Tap-walk goes around the perfume pedestal by two waypoints.
- **Every gesture has a fallback:** after two failed tries, or always with「かんたん操作」on, holding the object for 1 s performs it.

### 4.2 Feedback contract
- Response in the same frame. Sound follows finger speed. Something falls, smears or moves for every stroke.
- Correct strokes raise `purr` by 0.1 toward its room level.
- Completion, within 1.5 s: object settles, lamp warms 10%, notice ink turns glossy, latch clicks on the door ahead.
- Failure is answered by the object. The door rattles; on the notice, the words still unmet darken and swell for 1 s (per-line uniform). No system message.
- **Help:** at 20 s without progress the needed object makes its sound; at 35 s it moves slightly; at 55 s lamplight falls on it. Doubt is never hinted.

### 4.3 State machines
Format: STATE —input→ STATE | success feedback | failure feedback.

**M0 Reveal (field)**
- `TITLE` —「あるく」→ `FREE` | title fades, first wind gust.
- `FREE` — 8 s, or the leads viewed for 1.5 s → `BELL` | small service bell behind the player, `ふりむく` glows.
- `BELL`: `field_house.visible = true` only while the house volume is outside the frustum by 10°. If the player is already looking there, wait and ring again every 5 s.
- `BELL` — turn → `HOUSE` | windows light one after another over 1.6 s; the grass in front springs upright; C line on approaching the sign.
- No turn after three bells: the camera turns by itself in 1.2 s, once.
- `HOUSE` — walks back beyond y −15 and stays 4 s facing away → ending `kanban`.

**M1 Doors ahead** (`LOCKED`, `READY`, `OPENING`, `PASSED`, `SHUT`)
- `LOCKED` — push → `LOCKED` | knob turns 15°, latch rattles, 4.2 failure feedback. If the unread order is behind the player, a knock comes from behind and the turn button glows.
- `READY` — push → `OPENING` (2.4 s: knob, latch, light through the gap, accelerating swing, small settle) → `PASSED` at y > 1.2 → `SHUT` (1.4 s, click). The click is heavier in every room.
- Glass door: both handles, push. Wind stops within 0.2 s of the click.
- Preconditions: glass none; blue none; cream-white `mirror done`; black `gun and clothes done`; alcove door `safe locked and cream done`; perfume door `ears and perfume done`.

**M2 Door behind** (from hall on)
- `SHUT` — tap or swipe up → rattle, stays | plate「引」catches the light for 0.5 s.
- `SHUT` — drag down 40 px → `AJAR` 12° | first doubt of any kind: `firstDoubt = doors passed`, purr stops for 1 s. Behind the gap: dark, breathing.
- `AJAR` — release → shuts by itself.
- `AJAR` — drag down 160 px or more → `OPEN` → player steps through → escape (section 5.1).

**M3 Mirror room.** Flags `hair`, `mud`, `brushBack`.
- Since the field, a leaf, two burrs and a plume tuft have been stuck at the top edge of the view.
- `mirror_brush` — tap → held at the lower right.
- Hair: four downward strokes ≥ 120 px in front of the mirror. Each loosens one piece, which falls past the glass onto the shelf | bristle sound by speed | too short: bristles tickle, nothing falls.
- Mud: muddy prints appear under every step from the start. Tap the mat → look down at it. Six side-to-side strokes ≥ 60 px | clods drop, the next step leaves no print | the word 泥 darkens at the door.
- Both done: drag the brush to the shelf, or tap the shelf. → `VANISH`: the brush blurs, thins and is gone in 1.4 s while in view; 0.8 s of nothing; then gust 1.6 s: curtain horizontal, lamp swings, sun patches move, leaves spin up, paper flaps, door bangs open.
- Brush put back too early: it stays an ordinary brush.

**M4 Gun room.** Flags `gun`, `rounds 0–6`, `hat`, `coat`, `shoeL`, `shoeR`. The black door's order becomes active only after `gun` and six rounds.
- Until here the rifle muzzle is visible at the right edge (≤ 4% of the frame) and sways while walking.
- Gun: at the bench, drag from the right edge to the cradle | strap slides, heavy wooden landing, view rises 1 cm | released early: slides back to the shoulder.
- Belt: drag up from the bottom edge to the block | rounds stand up one by one with small clinks: five. The sixth hops off, rolls and goes under the bench.
- Sixth round: tap the dark under the bench, or drag the view down → crouch to z 0.45 | the shoes are seen, C line | tap the round, it returns to the block. With five rounds the door only rattles.
- Hat: drag down from the top edge to any free hook | the view gets lighter at the top; the hat swings. Off target: it drops and hops back to your head.
- Coat: drag up from the bottom centre to a hook | heavy cloth, swings on its own weight.
- Shoes: drag up from the lower left and lower right corners, one each | eye height drops 3 cm, footsteps become ぺたぺた.

**M5 Safe.** Flags `pin`, `cuffs`, `wallet`, `glassSlot`, `locked`; pocket holds up to 4 small objects shown at the bottom edge.
- Stepping up to the safe: pin, two cufflinks and wallet lie along the bottom edge. Drag each to its recess | velvet thud, purr | wrong recess: slides back.
- `safe_door` — swipe to close → bounces open while a recess is empty; the empty recess of two joined circles glints.
- **Glasses:** thin wire rims have been visible in the upper corners since the field (≤ 3% of the frame). At the safe, drag down from the top edge | everything beyond 1.5 m goes soft in 0.6 s.
  - Drop in the recess → `glassSlot = glasses`.
  - Drop at the bottom edge → kept, `firstDoubt`. The view is sharp again. The recess is still empty.
  - Two teaspoons from table 1, taken by dragging them to the bottom edge, fit the two circles → `glassSlot = spoons`.
- All four full: door closes with a thud; turn the key clockwise, 90° arc or horizontal drag 120 px → `locked`, ぱちん.
- Key: drag it to the bottom edge → kept, `firstDoubt`. If left, it is gone the next time it is unseen.
- After locking, while unseen: `safe_board_chalk` → drawing of two small hats on a plate.

**M6 Cream.** Lens layer: 256 × 554 buffer with height, wetness and salt. Zones: 6 × 12 grid.
- Tap the bowl → view as sc07. Drag from the bowl onto the glass: thick ridges at the stroke edge, slow levelling, moving highlight. A scoop lasts about 900 px of stroke.
- Done when 80% of the zones are covered. The gaps show the room, so no meter | then a blink of 0.25 s, the cream thins, smears stay on the rim of the view for the rest of the game.
- **Eating (never prompted, any time):** drag a scoop to the bottom edge | small wet smack, colours richer for 2 s. Five mouthfuls empty the bowl. `creamEaten` counts them. It never blocks the door.
- `cream done`: knobs are slippery. The door ahead slides back once, then opens.
- While the glass is white, `safe_chair_1…3` turn to face the bowl. Seen on leaving the bowl or looking back.

**M7 Perfume room.** Flags `earL`, `earR`, `poured`.
- Pot: lift the lid, take cream, rub in the outer 18% of the screen, 1.2 s in total per side | that ear goes muffled, then clears and hears the purr from the next room | rubbing the middle leaves a dab that slides down.
- Bottle: pull the stopper up 80 px; drag the bottle to the top edge; shake, five reversals of ≥ 60 px | drops run down the glass and cut through the cream, the frame turns sour yellow-green for 3 s and keeps a faint rim tint, the roses on the runner curl | before the ears are done, the stopper slips.
- While you do it, `perf_apron` is gone when next seen; `perf_hook` still swings.

**M8 Salt room.** See 4.4.

### 4.4 Finale (75 s)

| Phase | Time | What happens | Player can |
|---|---|---|---|
| F1 Silence | 0–8 s | Door clicks. No music, no purr, only ぺたぺた and breath. Eyes shut, keyholes black | Look, walk, touch the jar |
| F2 The order | until read, at most 15 s | `perfume_back` behind the player; picture is a bare cloth. `salt.read`, `salt.read2`, `salt.realise` | Turn. If not turned after 12 s, one knock behind |
| F3 がたがた | 6 s | Jar lid, then every plate and shaker on the wall rattles. Vibration where supported | Push the back door: it does not move. `salt.push` |
| F4 Eyes | on next look at the last door, or after 6 s | Two clicks, lids open, sconces light the silver. Pupils narrow, blink, follow the finger and then the camera. Purr returns, two throats, two positions | Everything below |
| F5 Choice | up to 40 s | Voices `v1`–`v6` answer what the player does | See table |

| Choice in F5 | Input | Result |
|---|---|---|
| Rub in salt | Three handfuls from the jar over the glass. Crystals stick to the cream and ring | The most pleasant feedback of the game, the waltz comes back whole. `salt.salting`. After the third the last door opens by itself → `kekko` |
| Do nothing, or wipe | Tears rise from the bottom edge 8 s after the eyes open. Wipe down or across | Each wipe clears the glass and shows a changed room, see below → `kamikuzu` |
| **Pull** the back door | Drag down (M2) | It opens. `salt.pulled` → escape run → `hikeba` |
| Use the key, if kept | Drag it from the bottom edge to a keyhole, then turn | ぱちん. Both eyes shut in surprise. `salt.locked` → `heiten` |

**Tears.** If the player does not wipe, they spill by themselves every 7 s.
1. The two eyes have changed keyholes. `v1`, `v2`.
2. The last door is ajar by 10 cm. `v3`, `v4`.
3. All 14 plates have turned to face the player. A knife glints in the gap. `v5`.
4. The door is half open, a white cloth in the dark. `v6`.
5. The keyholes are empty. No sound for 1.2 s.

**Dogs, 7 s, nothing visible but traces.** `salt.dogs` from behind. The back door bursts off its latch. The jar falls, salt sweeps over the red floor. Two trails of large paw prints run in, circle the player and throw up salt at each step. One bark. The last door slams open, the prints vanish into the black. `salt.dogs2`.

**Dissolve, 3.5 s, one uncut shot.** Plates puff out first, then wallpaper, beams and doors from the top down; smoke is pulled sideways. The red floor becomes grass. The last thing left is one lit sconce in the air. One noise-threshold uniform over the already loaded field.

## 5. Escape, endings, sound

### 5.1 Escape
Starts by walking through the pulled back door from any room. No dialog, no confirm. `escape.start` plays once.

**Route is always short, because the house folds:** previous room (skipped from hall and mirror) → hall → glass door → outside. Rooms are the same models with `uLamp = 0.03`, `uSun = 0.25` and a blue grade.

| From | Rooms crossed | Doors to pull | Typical time |
|---|---|---|---|
| hall | hall | glass | 8–12 s |
| mirror | hall | blue, glass | 12–16 s |
| gun, safe, perfume, salt | previous room, hall | 3 | 18–30 s |

- **The dark follows.** It starts 4 m behind after 3 s. Lamps go out one by one, with claws on wood and the purr in the dark. Start at 1.35 m/s; with perfume on, 1.55 (they can smell you). Tune so that 50–60% of first tries succeed.
- **Each door:** drag down. Creamed hands slip: a fast pull (> 700 px/s) slides off with a squeak, a slow one works. Wiping once on `cream_drape` or a curtain ends this.
- **No shoes:** slower, loud footsteps. **No glasses:** soft beyond 1.5 m.
- **Gun room:** shoes and coat still hang there. One tap each, 0.8 s each.
- **Last gag:** the glass door does not open when pushed. Pull.
- **Caught** when the dark passes the player for 1.5 s: last lamp out, 1 s black, `escape.caught`, the player stands in the salt room at F1. No retry screen. The salt room's back door is then truly stuck. Caught before the cream: everything still worn counts as taken (muzzle, rims and bottom row disappear), no cream is on the glass, and `v6` is skipped. Escapes from hall and mirror are too short to be caught: the dark only shuts the door behind you.

### 5.2 Endings (8)
Precedence top to bottom.

| id | Title | Doors passed | Condition | Epilogue, 5–10 s |
|---|---|---|---|---|
| `kanban` | 看板で帰った人 | 0 | Walked away from the house | Lights go out one by one; on the next look only grass |
| `heiten` | 山猫軒、閉店 | 6 | Key turned in the last door | House dissolves; one door stands alone in the grass, rattling, locked |
| `hikeba` | 引けばよかった | 6 | Pulled the salt room's back door and got out | The open door stands in the field, plate「引」in the light |
| `kekko` | 大へん結構なお客 | 7 | Rubbed in the salt | `plate` scene; the camera glides forward; the cloche comes down |
| `kamikuzu` | 紙くずの顔 | 6 | Refused; the dogs came | Field sc10, own things on the branch; `end.hunter`, `end.kamikuzu` |
| `cream` | クリームまみれのお客 | 4–5 | Escaped after the cream | White footprints behind you are licked away one after another |
| `tebura` | 手ぶらのお客 | 3–4 | Escaped after giving up the gun or more | Your things are already in the tree |
| `utagai` | うたぐりぶかいお客 | 1–3 | Escaped with everything still on | The house lamps go out politely behind the grass |

In every field epilogue, only what was really handed over hangs in the tree or lies in the grass.

**Diagnosis inputs:** `firstDoubt` (number of doors passed at that moment, 1–6, or unset), `kept` (glasses, key, shoes taken back), `creamEaten`.

**Personal line,** first match wins:
1. key kept:「金庫の鍵を、持って帰った。」
2. glasses kept:「眼鏡だけは渡さなかった。」
3. creamEaten = 5:「クリームを、ぜんぶたべた。」
4. shoes taken back:「靴だけは取りに戻った。」
5. creamEaten 1–4:「クリームを、こっそりなめた。」
6. firstDoubt set:「○枚目の扉で、手がとまった。」
7. otherwise:「さいごまで、いちども疑わなかった。」

**Replay:**「もう一度」resets state without a page reload, under 3 s.「途中の扉から」starts at any room already reached, with the things that would have been given up.

### 5.3 Sound
Offline synthesis in Python (modal, granular and filtered noise) to AAC, mono 64 kbps, total ≤ 1.2 MB. Items marked *live* are WebAudio graphs driven by finger speed or state. Raw square or sawtooth oscillators are banned as finished sounds. Positioned sounds use a panner. All sound starts on the first tap; everything is understandable when muted.

| id | Position | Description |
|---|---|---|
| `wind` live, `gust` | Around | Pink noise, slow moving band-pass; どう as a rising swell |
| `grass` live, `leaves`, `treeknock` | Around / behind | ざわざわ, かさかさ, ごとんごとん |
| `bell` | Behind | Small brass service bell, 2 partials beating |
| `step_dirt`, `step_tile`, `step_wood`, `step_bare` | Below | 4 variants each; ぺたぺた for bare |
| `step_other` | Behind, right | The other gentleman; from the gun room also a third step, half a beat late |
| `knob`, `latch`, `creak`, `shut_1…6`, `rattle` | Door | Shut gets heavier by room |
| `glass_seal` | Door | Rubber gasp, outside noise low-passed to nothing |
| `brush` live, `bits` | Near | Bristles by speed; ticks as leaves fall |
| `scrub` live, `clod` | Below | Coir and mud |
| `vanish` | Shelf | Air closing, then silence |
| `strap`, `gun_down`, `round_in`, `round_roll` | Bench | Leather, wood, brass; the roll moves in space |
| `hat`, `coat`, `lace` | Hooks / below | Felt, heavy cloth, lace zip |
| `velvet`, `spoon`, `safe_bounce`, `safe_shut`, `key_turn` | Safe | ぱちん is dry and close |
| `cream` live, `eat`, `scoop` | Near | Wet but soft; own volume setting |
| `ear` | One side | Closing and opening low-pass |
| `stopper`, `shake` live, `fizz` | Near | ぱちゃぱちゃ, sour hiss |
| `sharpen` | Behind the left wall | Knife on steel, on the waltz beat |
| `purr` live | Under the mix; in the finale two sources at the keyholes | 25 Hz amplitude-shaped noise, in and out breath |
| `salt` live, `ring` | Near | Crystals, small glass chime |
| `rattle_plates` live | Walls | がたがた |
| `eyes` | Keyholes | Two metallic lid clicks |
| `voice_C`, `voice_Y`, `voice_N1`, `voice_N2` live | Speaker | Non-verbal murmur synced to text. C warm and woody; Y close, dry; N breathy with purr |
| `dogs`, `burst`, `claws`, `cats` | Behind, circling, then behind the last door | Bark, door, run, fight in the dark |
| `smoke` | Around | House thinning, field returning |
| `hunter` | Far behind | A call, two falling notes |
| `waltz` stems: box, strings, clarinet, cello, celesta | Music bus | 16 bars, loops, one stem lost with each thing surrendered |

If the synthesised dogs or cats are not convincing by the finale gate, use CC0 recordings with the licence noted in the repo.

## 6. UI

### 6.1 Kit
- **Typefaces, exactly two:** Kaisei Decol 700 for the restaurant (notices, title, ending titles); Zen Maru Gothic 500/700 for captions and buttons. Both OFL, available as `@fontsource/kaisei-decol` and `@fontsource/zen-maru-gothic`. Subset to the glyphs used, self-hosted, ≤ 90 KB each.
- **Colours, three plus ink:** paper `#FFF6E6`, brass `#C8953F`, plum `#7E2A40`, ink `#3A2338`.
- No emoji, no bottom-shadow buttons, no pills, no counters. Icons are one hand-drawn line set: turn, step back, sound on/off, settings, close, share.
- Buttons look like brass or enamel plates: 2 px inner line, radius 6 px, pressed = 1 px down and darker.

### 6.2 Screens
**Title.** Live 3D field, looking away from where the house will stand, as the player will start.「注文の多い／料理店」, one line「山で道にまよった。腹がへった。」, button「あるく」. Text covers under 35%. No rules, no hint of evidence, endings or fleeing. Small sound icon at the top right.

**In play, at most two text elements:**
- Caption strip: bottom, above the turn button, max width 340 px, `rgba(46,27,48,.86)`, text `#FFF6E6`, 17 px, line height 1.55, at most 2 lines. Contrast stays above 7:1 even over pure white. C right-aligned, Y left-aligned, N centred in brass. Shown 1.2 s + 70 ms per character.
- The turn button. Fades to 25% after 4 s without input.
- Only during the first walk: a drawn finger over the path for 3 s if nothing is touched for 4 s. No words.

**Reading:** tap a notice → the camera leans in so the writing fills at least 80% of the width. Nothing is shown twice. For screen readers, the text of the notice goes to an `aria-live` region.

**Settings** (small icon, opens a menu-card panel): 音, ぬる音の大きさ,「見えにくさをへらす」(half blur, smears, tint, shake),「かんたん操作」,「さいしょから」. `prefers-reduced-motion` sets the second option at start.

**Result.** All on one 390 × 844 screen, no scrolling:
1. Picture: the player's own final frame, 16:9, full width.
2. Title in Kaisei Decol, 34 px.
3. Personal line, 17 px.
4. Seven small door shapes; doors passed are filled, the door of `firstDoubt` is ajar.
5. Button「Xでポスト」, then「画像を保存」, then「もう一度」and「途中の扉から」as text buttons.

Below the fold:「見つけた結末 n / 8」, other games (`PK.mountMore`), credit「原作：宮沢賢治『注文の多い料理店』（青空文庫）」.
For `kamikuzu` the card is crumpled paper: rub it flat and it slowly crumples again.

### 6.3 Sharing
- Post text (no spoiler):
  ```
  山奥の西洋料理店に入った。
  {personal line}
  結果は「{title}」

  あなたは何枚目の扉で手がとまる？
  ```
  then the ending's URL and `#注文の多い料理店`.
- 「画像を保存」/ share sheet: 1200 × 675 PNG of the final frame with title and personal line, through `PK.shareImage` with `PK.download` as fallback.
- 8 static pages `r/<id>/` with 1200 × 630 preview images rendered from the game scenes. Previews never show the eyes, the plate or the word 食べる. `kekko` shows only the lamp and the cloth.
- Page title and description: no spoiler, no number of endings.
- Analytics through `PK.track`: `start`, `door_n`, `first_doubt`, `pull_back`, `escape_win/lose`, `ending`, `share`.

### 6.4 Page
Full viewport, `100dvh`, safe areas respected, no page scroll, `touch-action: none` on the canvas. Site header only on the result screen. `localStorage` key `chumon2` holds endings found, rooms reached and settings; the game works without it.

## 7. Performance budget

| Item | Limit |
|---|---|
| First load to playable field | ≤ 5 MB, including fonts, script and sound for the field |
| Script (three.js included) | ≤ 750 KB before gzip |
| hall / mirror / gun / perfume / salt | ≤ 2.0 MB each |
| safe with alcove | ≤ 3.5 MB |
| plate | ≤ 0.6 MB |
| Shared textures | ≤ 4 MB, max 1024², WebP |
| Sound | ≤ 1.2 MB |
| **Total** | **≤ 25 MB** |
| Draw calls in view | ≤ 150, mirror pass ≤ 30 more |
| Triangles in view | ≤ 250k; room static ≤ 90k; field house ≤ 60k, pampas ≤ 90k |
| Texture memory | ≤ 160 MB for the rooms in memory |
| Frame, mid-range phone | Median 60 fps, 95th percentile ≤ 20 ms over a full run |
| Memory between rooms | Previous room is disposed when the next door has shut, except during an escape (reload from HTTP cache) |

- Pixel ratio starts at min(device, 1.5). If the median of 90 frames exceeds 18 ms, lower it in steps of 0.15 down to 1.0. Then the mirror goes to every third frame. No visible feature is removed.
- Meshes compressed with Meshopt (`@gltf-transform/cli`, decoder from three.js examples).
- Next room must be fully uploaded before its door can become `READY`. If it is late, the knob sticks and creaks; no loading screen inside the house.
- On `webglcontextlost`: pause, reload the current room, keep the state.
- No external requests at run time except the site's analytics.

## 8. Order of work and gates

1. **G1 Mirror room, final quality.** Same-camera pair with sc04 (landscape) and the 390 × 844 entry frame. **The user must accept this pair before final art of the other rooms.** Meanwhile gray boxes, engine, sound, UI and 2D art may go on. Include in the same package: glasses rims and gun muzzle at the screen edge, breath fog in the mirror, one cream smear, the NEW strings.
2. **G2 Cream on a plain screen,** on a real phone, with sound and purr. Pass: people keep smearing after it is complete.
3. **G3 Finale in gray boxes:** tears, eyes, prints, smoke. Pass: gripping without art.
4. Whole route in gray boxes with sound on a phone; timing 3–6 min.
5. Final art: field and porch → salt → safe with alcove → gun → perfume → hall → plate.
6. Escape, endings, result, share pages.
7. Performance and defect pass on a real phone, then section 10.

New paintings to order from Codex (`codeximg/run.sh`, same STYLE line): 6 plate pictures; 5 window backdrops (2 : 1); sky panorama (4096 × 1024, horizontally seamless); 3 mountain strips with alpha; pampas plume cards; `wall_3c` rose damask; rose runner; blue-and-white jar pattern; polished boards; apron cloth. `wall_5b` must be redone without printed plates.

## 9. Scope guard

### 9.1 Never show without the user's approval
Any person, dog or cat model, silhouette or shadow of one, hands, sleeves. Allowed: voices, eyes at the two keyholes, prints, clothes on hooks, objects.

### 9.2 Style
Pop, bright, painted. Not a retro sweet shop, not an arcade.

### 9.3 Cut order if time runs short
1. 「途中の扉から」 2. shoes and coat pick-up in the escape 3. `kanban` ending 4. spoons (then glasses cannot be kept) 5. open door in the mirror 6. blackboard drawing 7. crumpled result card.

**Never cut:** the turn in the field, the vanishing brush, the shoes under the bench, cream on the glass, the chairs, the pictures above the doors, the tears, the prints in the salt, the smoke,「引」.

## 10. Acceptance checklist

**Look**
- [ ] G1 pair accepted by the user; every other room has a same-camera pair within the tone limits of 2.4.
- [ ] Gray-material render per room: floor within 3 cm of a prop ≥ 25% darker than 50 cm away; corners ≥ 15% darker than wall centre; wall beside a lamp ≥ 1.5× the wall 2 m away; sun patch with muntin shadows in hall, mirror, gun and perfume.
- [ ] No visible Box, Cylinder or Sphere primitive as a prop. Visible edges bevelled ≥ 2 mm. Panels ≥ 12 mm deep, wainscot continuous round every corner including the 45° wall.
- [ ] Metal, glass, porcelain, lacquer, wood and cloth look different; highlights move when the camera moves 20 cm.
- [ ] Shadows tinted, no neutral gray or black except the plate void and the keyholes.
- [ ] UV checker pass: < 5% distortion, lintels included.
- [ ] No light leak, seam, z-fighting, rotating billboard, floating prop, alpha shimmer or horizon line on the whole route.
- [ ] Two frames 1 s apart with a still camera differ in ≥ 3 regions in every room.

**Framing and text**
- [ ] Entry screenshots at 390×844, 360×640 and 1280×720 match 2.3 within 5 points.
- [ ] A script compares every SIGN and LINE in `text.js` with `story.txt` (line breaks removed): zero differences.
- [ ] Every notice ≥ 16 CSS px at its stopping point, ≥ 20 px in the lean-in, contrast ≥ 4.5 : 1, no line of 1–2 characters.
- [ ] Never more than two text elements; no text over the focused object; captions ≤ 2 lines.

**Play**
- [ ] Obeying everything and doing nothing at the end gives `kamikuzu`, in the order of the book.
- [ ] Each of the 8 endings is reached by an automated script through `__chumon`, and by hand once.
- [ ] Obeying uses at least 6 different gestures; no order completes with one tap, except through the fallback.
- [ ] House, his things, chairs, apron, chalk drawing and tear changes never switch while in view (log the frustum test).
- [ ] Every line appears in its own room, ≤ 0.5 s after its trigger, on a fast-walk run.
- [ ] No control lock over 2.5 s, except door reveals, the vanishing brush, the dogs and the dissolve.
- [ ] Escape can be won and lost from every room from gun on; losing leads to the salt room.
- [ ] Runs from the hall and from the perfume room differ in at least 3 visible or audible ways.
- [ ] 5 first-time players on a phone, one hand, no instructions: all reach the mirror room; median 3–6 min; nobody stuck over 60 s; first doubt falls in at least 3 different rooms. **This needs real people; the build agents cannot tick it.**

**Technical**
- [ ] Budgets of section 7 measured and listed. Real-phone frame times recorded, not only emulation.
- [ ] Works on iOS Safari and Android Chrome; survives rotation, tab switch and context loss; sound resumes.
- [ ] Mouse and keyboard run complete, including Esc and Space.
- [ ] `prefers-reduced-motion`,「見えにくさをへらす」,「かんたん操作」and mute each allow a full run.
- [ ] No console errors, no missing files, no request to other hosts except analytics.
- [ ] Result screen fits 390 × 844 without scrolling; share pages and preview images exist for all 8 endings and give nothing away.

## 11. Decisions for the user (ask with the G1 pair)
1. Objects at the edge of the view: gun muzzle, thin glasses rims. No body, no hands.
2. Breath fog in the mirror where the player would stand.
3. The NEW strings of 3.9, the pictures above the doors, and the two endings that depart from the book (`hikeba`, `heiten`).
4. Dogs only as sound, a bursting door and prints in the salt.
