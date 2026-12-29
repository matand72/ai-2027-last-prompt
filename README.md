# Mirror heist

A 2D browser stealth game: humans against an AI on its way to superintelligence.

Choose an avatar, break into the data center, shut down three systems and reach the core. The top half of the screen is the real building. The bottom half is the AI's prediction: a ghost of you, walking to the exit it thinks you will take. If the ghost gets there first, that exit is sealed.

## Play

Open `index.html` in a browser. There is nothing to install or build.

| Key | Action |
| --- | --- |
| Arrow keys or WASD | Move, and use exits up or down |
| E or space | Hide in a locker, or hold to sabotage |
| Q | Bluff: send the ghost the way you are facing |
| P | Pause |

Touch buttons appear on phones and tablets.

## How the AI works

`src/model.js` is a small model that really learns, inside the browser. It scores each exit on things like distance, exit type and your last route, turns the scores into odds, and adjusts after each choice you make. Its memory is kept in your browser between games; you can wipe it from the menu.

## Files

- `src/model.js`: the learning AI
- `src/world.js`: random building layouts
- `src/art.js`: all drawing
- `src/game.js`: rules, controls and screens
- `levels.html`: design for the first ten levels (not yet in the game)

Run the tests with `node --test`.
