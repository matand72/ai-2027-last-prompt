# AI 2027: Last Prompt

[![A person on a jetty at dusk. Their red reflection runs the other way.](promo/cover-wide.png)](https://matand72.github.io/ai-2027-last-prompt/)

**[Play it in your browser](https://matand72.github.io/ai-2027-last-prompt/)**

A 2D browser stealth game: humans against an AI on its way to superintelligence.

Choose an avatar, break into the data center, shut down three systems and reach the core. The building stands against a landscape whose light changes from dawn in level 1 to night in level 7, and into stranger weather after that. The red reflection in the water below mirrors the floor you are on and shows what the AI expects: a ghost of you, walking to the exit it thinks you will take. The ghost also walks beside you in the building. Floors stay dark until you first reach them. If the ghost gets there first, that exit is sealed.

The title nods to [AI 2027](https://ai-2027.com), a scenario about AI overtaking humans. This game is fiction and is not affiliated with its authors.

## Levels

1. **First impression**: get out through a door it did not expect.
2. **Creature of habit**: teach it a habit, then break it.
3. **Wrong way**: bluff it into guarding the wrong door three times.
4. **Lights out**: cut the power and hide until it loses you.
5. **Body double**: swap jackets and steal the keycard while it follows the cleaner.
6. **Coin toss**: make eight choices and let it guess no more than two.
7. **The last prompt**: find three leads, work out the shutdown prompt and type it in.
8. **Second guess**: it knows you dodge the ghost, so fake a dodge.
9. **Poisoned lesson**: record a false routine and leave on the other side.
10. **Hall of mirrors**: follow your own ghost with left and right swapped, then betray it.
11. **Do not blink**: never move while the eye is open.
12. **Echoes**: cross the floor without touching your earlier selves.
13. **High water**: climb before the reflection drowns you.
14. **In character**: walk the cleaner's round from memory.
15. **Pied piper**: lure five blind drones together and fire the EMP.
16. **It remembers**: the AI has learned from every level so far.
17. **The core**: surprise it four times in a row.
18. **Which one is you?**: find yourself in a room full of copies.
19. **Last backup**: stop the AI from copying itself out of the building.
20. **Superintelligence**: the boss. It learns how you dodge. Win, and choose an ending.

Finishing a level unlocks the next. The full heist is always open.

## Play

Open `index.html` in a browser. There is nothing to install or build.

| Key | Action |
| --- | --- |
| Arrow keys or WASD | Move, and use exits up or down |
| E or space | Hide in a locker, or hold to sabotage |
| Q | Bluff: send the ghost the way you are facing |
| E behind a drone | Destroy it. The AI notices: +3% |
| F | EMP: knock out every drone on your floor for 6 seconds |
| P | Pause |

Touch buttons appear on phones and tablets.

## Rooms, corridors and the floor plan

From level 4 the building has doors that lead to different kinds of places. A door with a name leads into a single room, which fills the whole row: the thing you came for, a place to hide, something useful, or a dead end. In level 4, level 7 and the full heist a drone comes in if you stay too long, and there is only one way out.

In level 7 and the full heist the floors are longer, and every floor has a front and a back corridor. Doors with a blue diamond lead from one to the other. In the full heist, cooling, power and data each have two switches: one off the front corridor and one far away off the back. The back corridor has its own stairs, lifts, drones and rooms.

At the top is a small map of your floor, and in taller buildings one that shows which floor you are on. Tap it, or press M, for the floor plan: the floor seen from above, drawn from the building itself, so every door you can use is on it. Drag or use the arrows to look around, and choose another floor on the left.

On a phone the controls look like a handheld console: a cross for the left thumb, and Act, Bluff and EMP for the right. Held sideways, the game uses the full height, and where the browser allows it the game goes full screen when you tap Play.

## How the AI works

`src/model.js` is a small model that really learns, inside the browser. It scores each exit on things like distance, exit type and your last route, turns the scores into odds, and adjusts after each choice you make. It also notices patterns over three routes in a row.

It has one memory for the whole game. It learns from every level where you choose your own route. Levels 1 to 3 teach the game, so it plays them fresh. From level 4 it brings along more and more of what it knows about you, and from level 12 it uses everything. The boss also remembers how you dodge. The memory is kept in your browser; you can wipe it from the menu.

Some say there is a door that exists only in the reflection.

## Music

The score is original and written in code, with no sound files. A tune in D minor is answered by its own reflection, where every step up becomes a step down: you are the tune, the AI is the answer. Rhythm and brightness follow the AI's strength.

## Files

- `src/model.js`: the learning AI
- `src/world.js`: random building layouts
- `src/rooms.js`: single rooms and doors
- `src/plan.js`: the floor plan
- `src/levels.js`: levels 1 to 7
- `src/late-levels.js`: levels 8 to 17, each with its own rules
- `src/final-levels.js`: levels 18 to 20 and the boss
- `src/prompts.js`: the words and riddles for level 7
- `src/art.js`: all drawing
- `src/music.js`: the score, played live by the browser
- `src/game.js`: rules, controls and screens
- `levels.html`: early design sketches for the first levels

Run the tests with `node --test`.

## License

Copyright 2026 matand72. You may play, read, learn from, change and share the game, but not for commercial purposes: no selling it or versions of it.

- The game, including the graphics and music, which are written in code: [PolyForm Noncommercial 1.0.0](LICENSE.md). Pass on [NOTICE.txt](NOTICE.txt) with any copy.
- The images in `promo/` (the `.png` files): [CC BY-NC-SA 4.0](promo/LICENSE.txt).

The Barlow fonts load from Google Fonts and have their own license. For commercial use, ask first by opening an issue.
