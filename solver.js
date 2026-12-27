/* ShiftWeave • exact repair for one simultaneous shift. No runtime dependencies. */
const ShiftWeave = (() => {
  'use strict';
  const limits = { roles: 8, people: 16 };
  const sample = () => ({
    format: 'shiftweave-1', name: 'Moonlight Sessions', when: 'Friday, 7–9 pm · Student Union',
    roles: ['Door', 'Sound', 'Backstage'], owners: [0, 1, 2], locks: [false, false, false],
    people: [
      { name: 'Alex', present: true, skills: [true, false, false] },
      { name: 'Casey', present: true, skills: [true, true, false] },
      { name: 'Blair', present: true, skills: [false, true, true] },
      { name: 'Drew', present: true, skills: [false, false, true] }
    ]
  });
  const clone = obj => JSON.parse(JSON.stringify(obj));
  const flag = v => typeof v === 'boolean';
  const text = (s, limit) => typeof s === 'string' && s.trim() && s.length <= limit &&
    !/[\x00-\x1F\x7F\u202A-\u202E\u2066-\u2069]/.test(s);
  const unique = names => new Set(names.map(s => s.normalize('NFKC').trim().toLowerCase())).size === names.length;
  function validate(d) {
    if (!d || d.format !== 'shiftweave-1' || !Array.isArray(d.roles) || !Array.isArray(d.people) ||
        !d.roles.length || d.roles.length > limits.roles || !d.people.length || d.people.length > limits.people)
      throw Error('Use a ShiftWeave file with 1–8 posts and 1–16 volunteers.');
    const vector = v => Array.isArray(v) && v.length === d.roles.length && v.every(flag);
    if (!text(d.name, 42) || !text(d.when, 64)) throw Error('Enter an event name, time and place.');
    if (!d.roles.every(s => text(s, 18)) || !unique(d.roles)) throw Error('Give every post a different name.');
    if (!d.people.every(p => p && text(p.name, 18) && vector(p.skills) && flag(p.present)) ||
        !unique(d.people.map(p => p.name))) throw Error('Use distinct aliases and a skill list for each volunteer.');
    if (!vector(d.locks) || !Array.isArray(d.owners) || d.owners.length !== d.roles.length ||
        !d.owners.every(v => v === null || (Number.isInteger(v) && v >= 0 && v < d.people.length)))
      throw Error('Check the locks and assignments.');
    const filled = d.owners.filter(v => v !== null);
    if (new Set(filled).size !== filled.length) throw Error('One person cannot hold two posts. Clear one assignment first.');
    return d;
  }
  // A locked but unavailable incumbent reserves the post and cannot cover any other post.
  const valid = (d, r, p) => p !== null && d.people[p].present && d.people[p].skills[r];
  const current = d => d.owners.map((p, r) => valid(d, r, p) ? p : null);
  const count = ids => ids.filter(p => p !== null).length;
  function solve(d, direct = false) {
    validate(d);
    const original = current(d);
    const fixed = d.locks.map((locked, r) => locked || (direct && original[r] !== null));
    const reserved = new Set(d.owners.filter((p, r) => fixed[r] && p !== null));
    // After processing each person, keep the most incumbents for each subset
    // of covered posts. All future options depend only on that subset.
    const states = new Map([[0, { ids: original.map((p, r) => fixed[r] ? p : null), kept: 0 }]]);
    d.people.forEach(({ present, skills }, p) => {
      if (!present || reserved.has(p)) return;
      const prior = [...states];
      for (const [mask, node] of prior) {
        for (let r = 0; r < d.roles.length; r++) {
          const bit = 1 << r;
          if (fixed[r] || !skills[r] || (mask & bit)) continue;
          const kept = node.kept + Number(original[r] === p);
          if ((states.get(mask | bit)?.kept ?? -1) >= kept) continue;
          const ids = node.ids.slice();
          ids[r] = p;
          states.set(mask | bit, { ids, kept });
        }
      }
    });
    let best;
    for (const node of states.values()) {
      const covered = count(node.ids);
      if (!best || covered > best.covered || (covered === best.covered && node.kept > best.kept))
        best = { ...node, covered };
    }
    const moved = original.filter((p, r) => p !== null && best.ids[r] !== p).length;
    return { ids: best.ids, moved, covered: best.covered, gaps: d.roles.length - best.covered };
  }
  function preview(d) {
    return { source: JSON.stringify(d), direct: solve(d, true), plan: solve(d) };
  }
  function apply(d, result) {
    if (result.source !== JSON.stringify(d)) throw Error('Roster changed. Find cover again.');
    const next = clone(d);
    const expected = solve(d);
    if (JSON.stringify(expected.ids) !== JSON.stringify(result.plan.ids)) throw Error('Plan changed. Find cover again.');
    next.owners = expected.ids.map((p, r) => d.locks[r] ? d.owners[r] : p);
    return validate(next);
  }
  return { sample, limits, validate, valid, clone, current, count, solve, preview, apply };
})();
if (typeof module !== 'undefined') module.exports = ShiftWeave;
