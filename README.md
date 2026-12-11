<div align="center">

#  HOLY HOUSE 

**Some doors only lock from the inside.**

A first person haunted house horror game for desktop, phone browsers and Android.<br>
It is 3:07 AM. You are inside her house. The front door has just locked.

![She is waiting in the hallway](docs/ghost_hall.jpg)

🎧 *Play with headphones, in the dark.*

</div>

---

## 👻 She has many faces

A different one wakes each night.

| ![Up close](docs/ghost_close.jpg) | ![In her nightgown](docs/ghost_stand.jpg) |
| :---: | :---: |
| ![Lunging](docs/ghost_lunge.jpg) | ![She looks almost normal](docs/ghost_jeans.jpg) |

## 🕯️ Inside the house

![An uninvited guest at dinner](docs/dining_ghost.jpg)
<p align="center"><i>Dinner is served. You are not alone at the table.</i></p>

| ![The feast](docs/dining_table.jpg) | ![The foyer](docs/foyer.jpg) |
| :---: | :---: |
| **The feast** | **The foyer** |
| ![The living room](docs/living.jpg) | ![The library](docs/library.jpg) |
| **The living room** | **The library** |
| ![The kitchen](docs/kitchen.jpg) | ![The music room](docs/music.jpg) |
| **The kitchen** | **The music room** |
| ![Her bedroom](docs/her_room.jpg) | ![The house from outside](docs/outside.jpg) |
| **Her bedroom** | **The way out** |

---

## 🎮 How to play

### Your goal

1. **Ask the Ouija board** in the living room where the keys are. It is the first door on the left of the main hallway.
2. **Find the golden keys.** Look in cupboards, drums, little cabinets, under beds, behind clocks. They move every night.
3. **Turn the power back on** with the big switch in the basement (Medium and Advanced).
4. **Open the front door**, run to the **iron gate** and open it. You are free.

### When she comes

| Do this | What happens |
| --- | --- |
| 🏃 **Run** | Shut doors behind you. They hold her for a moment. |
| 🚪 **Hide** | Get into a cupboard, or switch the torch off and **hold your breath**. Let go when the screen turns red, or you will pass out for good. |
| 🔫 **Shoot** | A hit puts her down for two minutes. Bullets are few. |
| 🧂 **Salt** | She flees for 40 seconds. |
| 💧 **Holy water** | Puts her down for a minute. |
| 🔥 **Feed the fire** | A fed fire keeps her out of that room. |
| 🚰 **Make a noise** | The kitchen tap and the gramophone draw her away. |

> Not every scare is her. Rats, bats, a cat and a jack-in-the-box are happy to help.

### Choose your night

![Choose your night](docs/levels.jpg)

| | Basic | Medium | Advanced |
| --- | --- | --- | --- |
| Keys | 2 | 3 | 3, all shut away |
| Basement power | not needed | needed | needed |
| Rooms | half boarded up | most open | all open |
| Bullets | 2 | 3 | 5 |
| Endless hall | no | no | some nights |
| Her | slow | faster | fastest |

### 🌀 The endless hall

Some Advanced nights, a key waits behind the upstairs door. The corridor repeats:

- **Something is strange?** Turn around and walk back.
- **Everything is normal?** Keep walking forward.

Get it right **four times in a row** and the key appears. One mistake starts the count again.

### Controls

| Action | Desktop | Phone |
| --- | --- | --- |
| Move | `W` `A` `S` `D` or arrows | left stick |
| Look | mouse | drag on the right side |
| Run | `Shift` | push the stick all the way |
| Use / open | `E` | **USE** |
| Torch | `F` | **TORCH** |
| Shoot | `G` or right click | **SHOOT** |
| Hold breath | hold `Space` | hold **BREATH** |
| Salt / holy water | `Q` / `R` | **SALT** / **HOLY** |
| Hint | `H` | **?** |
| Journal | `J` or `Tab` | pause menu |
| Pause | `Esc` or `P` | **❚❚** |

On a phone, turn it sideways. Some buttons only appear when you need them.

### Also inside

- 🏚️ **House tour:** walk the whole house and the grounds with no ghosts.
- 🕯️ **Last Candle:** a bonus run down a cursed corridor. Dodge with `A` / `D`, jump with `Space`.
- 🎹 **The piano:** play it in the music room upstairs. Tap the keys, or use the `Z`–`M` and `Q`–`I` rows; `Esc` gets you up.
- 📖 **Her story:** there is a book in the library. Read how she became this.

---

## 🛠️ Run it yourself

Needs [Node.js](https://nodejs.org).

```bash
npm install
npm run dev
```

Open the address it prints. To play on a phone, join the same Wi-Fi and open the "Network" address.

<details>
<summary><b>Build, Android and development notes</b></summary>

### Web

```bash
npm run build      # output in dist/
npm run preview    # check the built version
```

Any static host works.

### Android

Needs JDK 21 or newer in `JAVA_HOME` and the Android SDK in `ANDROID_HOME`. Runs on Android 8 or newer.

```bash
npm run android:apk       # debug APK for testing
npm run android:release   # signed bundle for Google Play
```

The release build reads `android/keystore.properties` and your upload key. Neither is in this repository. Create your own with `keytool` and never commit them. Play Store text and images are in `playstore/`.

### Built with

Three.js, Vite and Capacitor. No server, no accounts, no ads. Room textures are painted at load time and most sounds are generated in code.

### Where things are

```
src/config.js     every tunable number
src/game.js       one night: rules, win, death
src/world/        the house, outside, lights, weather
src/entities/     her, the doll, the cat, the board
src/systems/      torch, gun, hiding, escape, power, keys, hints, scares
src/puzzles/      the endless hall
src/minigames/    Last Candle
src/ui/           menus, HUD, her story
scripts/          asset tools, screenshots, tests
```

### Your own sounds

A file in `public/assets/audio/` replaces the built-in sound of the same name, for example `gramophone.mp3` (the first 30 seconds are used). Only use recordings you have the right to use.

### Test

```bash
npm run test:smoke
```

Plays through the game in headless Chrome. Set `CHROME_PATH` if Chrome is not found.

</details>

---

<div align="center">

⚠️ **Contains horror themes, blood, sudden loud sounds, flashing images and jump scares.**<br>
Settings can lower scare intensity and screen flashing.

*Please do not reuse the photos in this game.*

**She knows you are here.**

</div>
