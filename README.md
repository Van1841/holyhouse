# Holy House

A first person haunted house horror game for desktop and phone browsers, with an
Android build. Three.js and Vite. Room textures are painted at load time; sound
is generated in code plus a few effect clips made by a script. No
server, no paid services.

## Run it

```bash
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173). Use headphones.

To try it on a phone, keep the phone on the same Wi-Fi and open the "Network"
address that `npm run dev` prints. Turn the phone sideways.

## The game

You give your name first; she uses it, as whispered text on screen with a breath
of sound (there is no spoken voice). The front door locks behind you. Find the
golden keys, open the front door, run through the forest and open the iron gate.
The rules and controls are shown as each night begins (click, tap or press a key
to start), and the first night walks you through the controls one step at a time.

**House tour** on the title screen lets you walk the whole house and the grounds
with every door open and nothing hunting you.

| Level | Keys | Basement power | Endless hall | House | Her |
| --- | --- | --- | --- | --- | --- |
| Basic | 2 | not needed | no | most rooms boarded up | slow |
| Medium | 3 | needed | no | master bedroom and bathroom boarded | faster |
| Advanced | 3 | needed | yes | everything open | fastest, most often |

The house has a foyer, main hallway, living room, kitchen, library, cellar
stairs and basement, a dining hall and a guest suite. Upstairs are the kids' room
(toy train, tin car, rocking chair), a sitting room, her bedroom, a music room,
the master bedroom and a marble bathroom. Her portrait hangs in the house.

- The board in the living room tells you where the keys are, if you can read it.
- If she sees you, or you see her, she screams and comes for you. Run, shut doors
  behind you (they only hold her briefly), or hide: get into a cupboard, or switch
  the torch off and hold your breath.
- Your gun holds 2, 3 or 5 bullets (Basic, Medium, Advanced). A hit puts her down
  for two minutes, with a countdown on screen.
- She walks upright, and partway through drops into a backwards crawl.
- Click while the board is spelling to get the whole answer at once.
- Some jump scares are not her: rats, bats, the cat, a jack-in-the-box.
- Rosie the doll moves when you are not looking.

- A golden arrow leads to the board until you have asked it. After that, press H
  (or the "?" button) for a hint; hints also appear by themselves after a while.
- Keys can turn up in many places. Curios and portraits can be examined, and
  sometimes give away a real one.
- She owns the house. Early on she only appears, walks a few steps (listen for
  her anklets) and leaves. You are warned before she comes for you.
- Flying foxes fly outside the windows, and now and then one hits the glass.

The title screen is the hallway inside the house: click or tap the wall writing,
her portrait, the door, the window and the lamps to look closer. Click again to
step back. The clock on it only shows night hours.

## Things to use

- **Charms**: salt (Q) makes her flee for 40 seconds, holy water (R) puts her down
  for a minute, silver bullets reload the gun. They lie in new places every night.
- **Fires** burn down. Feed them sticks; a fed fire keeps her out of that room.
- **Kitchen tap** and **gramophone** draw her to the noise.
- **Drums** have lids that come off. Keys, charms or rats are inside.
- The glowing **red book** gives a differently worded clue each time.
- Holding your breath too long kills you: let go when the screen turns red.
- Keys avoid the places used in the last few nights (over 80 hiding places).

On a phone, HIDE clears the on-screen buttons (a quick tap on the right side
still uses things), and Settings chooses which buttons show.

The gramophone plays a tune made in code. To use a recording you have the right
to use, save it as `public/assets/audio/gramophone.ogg` and rebuild.

## Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move / look | WASD or arrows, mouse | left stick, drag on the right |
| Run | Shift | push the stick all the way |
| Interact | E | button |
| Torch on / off | F | button |
| Shoot | G or right click | button |
| Hold breath | hold Space | hold the button |
| Salt / holy water | Q / R | SALT / HOLY buttons |
| Hint (press again for more) | H | "?" button |
| Journal | J or Tab | pause menu |
| Pause | Esc or P | button |

Settings has graphics quality (Auto, High, Medium, Low), scare intensity,
reduced screen flashing, volume and look sensitivity.

## Build for the web (Vercel)

```bash
npm run build      # output in dist/
npm run preview    # check the built version locally
```

On Vercel, import the project and pick the **Vite** preset (build command
`npm run build`, output folder `dist`). Any static host works.

## Android app

The Capacitor project is in `android/`. After changing the game:

```bash
npm run android:apk
```

The APK lands in `android/app/build/outputs/apk/debug/app-debug.apk`. A copy of
the latest build is `HolyHouse-debug.apk` in this folder.

You need JDK 21 or newer in `JAVA_HOME` and the Android SDK in `ANDROID_HOME`.
On this computer:

```powershell
$env:JAVA_HOME = "$HOME\.jdks\jdk-21.0.13.1+2"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
npm run android:apk
```

To install, copy the APK to the phone and open it (Android asks you to allow
installing from that app), or run `adb install HolyHouse-debug.apk` with USB
debugging on. Needs Android 8 or newer.

The debug APK is for testing. The Play Store needs a signed release bundle:
open `android/` in Android Studio and use *Build > Generate Signed Bundle*.

## Use your own art and sound

Files in `public/assets/` replace the built-in ones. Restart `npm run dev` if a
change does not show.

| Folder | Files |
| --- | --- |
| `ghosts/` | `ghost_stand`, `ghost_lunge`, `ghost_float`, `ghost_crawl`, `ghost_creep`, `ghost_stalk` (transparent PNG, full body), `ghost_face_*.png` (jump scare faces), `doll_rosie_0..2.png`, `doll_face.png` |
| `audio/` | any sound name as `.ogg`, e.g. `rain`, `thunder`, `creak`, `door_slam`, `scream`, `shriek`, `voice_demon0` |
| `textures/` | `.jpg` named `wallpaper_red`, `wallpaper_green`, `wallpaper_blue`, `wallpaper_pink`, `floor_wood`, `dark_wood`, `old_wood`, `plaster`, `stone`, `kitchen_tiles`, `rug`, `fabric`, `brick`, `books`, `metal` |
| `models/` | `skull.glb`, `cat.glb` |

The ghost PNGs are made from the photos in `art_source/`:

```bash
pip install pillow numpy opencv-python rembg
python scripts/prepare_ghosts.py
```

The face crops are measured for the current photos. With new photos, edit the
boxes in the script.

The ghosts that move their arms and lips are cut into jointed pieces from
`art_source/10.png` to `12.png`:

```bash
python scripts/make_puppets.py    # writes public/assets/puppets/
```

The joints, mouth and eyes are marked by hand at the top of that script. `scripts/make_icons.py` rebuilds the app icon and splash.

**Check the rights before you publish.** `art_source/3.png` and `4.png` look like
thumbnails saved from the web, and the "nun" face resembles a film character.
Replace them, or delete `ghost_face_grin.png` and `ghost_face_nun.png` from
`public/assets/ghosts/` (the other faces are enough). Make sure you may use
the other photos too, including the consent of anyone who can be recognised.

The screams and creature sounds in `public/assets/audio/` are made by
`scripts/make_voices.py` (it also writes spoken lines that the game no longer
plays) from the Piper text-to-speech model trained on the
public domain LJSpeech recordings:

```bash
pip install piper-tts numpy scipy soundfile
python scripts/make_voices.py path/to/en_US-ljspeech-medium.onnx
```

## Where things are

```
src/config.js     every tunable number
src/main.js       app shell and screens
src/game.js       one night: rules, win, death
src/core/         input, audio, collision, player, settings
src/world/        the mansion, decor, lights, weather
src/entities/     her (and her puppet rig), Rosie, the cat, the board
src/systems/      flashlight, gun, hiding, escape, power, keys, hints, scares
src/puzzles/      the endless hall
src/minigames/    Last Candle
src/ui/           menus, HUD, blood
```

## Test

```bash
npm run test:smoke
```

Boots the game in headless Chrome, visits the rooms, fires every scare, lets the
ghost catch you, builds each level, takes the house tour, hides, shoots, escapes
through the forest, runs the bonus mode and fails on any console error. Set `CHROME_PATH` if Chrome is
not found.
