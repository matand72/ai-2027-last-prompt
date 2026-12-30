// The rival AI: a small online-learning model of how the player picks routes.
// Each exit gets a score from a few features; softmax turns scores into odds,
// and every real choice nudges the weights (multinomial logistic regression).
(function (root) {
  const TYPES = ['stairs', 'lift', 'vent', 'door']; // door: a way between the front and back corridor
  const START = { near: 1.4, goal: 1.6, same: 0, habit: 0, follow: 0, plan: 0, side: 0, stairs: 0, lift: 0, vent: 0, door: 0 };
  const RATE = 0.7, KEEP = 0.99, FADE = 0.88;

  class Model {
    constructor(saved) {
      this.w = { ...START, ...(saved && saved.w) };
      this.count = { stairs: 0, lift: 0, vent: 0, door: 0, ...(saved && saved.count) };
      this.pair = { ...(saved && saved.pair) };
      this.trip = { ...(saved && saved.trip) }; // the last two routes, and what came next
      this.last = (saved && saved.last) || null;
      this.before = (saved && saved.before) || null;
      this.lastSide = (saved && saved.lastSide) || 0;
      this.seen = (saved && saved.seen) || 0;
    }

    // option: {type, x, toward}; from: the x the player starts from
    features(o, from, width) {
      const total = TYPES.reduce((s, t) => s + this.count[t], 0);
      const row = TYPES.map(t => this.pair[this.last + '>' + t] || 0);
      const rowSum = row.reduce((a, b) => a + b, 0);
      const plan = TYPES.map(t => this.trip[this.before + '>' + this.last + '>' + t] || 0), planSum = plan.reduce((a, b) => a + b, 0);
      return {
        near: 1 - Math.abs(o.x - from) / width,
        goal: o.toward ? 1 : 0,
        same: o.type === this.last ? 1 : 0,
        habit: total ? this.count[o.type] / total : 0,
        follow: rowSum ? row[TYPES.indexOf(o.type)] / rowSum : 0,
        plan: planSum ? plan[TYPES.indexOf(o.type)] / planSum : 0,
        side: this.lastSide && Math.sign(o.x - from) === this.lastSide ? 1 : 0,
        stairs: +(o.type === 'stairs'), lift: +(o.type === 'lift'), vent: +(o.type === 'vent'), door: +(o.type === 'door')
      };
    }

    predict(options, from, width) {
      const s = options.map(o => {
        const f = this.features(o, from, width);
        return Object.keys(f).reduce((sum, k) => sum + f[k] * this.w[k], 0);
      });
      const top = Math.max(...s), e = s.map(v => Math.exp(v - top)), z = e.reduce((a, b) => a + b, 0);
      return e.map(v => v / z);
    }

    learn(options, chosen, from, width) {
      const p = this.predict(options, from, width);
      const f = options.map(o => this.features(o, from, width));
      for (const k of Object.keys(this.w)) {
        const expected = f.reduce((s, fi, i) => s + p[i] * fi[k], 0);
        this.w[k] = this.w[k] * KEEP + RATE * (f[chosen][k] - expected);
      }
      const { type, x } = options[chosen];
      for (const t of TYPES) this.count[t] *= FADE;
      this.count[type]++;
      if (this.last) { const k = this.last + '>' + type; this.pair[k] = (this.pair[k] || 0) + 1; }
      if (this.before) { const k = this.before + '>' + this.last + '>' + type; this.trip[k] = (this.trip[k] || 0) + 1; }
      this.before = this.last;
      this.last = type;
      this.lastSide = Math.sign(x - from);
      this.seen++;
    }

    // What it currently believes, strongest first, in words.
    beliefs() {
      const w = this.w, out = [];
      const add = (v, yes, no) => out.push({ text: v >= 0 ? yes : no, strength: Math.min(1, Math.abs(v) / 3) });
      add(w.near, 'You take the closest exit', 'You go the long way round');
      add(w.goal, 'You head straight for the target', 'You wander off course');
      add(w.same + w.follow / 2, 'You repeat your last route', 'You switch route every time');
      if (w.plan > 0.4) add(w.plan * 1.5, 'You follow a pattern, even when you try not to', '');
      add(w.side, 'You keep going the same way', 'You double back');
      const fav = TYPES.map(t => [t, w[t]]).sort((a, b) => b[1] - a[1])[0];
      add(Math.max(0, fav[1]) * 1.5, { stairs: 'You trust the stairs', lift: 'You like the lift', vent: 'You hide in the vents', door: 'You slip behind the wall' }[fav[0]], '');
      return out.sort((a, b) => b.strength - a.strength);
    }

    save() {
      const { w, count, pair, trip, last, before, lastSide, seen } = this;
      return { w, count, pair, trip, last, before, lastSide, seen };
    }

    // A copy that starts a level with part of what this one knows. share: 0 is nothing, 1 is everything.
    recall(share) {
      const w = {}; for (const k in START) w[k] = START[k] + (this.w[k] - START[k]) * share;
      return new Model({ ...this.save(), w });
    }
  }

  // How much a choice helps (+) or hurts (-) the AI, judged only against
  // the other exits that lead the same way.
  function insight(options, probs, chosen) {
    const peers = options.map((o, i) => i).filter(i => options[i].dir === options[chosen].dir && (options[i].type === 'door') === (options[chosen].type === 'door'));
    const share = probs[chosen] / peers.reduce((s, i) => s + probs[i], 0);
    return Math.max(-9, Math.min(14, 11 * Math.log(share * peers.length)));
  }

  const api = { Model, insight, TYPES };
  if (typeof module !== 'undefined') module.exports = api; else root.Rival = api;
})(globalThis);
