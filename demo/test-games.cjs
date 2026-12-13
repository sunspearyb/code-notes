// 塔罗研读: the card table is complete and well-formed, drawing is fair and avoids repeats,
// and an answer saved as a note is an ordinary valid note that survives backup and merge.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const data=require('./test-data.cjs')();
const tarot=JSON.parse(fs.readFileSync(path.join(__dirname,'games/tarot.json'),'utf8'));
const read=f=>fs.readFileSync(path.join(__dirname,'src',f),'utf8');
const context=vm.createContext({data,URL,Intl,console,crypto:require('node:crypto').webcrypto,document:{addEventListener(){}},deviceSettings:{tarot:true},DATA:{games:{tarot},edition:{}},ui:{}});
vm.runInContext(['model.js','notebook.js','learning-model.js','games.js'].map(read).join('\n'),context);
const M=vm.runInContext('createLearningModel({...data,seedNotes:[],importedNotes:[]})',context);
const call=(name,...args)=>context[name](...args);

const approved=[0,1,2,3,4,5,7,8,9,10,11,12,13,14,16,18];
assert.deepEqual(tarot.cards.map(c=>c.n),approved);
const jpgs=fs.readdirSync(path.join(__dirname,'games/tarot')).filter(f=>/\.jpg$/i.test(f));
assert.deepEqual(jpgs.sort(),approved.map(n=>n+'.jpg').sort());
assert.equal(new Set(tarot.cards.map(c=>c.name)).size,approved.length);
for(const c of tarot.cards){
  assert.ok(M.methods.includes(c.method),`${c.name}: method`);
  for(const k of ['numeral','name','upright','reversed','meaning'])assert.ok(typeof c[k]==='string'&&c[k].trim(),`${c.name}: ${k}`);
  assert.ok(!/[【】]/.test(c.name));
}
// Exercise per-code question overrides independently of the current selection.
const example={...tarot.cards.find(c=>c.n===4),reversedFor:{'cn-constitution':'哪一条规定了这项职权？'}};
assert.equal(call('tarotQuestion',example,false,'cn-constitution'),example.upright);
assert.equal(call('tarotQuestion',example,true,'cn-civil-code'),example.reversed);
assert.equal(call('tarotQuestion',example,true,'cn-constitution'),example.reversedFor['cn-constitution']);

// Drawing: every card and both sides come up; recent articles and cards are avoided.
let seed=7;const random=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
const units=M.sequence(2018),drawn=new Set(),sides=new Set();let seen=[];
for(let i=0;i<600;i++){
  const d=call('tarotDraw',tarot.cards,units,seen,random);
  assert.ok(units.includes(d.unitId));
  assert.ok(!seen.some(s=>s.unitId===d.unitId||s.n===d.n),'no repeat among the last eight');
  drawn.add(d.n);sides.add(d.reversed);seen=[...seen,{unitId:d.unitId,n:d.n}].slice(-8);
}
assert.deepEqual([...drawn].sort((a,b)=>a-b),approved);assert.equal(sides.size,2);
assert.equal(call('tarotDraw',tarot.cards,[],[]),null);
assert.equal(call('tarotDraw',tarot.cards,['a33'],[{unitId:'a33',n:3}],random).unitId,'a33','a single article can be drawn again');

// The answer is an ordinary note.
const s=M.fresh(),card=tarot.cards.find(c=>c.n===11);
const note=M.addNote(s,{unitId:'a33',year:2018,text:'平衡的是……',question:call('tarotTitle',card,true)+call('tarotQuestion',card,true,'cn-constitution'),methods:[card.method]});
M.saveCard(s,'a33',2018,[],'whole');M.validate(s);
const back=call('tarotOfNote',note,tarot.cards);
assert.equal(back.card.n,11);assert.equal(back.reversed,true);
assert.equal(call('tarotOfNote',{question:'【不存在的牌·正位】x'},tarot.cards),null);
assert.equal(call('tarotOfNote',{question:'普通问题'},tarot.cards),null);
const merged=M.merge(M.fresh(),JSON.parse(JSON.stringify(s))).state;
assert.equal(merged.notes.length,1);assert.ok(call('tarotOfNote',merged.notes[0],tarot.cards));
assert.equal(M.merge(s,JSON.parse(JSON.stringify(s))).state.notes.length,1);
// Imported answers to retired cards survive as plain notes with no artwork.
const prior=M.fresh(),oldText='保留旧答案',oldQuestion='【恋人·正位】原有问题';
M.addNote(prior,{unitId:'a33',year:2018,text:oldText,question:oldQuestion,methods:['体系解释']});
const restored=M.merge(M.fresh(),JSON.parse(JSON.stringify(prior))).state.notes[0];
assert.equal(restored.text,oldText);assert.equal(restored.question,oldQuestion);
assert.equal(call('tarotOfNote',restored,tarot.cards),null);
call('tarotUi').drawn['a33@2018']={n:6,reversed:false};
assert.ok(approved.includes(call('tarotFor','a33',2018).card.n));
// With a memory card: one card per article while the page is open; 换一张牌 draws another.
const first=call('tarotFor','a33',2018);assert.deepEqual([call('tarotFor','a33',2018).n,call('tarotFor','a33',2018).reversed],[first.n,first.reversed]);
assert.notEqual(call('tarotFor','a33',2018,true).n,first.n);assert.equal(call('tarotOn'),true);
// Public editions conceal the full deck, while the teacher edition and the two study actions remain.
Object.assign(context,{state:s,CODEX:data.codex,esc:s=>String(s)});
for(const flag of [undefined,false,true]){
  context.DATA.edition.tarotDeck=flag;
  const panel=call('tarotPanel','a33',2018);
  assert.equal(panel.includes('data-action="tarot-deck"'),flag!==false);
  assert.ok(panel.includes('data-action="tarot-card"'));
  assert.ok(panel.includes('data-action="tarot-write"'));
}
console.log('Passed: 16 cards with a method and two questions each, a fair draw without recent repeats, answers saved as ordinary notes.');

// Both modes share art and stable note names. The 12 guided cards cover 3 per method.
context.DATA.gameImages={tarot:{}};
for(const c of tarot.cards){
  const raw=fs.readFileSync(path.join(__dirname,'games/tarot',c.n+'.jpg'));
  assert.equal(require('node:crypto').createHash('sha256').update(raw).digest('hex'),c.sha256);
  context.DATA.gameImages.tarot[c.n]='data:image/jpeg;base64,'+raw.toString('base64');
}
context.DATA.edition.tarotDeck=false;
context.deviceSettings.tarot=false;
assert.equal(call('tarotPanel','a33',2018),'');
context.deviceSettings.tarot=true;
for(const mode of ['major','focus']){
  context.deviceSettings.tarotSet=mode;
  const allowed=call('tarotCards'),size=mode==='focus'?12:approved.length;
  assert.equal(allowed.length,size);
  if(mode==='focus'){
    const counts={};
    for(const c of allowed){
      counts[c.method]=(counts[c.method]||0)+1;
      assert(c.topic&&c.meaning&&c.reversed!==c.upright);
      assert.equal(call('tarotQuestion',c,true,'cn-constitution'),c.focus.reversed);
    }
    assert.deepEqual(Object.values(counts),[3,3,3,3]);
  }
  for(let round=0;round<3;round++){
    const batch=new Set();
    for(let j=0;j<size;j++){
      const r=call('tarotFor','a33',2018,true),pic=context.DATA.gameImages.tarot[r.n];
      const panel=call('tarotPanel','a33',2018,true);
      assert(pic&&panel.includes(pic));assert(!panel.includes('tarot-deck'));
      assert.equal(call('tarotFor','a33',2018).n,r.n);
      assert.equal(call('tarotOfNote',{question:call('tarotTitle',r.card,r.reversed)},tarot.cards).card.n,r.n);
      batch.add(r.n);
    }
    assert.deepEqual([...batch].sort((a,b)=>a-b),mode==='focus'?[1,2,4,5,7,8,9,10,11,13,14,16]:approved);
  }
}
let teacherView='';
context.showModal=(title,body)=>teacherView=body;
call('showTarotDeck');assert(!teacherView);
context.DATA.edition.tarotDeck=true;call('showTarotDeck');assert.equal((teacherView.match(/<img /g)||[]).length,12);
context.deviceSettings.tarotSet='major';call('showTarotDeck');assert.equal((teacherView.match(/<img /g)||[]).length,approved.length);
console.log('PASS both sets, full draw cycles, all original images, guided prompts, teacher/student visibility');
