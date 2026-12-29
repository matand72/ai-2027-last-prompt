# Mirror heist

A 2D browser stealth game: humans against an AI on its way to superintelligence.

Choose an avatar, break into the data center, shut down three systems and reach the core. The blue part of the screen is the real building. The red strip below it mirrors the floor you are on and shows what the AI expects: a ghost of you, walking to the exit it thinks you will take. The ghost also walks beside you in the building. If the ghost gets there first, that exit is sealed.

## Levels

1. **First impression**: leave through an exit it did not expect.
2. **Creature of habit**: teach it a habit, then break it.
3. **Wrong way**: bluff it into guarding the wrong door three times.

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

## How the AI works

`src/model.js` is a small model that really learns, inside the browser. It scores each exit on things like distance, exit type and your last route, turns the scores into odds, and adjusts after each choice you make. Its memory is kept in your browser between games; you can wipe it from the menu.

## Files

- `src/model.js`: the learning AI
- `src/world.js`: random building layouts
- `src/levels.js`: levels 1 to 3
- `src/art.js`: all drawing
- `src/game.js`: rules, controls and screens
- `levels.html`: design for the first ten levels (1 to 3 are in the game)

Run the tests with `node --test`.
