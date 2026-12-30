# AI 2027: Last Prompt

[![A person on a jetty at dusk. Their red reflection runs the other way.](promo/cover-wide.png)](https://matand72.github.io/ai-2027-last-prompt/)

**[Play it in your browser](https://matand72.github.io/ai-2027-last-prompt/)**

A 2D browser stealth game: humans against an AI on its way to superintelligence.

Choose an avatar, break into the data center, shut down three systems and reach the core. The building stands against a landscape whose light changes from dawn in level 1 to night in level 7. The red reflection in the water below mirrors the floor you are on and shows what the AI expects: a ghost of you, walking to the exit it thinks you will take. The ghost also walks beside you in the building. Floors stay dark until you first reach them. If the ghost gets there first, that exit is sealed.

The title nods to [AI 2027](https://ai-2027.com), a scenario about AI overtaking humans. This game is fiction and is not affiliated with its authors.

## Levels

1. **First impression**: get out through a door it did not expect.
2. **Creature of habit**: teach it a habit, then break it.
3. **Wrong way**: bluff it into guarding the wrong door three times.
4. **Lights out**: cut the power and hide until it loses you.
5. **Body double**: swap jackets and steal the keycard while it follows the cleaner.
6. **Coin toss**: make eight choices and let it guess no more than two.
7. **The last prompt**: find three leads, work out the shutdown prompt and type it in.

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

## Music

The score is original and written in code, with no sound files. A tune in D minor is answered by its own reflection, where every step up becomes a step down: you are the tune, the AI is the answer. Rhythm and brightness follow the AI's strength.

## Files

- `src/model.js`: the learning AI
- `src/world.js`: random building layouts
- `src/levels.js`: levels 1 to 7
- `src/prompts.js`: the words and riddles for level 7
- `src/art.js`: all drawing
- `src/music.js`: the score, played live by the browser
- `src/game.js`: rules, controls and screens
- `levels.html`: design for the first eleven levels (1 to 7 are in the game)

Run the tests with `node --test`.
