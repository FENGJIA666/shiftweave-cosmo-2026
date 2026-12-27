'use strict';
const assert = require('node:assert/strict');
const S = require('../solver.js');

// Independent oracle. Walk posts rather than people and include all ways to leave a gap.
function enumerate(d, direct) {
  const taken = new Set(), free = [];
  let fixed = 0, best = [-1, Infinity];
  d.roles.forEach((_, r) => {
    const i=d.owners[r], owner=d.people[i];
    const active=!!(owner && owner.present && owner.skills[r]);
    if (d.locks[r] || (direct && active)) {
      if (owner) taken.add(i);
      if (active) fixed++;
    } else free.push({r,previous:active?i:null});
  });
  function search(j, filled, moved) {
    if (filled + free.length - j < best[0]) return;
    if (j === free.length) {
      if (filled>best[0] || (filled===best[0] && moved<best[1])) best=[filled,moved];
      return;
    }
    const {r,previous}=free[j];
    d.people.forEach(({present,skills},i) => {
      if (!present || !skills[r] || taken.has(i)) return;
      taken.add(i);
      search(j+1,filled+1,moved+Number(previous!==null && i!==previous));
      taken.delete(i);
    });
    search(j+1,filled,moved+Number(previous!==null));
  }
  search(0,fixed,0);
  return best;
}
function compare(d) {
  const result=S.preview(d);
  for (const [direct,plan] of [[false,result.plan],[true,result.direct]]) {
    const [coverage,changes]=enumerate(d,direct);
    assert.deepEqual([plan.covered,plan.moved],[coverage,changes]);
    assert.equal(plan.gaps,d.roles.length-coverage);
    const filled=plan.ids.filter(i=>i!==null);
    assert.equal(new Set(filled).size,coverage);
    assert.equal(filled.length,coverage);
    plan.ids.forEach((i,r)=>{
      if(i!==null) assert.ok(d.people[i].present && d.people[i].skills[r]);
      if(d.locks[r]){
        const original=d.owners[r], p=d.people[original];
        assert.equal(i, p && p.present && p.skills[r] ? original : null);
        if(i===null)assert.ok(!filled.includes(original));
      }
    });
  }
  assert.ok(result.plan.covered>=result.direct.covered);
  return result.plan.covered>result.direct.covered;
}
let seed=252801;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function shuffle(a){
  a=a.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function randomCase(n,m) {
  const d=S.sample();
  d.roles=Array.from({length:n},(_,i)=>'Post '+i);
  d.people=Array.from({length:m},(_,i)=>({name:'Alias '+i,present:random()>.23,skills:d.roles.map(()=>random()>.48)}));
  const permutation=shuffle(d.people.map((_,i)=>i));
  d.owners=d.roles.map((_,i)=>i<m&&random()>.16?permutation[i]:null);
  d.locks=d.roles.map(()=>random()<.22);
  return d;
}
const d=S.sample();
d.people[0].present=false;
const a=S.preview(d);
assert.deepEqual(a.direct.ids,[null,1,2]);
assert.deepEqual(a.plan.ids,[1,2,3]);
assert.equal(a.plan.moved,2);
assert.deepEqual(S.apply(d,a).owners,[1,2,3]);
assert.deepEqual(d.owners,[0,1,2]);
d.locks[1]=true;
assert.throws(()=>S.apply(d,a),/changed/);
assert.deepEqual(S.preview(d).plan.ids,[null,1,2]);
d.locks=[true,false,false];
const locked=S.preview(d);
assert.deepEqual(locked.plan.ids,[null,1,2]);
assert.deepEqual(S.apply(d,locked).owners,[0,1,2]);
d.locks[0]=false;
d.people[3].skills[0]=true;
assert.throws(()=>S.apply(d,a),/changed/);
assert.deepEqual(S.preview(d).plan,S.preview(d).direct);
assert.deepEqual(S.solve(d).ids,[3,1,2]);
d.people[2].present=false; // Two absences, one spare. One post must stay open.
const key=S.solve(d);
assert.equal(key.gaps,1);
for(let i=0;i<10;i++){
  const order=shuffle([0,1,2,3]), other=S.clone(d);
  other.people=order.map(p=>d.people[p]);
  other.owners=d.owners.map(p=>order.indexOf(p));
  const alt=S.solve(other);
  assert.deepEqual([alt.gaps,alt.moved],[key.gaps,key.moved]);
  compare(other);
}
assert.throws(()=>S.validate({...d,owners:[0,0,1]}),/cannot hold two/);
assert.throws(()=>S.validate({...d,roles:['door',' Door ','Sound']}),/different/);
assert.throws(()=>S.validate({...d,locks:[true,false]}),/locks/);
assert.throws(()=>S.validate({...d,owners:[0,1,99]}),/assignments/);
assert.throws(()=>S.validate({...d,roles:new Array(9).fill('X')}),/1–8/);
const matrix={tested:0,better:0};
for(let mask=0;mask<4096;mask++){
  const x=S.sample();
  x.people.forEach((p,i)=>{p.skills=x.roles.map((_,r)=>!!(mask & (1<<(i*3+r))));});
  for(let absent=0;absent<4;absent++){
    x.people.forEach((p,i)=>{p.present=i!==absent;});
    for(let lock=-1;lock<3;lock++){
      x.locks=x.roles.map((_,r)=>r===lock);
      matrix.better+=Number(compare(x));matrix.tested++;
    }
  }
}
assert.deepEqual(matrix,{tested:65536,better:7752});
const synthetic={tested:0,better:0};
for(let n=2;n<=5;n++)for(let m=3;m<=7;m++)for(let i=0;i<2000;i++){
  synthetic.better+=Number(compare(randomCase(n,m)));synthetic.tested++;
}
const max=randomCase(8,16);
max.locks.fill(false);
max.people.forEach(p=>{p.skills.fill(true);p.present=true;});
assert.equal(S.solve(max).covered,8);
assert.equal(S.solve(max).moved,0);
console.log(JSON.stringify({matrix,synthetic,permutations:10,mismatches:0}));
