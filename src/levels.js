// Levels 1 to 3. All take place on the ground floor. In these levels the AI
// starts fresh, so each one plays the same for everybody.
// exits: [type, x]. start: where the player stands at the start of each round.
(function (root) {
  const LEVELS = [
    {
      id: 1, name: 'First impression', goal: 'Leave the lobby through an exit it did not expect.',
      how: 'The red ghost is the AI’s guess about you. It walks to the exit it thinks you will take and seals it. Watch where it goes, then use another one.',
      bonus: 'leave without a drone seeing you', start: 40, exits: [['stairs', 300], ['lift', 750], ['vent', 1200]],
      win: 'It bet on the wrong door. You are in.'
    },
    {
      id: 2, name: 'Creature of habit', goal: 'Teach it a habit, then break it.',
      how: 'This wing is a test room: every exit leads back to the start, and the AI takes notes. Use the same exit until it is 70% sure of you. Then leave by another one.',
      bonus: 'get it more than 85% sure before you switch', start: 750, exits: [['vent', 150], ['lift', 450], ['stairs', 1200]],
      sure: 0.7, verySure: 0.85, win: 'It was certain, and it was wrong.'
    },
    {
      id: 3, name: 'Wrong way', goal: 'Make it guard the wrong door three times.',
      how: 'Only the yellow exit is open, and the AI knows it. Turn away from it and bluff: the ghost goes the way you face. Then run for the yellow exit before it realises.',
      bonus: 'finish with a bluff left over', start: 750, exits: [['lift', 150], ['vent', 450], ['stairs', 1350]],
      rounds: 3, bluffs: 4, realise: 1.2, win: 'Three doors guarded, all of them the wrong ones.'
    }
  ];
  if (typeof module !== 'undefined') module.exports = { LEVELS }; else root.Levels = LEVELS;
})(globalThis);
