'use strict';
// The original questions and the optional guided set share the same artwork and
// note format. Restricting access to the teacher's index never removes student pictures.
function tarotData(){return DATA.games?.tarot||null;}
function tarotUi(){
  const group=deviceSettings.tarotSet||'focus';
  if(ui.tarot?.group!==group)ui.tarot={group,drawn:{},seen:[],round:[]};
  return ui.tarot;
}
function tarotCards(){
  const all=tarotData()?.cards||[];
  if(deviceSettings.tarotSet==='major')return all;
  const chosen=all.filter(c=>c.focus).map(c=>({...c,...c.focus,reversedFor:undefined}));
  return chosen.length?chosen:all;
}
function tarotPreferences(){
  const data=tarotData();if(!data?.cards?.length)return '';
  const count=data.cards.filter(c=>c.focus).length,enabled=tarotOn();
  const example=tarotCards().find(c=>c.n===11)||tarotCards()[0];
  return `<section class="settings-card prefs-card tarot-prefs"><h3>塔罗研读</h3>
    ${switchRow('tarot','记忆卡片配一张塔罗牌','复习法条时，借一张图和一个问题练习法律解释。关闭后保留已写的笔记。')}
    ${enabled?`<div class="tarot-options">
      ${count?choiceGroup('研读牌组',[['focus',`法律解释精选 · ${count} 张`],['major',`大阿卡纳 · ${data.cards.length} 张`]],deviceSettings.tarotSet,'set-tarot-set'):''}
      <p class="note-source">${deviceSettings.tarotSet==='major'?'每张牌配有原来的研读问题。':'文义、体系、历史、目的解释各 3 张。'}在同一次复习中，优先抽取没见过的牌。正位提出问题，逆位换个角度追问。</p>
      <div class="tarot-example">${tarotFace(example,false)}<div><span class="pill">提问示例 · ${esc(example.method)}</span>
        <p>${esc(example.upright)}</p><small>逆位追问</small><p>${esc(example.reversed)}</p></div></div>
      <p class="note-source">牌面取自韦特塔罗，由 Pamela Colman Smith 绘制。读图是为了提问，答案要回到法条中寻找。</p>
    </div>`:''}</section>`;
}
function tarotOn(){return !!tarotData()&&!!deviceSettings.tarot;}

// ---------- Pure parts (tested in test-games.cjs) ----------
// The question a card asks: reversed cards may have another wording for a given code (reversedFor).
function tarotQuestion(card,reversed,codeId){return reversed?card.reversedFor?.[codeId]||card.reversed:card.upright;}
function tarotTitle(card,reversed){return `【${card.name}·${reversed?'逆位':'正位'}】`;}
// One article and one card. Articles and cards drawn recently (seen) are avoided while others remain.
function tarotDraw(cards,unitIds,seen=[],random=Math.random){
  if(!cards.length||!unitIds.length)return null;
  const pick=(list,used)=>{const rest=list.filter(x=>!used.includes(x));const from=rest.length?rest:list;return from[Math.floor(random()*from.length)];};
  const unitId=pick(unitIds,seen.map(s=>s.unitId)),n=pick(cards.map(c=>c.n),seen.map(s=>s.n));
  return {unitId,n,reversed:random()<.5};
}
// Reads 【正义·逆位】… back from a note's question.
function tarotOfNote(note,cards){
  const m=/^【(.+?)·(正位|逆位)】/.exec(note.question||'');if(!m)return null;
  const card=cards.find(c=>c.name===m[1]);return card?{card,reversed:m[2]==='逆位'}:null;
}

// ---------- With the memory card ----------
function tarotFace(card,reversed){
  const picture=DATA.gameImages?.tarot?.[card.n];
  if(picture)return `<figure class="tarot-card picture ${reversed?'reversed':''}"><img src="${picture}" alt="${esc(card.name)}，${reversed?'逆位':'正位'}"><figcaption>${esc(card.numeral)} · ${esc(card.name)} · ${reversed?'逆位':'正位'}</figcaption></figure>`;
  return `<div class="tarot-card ${reversed?'reversed':''}" aria-label="${esc(card.name)}，${reversed?'逆位':'正位'}"><span class="tarot-numeral">${esc(card.numeral)}</span><span class="tarot-glyph" aria-hidden="true"></span><strong>${esc(card.name)}</strong><span class="tarot-side">${reversed?'逆位':'正位'}</span></div>`;
}
// The card that goes with a memory card: drawn once when the memory card first shows, kept while the page is open.
function tarotFor(unitId,year,again=false){
  const cards=tarotCards(),t=tarotUi(),key=unitId+'@'+year;
  if(again||!cards.some(c=>c.n===t.drawn[key]?.n)){
    const previous=t.drawn[key]?.n;
    if(t.round.length>=cards.length)t.round=[];
    // At round boundaries avoid the card the student just saw, even when they
    // returned to a previously opened article.
    let pool=cards.filter(c=>!t.round.includes(c.n));
    if(pool.length===1&&pool[0].n===previous&&cards.length>1){
      // A revisited article can be holding the last card of a different round.
      // Finish this round on another article and still honour 换一张牌.
      pool=cards.filter(c=>c.n!==previous);
    }else if(pool.length>1)pool=pool.filter(c=>c.n!==previous);
    const d=tarotDraw(pool,[unitId],t.seen);
    if(!t.round.includes(d.n))t.round.push(d.n);
    t.drawn[key]={n:d.n,reversed:d.reversed};
    t.seen=[...t.seen,{unitId:'',n:d.n}].slice(-8);
  }
  return {...t.drawn[key],card:cards.find(c=>c.n===t.drawn[key].n)};
}
// cover: the card lies where the law text will be, until the answer is shown; otherwise a smaller panel below the memory card.
function tarotPanel(unitId,year,cover=false){
  if(!tarotOn())return '';
  const {card,reversed}=tarotFor(unitId,year),written=state.notes.filter(n=>n.unitId===unitId&&n.year===year&&tarotOfNote(n,tarotData().cards)).length;
  return `<section class="tarot-panel ${cover?'cover':''}">${tarotFace(card,reversed)}<div class="tarot-reading">${cover?'<p class="tarot-recall">先试着回忆这一条的原文，再想牌上的问题。</p>':''}<div class="tarot-question"><span class="pill">${esc(card.method)}${card.topic?' · '+esc(card.topic):''}</span><p>${esc(tarotQuestion(card,reversed,CODEX.id))}</p>${card.meaning?`<p class="tarot-meaning">${esc(card.meaning)}</p>`:''}</div><div class="row wrap"><button class="btn primary" data-action="tarot-write">写下我的理解</button><button class="btn" data-action="tarot-card">换一张牌</button>${DATA.edition.tarotDeck!==false?'<button class="text-btn" data-action="tarot-deck">查看牌组</button>':''}</div>${written?`<p class="note-source">这一条已有 ${written} 则塔罗笔记，在法条精读中可以看到。</p>`:''}</div></section>`;
}
function showTarotDeck(){
  if(DATA.edition.tarotDeck===false)return;
  const cards=tarotCards(),data=tarotData();
  showModal(`${deviceSettings.tarotSet==='major'?'大阿卡纳':'法律解释精选'} · ${cards.length} 张`,`<p class="note-source">${esc(data.about)}</p><div class="tarot-deck">${cards.map(c=>`<article>${tarotFace(c,false)}<div><header><strong>${esc(c.name)}</strong><span class="pill">${esc(c.method)}${c.topic?' · '+esc(c.topic):''}</span></header><p><b>正位</b>${esc(c.upright)}</p><p><b>逆位</b>${esc(tarotQuestion(c,true,CODEX.id))}</p>${c.meaning?`<p class="tarot-meaning">${esc(c.meaning)}</p>`:''}</div></article>`).join('')}</div>`);
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action^="tarot-"]');if(!el||!tarotData())return;
  try{
    switch(el.dataset.action){
      case 'tarot-card':if(ui.feedId){tarotFor(ui.feedId,state.year,true);render();}break;
      case 'tarot-deck':showTarotDeck();break;
      case 'tarot-write':{
        if(!ui.feedId)break;
        const {card,reversed}=tarotFor(ui.feedId,state.year),unit=M.get(ui.feedId);
        showModal(tarotTitle(card,reversed),`<form id="tarot-form"><p>${esc(label(unit))} · ${state.year} 年</p><p class="tarot-ask">${esc(tarotQuestion(card,reversed,CODEX.id))}</p><label for="tarot-answer">我的理解</label><textarea id="tarot-answer" rows="7" placeholder="先自己想，再查资料核对。写下的内容会存为这一条的笔记。"></textarea><div class="modal-actions"><button type="submit" class="btn primary">存为笔记</button></div></form>`);
        break;
      }
    }
  }catch(error){toast(error.message||'操作未完成，请重试。');}
});
document.addEventListener('submit',event=>{
  if(event.target.id!=='tarot-form')return;event.preventDefault();
  try{
    const text=document.getElementById('tarot-answer').value.trim();
    if(!text){toast('先写下自己的理解，再保存。');return;}
    const {card,reversed}=tarotFor(ui.feedId,state.year);
    M.addNote(state,{unitId:ui.feedId,year:state.year,text,question:tarotTitle(card,reversed)+tarotQuestion(card,reversed,CODEX.id),methods:[card.method]});
    persist();closeModal();render();toast('已存为这一条的笔记。');
  }catch(error){toast(error.message||'操作未完成，请重试。');}
});
