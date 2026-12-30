// Levels 1 to 7. All use the ground floor; levels 5 and 7 also use floors above.
// time: the time of day, from Art.TIMES. lockers and stations are [floor, x]. The AI plays
// levels 1 to 3 fresh. After that it brings along what it learned about the player (see share in game.js).
// exits: [type, x]. start: where the player stands at the start of each round.
(function (root) {
  const LEVELS = [
    {
      id: 1, time: 'dawn', name: 'First impression', goal: 'Get out through a yellow door.',
      how: 'The red ghost is the AI guessing where you will go. It locks the door it walks to. The other doors stay open.',
      controls: ['Walk: left and right arrows', 'Use a door: stand in front of it and press the up arrow'],
      touch: ['Walk: ◀ and ▶', 'Use a door: stand in front of it and press ▲'],
      start: 40, exits: [['stairs', 300], ['lift', 600], ['vent', 750]], lockers: [], drones: 0, width: 900, calm: true,
      win: 'The AI locked the door it expected, and you used another one. That is how you beat it.'
    },
    {
      id: 2, time: 'morning', name: 'Creature of habit', goal: 'Teach it a habit, then break it.',
      how: 'This wing is a test room: every exit leads back to the start, and the AI takes notes. Use the same exit until it is 70% sure of you. Then leave by another one. The ghost only watches here: it locks your door once it is more than 85% sure.',
      controls: ['Drones: stay out of their light. If one sees you, you lose one of your 3 lives', 'EMP: press F to knock out every drone for 6 seconds. You have one'],
      touch: ['Drones: stay out of their light. If one sees you, you lose one of your 3 lives', 'EMP: tap it to knock out every drone for 6 seconds. You have one'],
      bonus: 'get it more than 85% sure before you switch', start: 750, exits: [['vent', 150], ['lift', 450], ['stairs', 1200]],
      sure: 0.7, verySure: 0.85, win: 'It was certain, and it was wrong.'
    },
    {
      id: 3, time: 'noon', name: 'Wrong way', goal: 'Make it guard the wrong door three times.',
      how: 'Only the yellow door is open, and the red ghost will lock it if it gets there first. A bluff is a fake: the ghost runs the way you are facing, while you go the other way.',
      controls: ['1. Turn your back to the yellow door', '2. Press Q to bluff. The ghost runs the way you face', '3. Turn round, run to the yellow door and press the up arrow'],
      touch: ['1. Turn your back to the yellow door', '2. Tap Bluff. The ghost runs the way you face', '3. Turn round, run to the yellow door and tap ▲'],
      bonus: 'finish with a bluff left over', start: 750, exits: [['lift', 150], ['vent', 450], ['stairs', 1350]],
      rounds: 3, bluffs: 4, realise: 1.2, win: 'Three doors guarded, all of them the wrong ones.'
    },
    {
      id: 4, time: 'golden', name: 'Lights out', goal: 'Vanish until its best guess drops below 40%.',
      how: 'Doors with a name lead into rooms. Go into the power room and cut the power, then hide in lockers, in the corridor or in the storage rooms. The longer it cannot see you, the weaker its guess gets. Drones come to check after a few seconds, and a room has only one way out, so move on in time. Then leave by any exit.',
      bonus: 'never use the same locker twice', start: 40, exits: [['stairs', 300], ['lift', 750], ['vent', 1200]],
      power: 150, lockers: [[0, 450], [0, 900], [0, 1350]], side: [[0, 600, 'storage'], [0, 1050, 'storage']], drones: 2,
      lostAt: 0.4, vanish: 14, check: 5.5, win: 'As far as it knows, you could be anywhere.'
    },
    {
      id: 5, time: 'dusk', name: 'Body double', goal: 'Steal the keycard while it follows someone else.',
      how: 'The cleaner is on your side. Swap jackets and the AI follows the cleaner instead. Keep your distance after that, or it notices there are two of you. Cleaners are not allowed upstairs, so the drone there will still stop you. The keycard is in the security room upstairs. Bring it back to the front door.',
      bonus: 'get out within 50 seconds, before the cleaner’s shift ends', start: 40, exits: [['vent', 300], ['lift', 750], ['stairs', 1200]],
      floors: 2, card: 1050, cleaner: 540, shift: 50, lockers: [[0, 900], [1, 600], [1, 900]], side: [[0, 600, 'storage'], [1, 450, 'office']], drones: 2,
      win: 'It was sure it had you the whole time.'
    },
    {
      id: 6, time: 'twilight', name: 'Coin toss', goal: 'Make eight route choices. Let it guess no more than two.',
      how: 'No ghost this time: the AI writes down its guess in secret and shows it once you have chosen. It learns from every choice. Pause to read what it believes about you.',
      bonus: 'let it guess only one, or none', start: 750, exits: [['stairs', 450], ['lift', 1050], ['vent', 1350]],
      choices: 8, allowed: 2, side: [[0, 600, 'notes']], lockers: [], drones: 0, win: 'It had no idea what you would do next.'
    },
    {
      id: 7, time: 'night', name: 'The last prompt', goal: 'Work out the prompt that shuts the AI down, and type it in.',
      how: 'The engineers left a secret shutdown prompt with three missing words. Find the three computer screens, one in a room on each floor. Each has a lead to one word. One of them is off the back corridor: doors with a blue diamond lead there. Tap the map at the top to see the floor plan. Do not stay in a room too long, or a drone comes in. Then type the prompt at the console by the entrance. A wrong prompt makes the AI stronger.',
      bonus: 'get it right the first time', start: 40, width: 2400, exits: [['stairs', 600], ['lift', 1200], ['vent', 1950]],
      floors: 3, roam: true, deep: [1], bluffs: 3, drones: 3, wrong: 8, win: 'The AI reads it, and goes quiet.'
    }
  ];
  if (typeof module !== 'undefined') module.exports = { LEVELS }; else root.Levels = LEVELS;
})(globalThis);
