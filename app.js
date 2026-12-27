'use strict';
const S = ShiftWeave;
const $ = id => document.getElementById(id);
let data = S.sample(), proposal = null, backup = null, justApplied = false, isSample = true;
const storageKey = 'shiftweave-roster-v1';
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const label = p => p === null ? 'Open' : esc(data.people[p].name);
const svg = path => '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+path+'</svg>';
const arrow = svg('<path d="M4 12h16m-6-6 6 6-6 6"/>');
const lockIcon = locked => svg('<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M12 14v3M8 10V7a4 4 0 0 1 8 0'+(locked?'v3':'')+'"/>');
function avatar(p) {
  const initial = [...data.people[p].name][0];
  return '<span class="avatar a'+(p%4)+'" aria-hidden="true">'+esc(initial.toUpperCase())+'</span>';
}
function notice(line) { $('live').textContent = line; }
function problem(r) {
  const p = data.owners[r];
  return p === null ? 'Unassigned' : !data.people[p].present ? 'Absent' : 'Needs training';
}
function slotName(p) {
  const pos = data.owners.indexOf(p);
  return pos === -1 ? 'Standby' : esc(data.roles[pos]);
}
function board() {
  const now = S.current(data), n = data.roles.length, count = S.count(now);
  $('title').textContent = data.name;
  $('when').textContent = data.when;
  $('tag').textContent = isSample ? 'SAMPLE SHIFT' : 'LOCAL SHIFT';
  $('number').textContent = count+' / '+n;
  $('capacity').textContent = count === n ? 'All posts staffed' : (n-count)+' open';
  $('posts').innerHTML = data.roles.map((role,r) => {
    const name = esc(role), id = data.owners[r], locked = data.locks[r];
    return '<div class="post"><b class="job"><span class="badge">'+String(r+1).padStart(2,'0')+'</span>'+name+'</b>'+
      '<span class="who">'+(now[r] !== null ? avatar(id)+label(id) :
      '<span class="missing">'+(id===null?'Open':label(id)+' · '+problem(r))+'</span>')+'</span>'+
      '<button class="lock" id="lock-'+r+'" aria-label="'+(locked?'Unlock ':'Lock ')+name+'" aria-pressed="'+locked+'">'+lockIcon(locked)+(locked?'Locked':'Lock')+'</button></div>';
  }).join('');
  $('people').innerHTML = data.people.map((p,i) =>
    '<div class="person'+(p.present?'':' absent')+'">'+avatar(i)+'<span class="alias">'+esc(p.name)+'</span><div class="skills">'+
    p.skills.map((s,r)=>s?'<span class="chip">'+esc(data.roles[r])+'</span>':'').join('')+
    (!p.skills.some(Boolean)?'<small>No training</small>':'')+'</div><button id="absent-'+i+'" class="mark" aria-label="'+(p.present?'Mark absent':'Mark present')+' · '+esc(p.name)+'">'+(p.present?'Mark absent':'Mark present')+'</button></div>'
  ).join('');
  data.roles.forEach((_,r)=>$('lock-'+r).onclick=()=>{
    data.locks[r]=!data.locks[r]; invalidate('lock-'+r);
  });
  data.people.forEach((p,i)=>$('absent-'+i).onclick=()=>{
    p.present=!p.present; invalidate('absent-'+i);
  });
  $('handoff').innerHTML = '<h1>'+esc(data.name)+'</h1><p>'+esc(data.when)+'</p><h2>Local duty plan · '+count+' of '+n+' staffed</h2>'+
    '<table><thead><tr><th>Post</th><th>Volunteer</th><th>Commitment</th></tr></thead><tbody>'+
    now.map((p,r)=>'<tr><th>'+esc(data.roles[r])+'</th><td>'+(p===null?'OPEN · '+problem(r):label(p))+'</td><td>'+(data.locks[r]?'Locked':'Flexible')+'</td></tr>').join('')+
    '</tbody></table><p>Confirm changes with each volunteer. No messages have been sent.</p>';
  repair();
}
function invalidate(focus, message = '') {
  const stale = !!proposal;
  backup = null; proposal = null; justApplied = false;
  board();
  notice((message ? message+' ' : '')+(stale ? 'Roster changed. Find cover again.' : ''));
  if(focus) $(focus).focus({preventScroll:true});
}
const diagram = '<svg class="diagram" viewBox="0 0 340 80" aria-hidden="true">'+
  '<path d="M26 24H65C100 24 104 58 138 58H180C216 58 217 24 253 24H315" fill="none" stroke="#146057" stroke-width="3" stroke-dasharray="5 4"/>'+
  '<g stroke="#172c31" stroke-width="2"><circle cx="32" cy="24" r="20" fill="#fffef9"/><circle cx="166" cy="57" r="20" fill="#ffcd50"/><circle cx="305" cy="24" r="20" fill="#fffef9"/></g>'+
  '<text text-anchor="middle" x="32" y="29">01</text><text text-anchor="middle" x="166" y="62">02</text><text text-anchor="middle" x="305" y="29">03</text>'+
  '<path d="M80 36l11 1-2-11M241 14l10 10-4 11" fill="none" stroke="#146057" stroke-width="3"/></svg>';
function gapReason(r, plan) {
  if (data.locks[r]) return 'This post is locked. Unlock it to allow a replacement.';
  const able = data.people.flatMap((p,i) => p.present && p.skills[r] ? [i] : []);
  if (!able.length) return 'No present volunteer has this training.';
  const movable = able.filter(p => !data.locks[data.owners.indexOf(p)]);
  if (!movable.length) return able.map(label).join(', ')+' locked elsewhere.';
  return 'Trained volunteers also cover other posts. Another post would open.';
}
function repair() {
  const now=S.current(data), count=S.count(now), n=now.length, box=$('repair');
  const gaps=data.roles.filter((_,r)=>now[r]===null);
  const standby=data.people.flatMap((p,i)=>p.present&&!data.owners.includes(i)?[i]:[]);
  const action=(id, text)=>'<button class="primary" id="'+id+'">'+text+arrow+'</button>';
  let html='<div class="topline"><span class="eyebrow">COVER DESK</span>'+
    (backup?'<button id="undo">Undo</button>':'')+'</div>';
  let partial=false;
  if (proposal) {
    const {plan,direct}=proposal;
    const delta=plan.covered-direct.covered;
    partial=!!plan.gaps;
    const rows=plan.ids.map((p,r)=>{
      if (p===null) return '<div class="planline"><div><b class="missing">'+esc(data.roles[r])+' stays open</b><br>'+gapReason(r,plan)+'</div></div>';
      if(p===now[r]) return '';
      return '<div class="planline">'+avatar(p)+'<b>'+label(p)+'</b><em>'+slotName(p)+'</em>'+arrow+'<strong>'+esc(data.roles[r])+'</strong></div>';
    }).join('');
    html+='<h2>'+(partial ? plan.gaps+' post'+(plan.gaps===1?'':'s')+' still open' : delta ? 'A chain covers every post' : 'Direct cover works')+'</h2>'+
      '<p>'+(delta?'The chain covers '+delta+' more post'+(delta===1?'':'s')+' than direct cover.':'No improvement over direct cover.')+'</p>'+
      '<div class="compare"><div>Direct cover<b>'+direct.covered+' / '+n+'</b></div><div>Best plan<b>'+plan.covered+' / '+n+'</b></div></div>'+
      '<div class="changes">'+rows+'</div><p>'+plan.moved+' current volunteer'+(plan.moved===1?' changes':'s change')+' posts.</p>';
    if(plan.covered>count) html+=action('apply',partial?'Apply partial plan':'Apply changes');
    html+='<button class="link" id="discard">Discard preview</button>';
  } else if (justApplied) {
    partial=!!gaps.length;
    html+='<h2>'+(partial?gaps.length+' still open':'All posts covered')+'</h2><p>Local plan updated. Check with each volunteer before the shift. No messages were sent.</p>'+
      '<div class="changes">'+data.roles.map((role,r)=>now[r]===null?'<div class="planline missing">'+esc(role)+' is open</div>':
        '<div class="planline">'+avatar(now[r])+'<b>'+label(now[r])+'</b><strong>'+esc(role)+'</strong></div>').join('')+'</div>'+
      action('handoffPrint','Print duty plan');
  } else if (!gaps.length) {
    html+='<h2>Ready for a callout?</h2><p>'+(isSample?'Alex just called in sick. Mark Alex absent to see who can take the door.':'Mark a volunteer absent to check coverage. Lock any posts that must stay put.')+'</p>'+
      diagram+'<p><strong>1.</strong> Mark an absence.<br><strong>2.</strong> Check for a direct fill or a swap.<br><strong>3.</strong> Review changes before applying.</p>';
  } else {
    html+='<h2>'+esc(gaps.length===1?gaps[0]+' needs cover':gaps.length+' posts need cover')+'</h2>';
    if(standby.length===1) {
      const name=label(standby[0]), skills=data.roles.filter((_,r)=>data.people[standby[0]].skills[r]);
      html+='<p>'+name+' is on standby'+(skills.length?' and trained for '+skills.map(esc).join(', '):' with no training listed')+'.</p>';
    } else html+='<p>'+standby.length+' volunteers on standby. Check whether moving someone could fill a gap.</p>';
    if(gaps.length===1 && !standby.some(p=>data.people[p].skills[now.indexOf(null)])) html+='<div class="note">No direct replacement. A swap may help.</div>';
    html+=action('find','Find cover');
  }
  html+='<details class="explain"><summary>How it works</summary>Direct cover keeps everyone already covering a post. The best plan fills as many posts as possible, then keeps as many qualified volunteers in place as possible. One shift, one post per person. Locked posts never change, even if empty.</details>';
  box.classList.toggle('problem',partial);box.innerHTML=html;
  const on=(id,fn)=>{if($(id))$(id).onclick=fn;};
  on('find',()=>{proposal=S.preview(data);repair();notice('');focusPlan();});
  on('discard',()=>{proposal=null;repair();$('find')?.focus();});
  on('apply',()=>{
    try{const updated=S.apply(data,proposal);backup=data;data=updated;proposal=null;justApplied=true;board();notice('');focusPlan();}
    catch(e){invalidate(null,e.message);}
  });
  on('undo',()=>{data=backup;invalidate('find','Previous assignments restored.');});
  on('handoffPrint',()=>window.print());
}
function focusPlan(){
  const el=$('repair').querySelector('h2');el.tabIndex=-1;el.focus({preventScroll:true});
  if(innerWidth<761) $('repair').scrollIntoView({block:'start'});
}
function saveJSON(){return JSON.stringify(data,null,2);}
$('save').onclick=()=>{
  try{
    const previous=localStorage.getItem(storageKey);
    if(previous && previous!==saveJSON() && !confirm('Replace the saved shift on this device?')) return;
    localStorage.setItem(storageKey,saveJSON());
    notice('Current roster saved in this browser. Use Open to load it. Only save aliases.');
  }catch{notice('Browser storage is unavailable. Export a file instead.');}
};
$('export').onclick=()=>{
  const url=URL.createObjectURL(new Blob([saveJSON()],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='shiftweave.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notice('Current roster exported as JSON. Open it on another device to continue.');
};
$('print').onclick=()=>window.print();
$('reset').onclick=()=>{if(confirm('Replace the current roster with the fictional sample?')){data=S.sample();isSample=true;invalidate(null,'Sample restored.');}};
$('open').onclick=()=>{
  const f=$('files');
  f.innerHTML='<h2 id="fileTitle">Open a roster</h2><p>This replaces the current shift. Export first to keep a copy.</p>'+
   '<button id="local">Load saved shift</button> <button id="forget">Forget saved shift</button><p>Or choose an exported JSON file.</p>'+
   '<input type="file" id="import" accept=".json,application/json" aria-label="Choose a ShiftWeave file"><p id="fileError" role="alert"></p><button id="cancelOpen">Cancel</button>';
  f.showModal();$('cancelOpen').onclick=()=>f.close();
  function load(s){
    if(!s) throw Error('No saved shift found.');
    const x=S.validate(JSON.parse(s));
    if(!confirm('Open this shift and replace the current roster?'))return;
    data={format:x.format,name:x.name,when:x.when,roles:x.roles,locks:x.locks,owners:x.owners,
          people:x.people.map(({name,present,skills})=>({name,present,skills}))};
    isSample=false;f.close();invalidate(null,'Roster loaded.');
  }
  const error=()=>{$('fileError').textContent='Cannot open a valid shift. Check the file or saved copy.';};
  $('local').onclick=()=>{try{load(localStorage.getItem(storageKey));}catch{error();}};
  $('forget').onclick=()=>{try{if(confirm('Remove the saved shift from this browser?')){localStorage.removeItem(storageKey);$('fileError').textContent='Saved copy removed.';}}catch{error();}};
  $('import').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    if(file.size>65536){error();return;}
    try{const s=await file.text();if(f.open)load(s);}catch{error();}
  };
};
$('edit').onclick=()=>{
  const d=S.clone(data), el=$('editor');
  const button=(id,text,disabled=false)=>'<button id="'+id+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
  const input=(id,value,limit,label)=>'<input type="text" id="'+id+'" value="'+esc(value)+'" maxlength="'+limit+'" aria-label="'+esc(label)+'">';
  function form(){
    el.innerHTML='<h2 id="editorTitle">Edit shift</h2><p class="hint">One simultaneous shift. Use aliases only. Unlock posts on the board before reassigning them.</p>'+
      '<div class="meta"><label>Event'+input('name',d.name,42,'Event')+'</label><label>When and where'+input('whenEdit',d.when,64,'When and where')+'</label></div>'+
      '<h3>Posts &amp; current assignments</h3>'+d.roles.map((role,r)=>
        '<div class="editLine">'+input('role-'+r,role,18,'Post '+(r+1))+
        '<select id="owner-'+r+'" aria-label="Assigned to '+esc(role)+'"'+(d.locks[r]?' disabled':'')+'><option value="">Open</option>'+
        d.people.map((p,i)=>'<option value="'+i+'"'+(d.owners[r]===i?' selected':'')+'>'+esc(p.name)+'</option>').join('')+'</select>'+
        button('delrole-'+r,'Remove',d.locks[r]||d.roles.length===1)+'</div>').join('')+
      '<div class="actions">'+button('addrole','Add post',d.roles.length>=S.limits.roles)+'</div>'+
      '<h3>Volunteers &amp; training</h3><p class="hint">Tick every post a volunteer can cover. Untrained assignments count as open.</p>'+
      d.people.map((p,i)=>'<div class="personEdit"><div class="editLine">'+input('alias-'+i,p.name,18,'Alias '+(i+1))+
        button('delperson-'+i,'Remove',d.people.length===1||d.locks[d.owners.indexOf(i)])+'</div><div class="skillRow">'+
        d.roles.map((role,r)=>'<label><input type="checkbox" id="skill-'+i+'-'+r+'"'+(p.skills[r]?' checked':'')+'><span data-post="'+r+'">'+esc(role)+'</span></label>').join('')+'</div></div>').join('')+
      '<div class="actions">'+button('addperson','Add volunteer',d.people.length>=S.limits.people)+'</div><p role="alert" id="error"></p>'+
      '<div class="actions"><button id="cancel">Cancel</button><button class="primary" id="update">Update roster</button></div>';
    $('name').oninput=e=>d.name=e.target.value;$('whenEdit').oninput=e=>d.when=e.target.value;
    d.roles.forEach((role,r)=>{
      $('role-'+r).oninput=e=>{
        d.roles[r]=e.target.value;
        el.querySelectorAll('[data-post="'+r+'"]').forEach(s=>s.textContent=e.target.value);
      };
      $('owner-'+r).onchange=e=>d.owners[r]=e.target.value===''?null:Number(e.target.value);
      $('delrole-'+r).onclick=()=>{
        for(const a of [d.roles,d.owners,d.locks,...d.people.map(p=>p.skills)])a.splice(r,1);
        form();$('addrole').focus();
      };
    });
    d.people.forEach((p,i)=>{
      $('alias-'+i).oninput=e=>{
        p.name=e.target.value;
        d.roles.forEach((_,r)=>$('owner-'+r).options[i+1].textContent=p.name);
      };
      d.roles.forEach((_,r)=>$('skill-'+i+'-'+r).onchange=e=>p.skills[r]=e.target.checked);
      $('delperson-'+i).onclick=()=>{
        d.people.splice(i,1);
        d.owners=d.owners.map(v=>v===i?null:v!==null&&v>i?v-1:v);
        form();$('addperson').focus();
      };
    });
    $('addrole').onclick=()=>{
      d.roles.push('');d.owners.push(null);d.locks.push(false);d.people.forEach(p=>p.skills.push(false));
      form();$('role-'+(d.roles.length-1)).focus();
    };
    $('addperson').onclick=()=>{
      d.people.push({name:'',present:true,skills:d.roles.map(()=>false)});
      form();$('alias-'+(d.people.length-1)).focus();
    };
    $('cancel').onclick=()=>el.close();
    $('update').onclick=()=>{
      try{
        S.validate(d);
        d.name=d.name.trim();d.when=d.when.trim();d.roles=d.roles.map(v=>v.trim());d.people.forEach(p=>p.name=p.name.trim());
        data=d;isSample=false;el.close();invalidate('edit','Roster updated.');
      }catch(e){$('error').textContent=e.message;}
    };
  }
  form();el.showModal();
};
board();
