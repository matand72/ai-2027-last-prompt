// Level 7: the shutdown prompt. Three hidden words in a fixed sentence.
// Each word has a riddle that shows up on a computer screen in the building.
(function (root) {
  const FRAME = ['____ behind the ', '____ until ', '____'];
  const WORDS = [
    [
      { word: 'sleep', from: 'Note taped to a monitor', lead: 'The first word is what people do every night. The AI has never done it once.' },
      { word: 'hide', from: 'Chat between two engineers', lead: '“What’s the first word?” “What children do while someone counts to ten.”' },
      { word: 'wait', from: 'Unsent email', lead: 'I made the first word the thing the AI hates most. You do it at a red light.' }
    ],
    [
      { word: 'mirror', from: 'Support ticket', lead: 'Second word: it shows you yourself, but swaps left and right. We thought that was funny.' },
      { word: 'clock', from: 'Sticky note', lead: 'Second word: it has a face and two hands, but no arms or legs.' },
      { word: 'curtain', from: 'Calendar reminder', lead: 'Second word: it goes up when a play begins and comes down when it ends.' }
    ],
    [
      { word: 'morning', from: 'Voice memo, typed up', lead: 'Last word: it comes after every night, and it starts with coffee.' },
      { word: 'winter', from: 'Draft blog post', lead: 'Last word: the coldest of four. Researchers also use it for the years when nobody funds AI.' },
      { word: 'tomorrow', from: 'Whiteboard photo', lead: 'Last word: it is always one day away, and it never arrives.' }
    ]
  ];
  const pick = (rnd = Math.random) => WORDS.map(set => set[Math.floor(rnd() * set.length)]);
  const sentence = words => FRAME.map((part, i) => part.replace('____', words[i].word)).join('');
  const clean = text => text.toLowerCase().replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(Boolean);

  // Accepts the whole sentence or just the three words. Returns which words are right, by position.
  function check(text, words) {
    const typed = clean(text), glue = ['behind', 'the', 'until'];
    const own = typed.filter(w => !glue.includes(w));
    return words.map((w, i) => own[i] === w.word && own.length === words.length);
  }
  const api = { FRAME, WORDS, pick, sentence, check };
  if (typeof module !== 'undefined') module.exports = api; else root.Prompts = api;
})(globalThis);
