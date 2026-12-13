'use strict';
// Run the bundled application with all network APIs unavailable. No user notes or browser
// profile are accessed. The same isolated store is passed on between simulated opens.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(process.argv[2],'utf8');
assert(html.includes("connect-src 'none'"));assert(html.includes('x-dns-prefetch-control'));
assert.doesNotMatch(html,/serviceWorker\.register|https?:\/\/(?:[\w-]+\.)?github\.(com|io)/i);
const scripts=new Map([...html.matchAll(/<script id="([^"]+)" type="application\/json">([\s\S]*?)<\/script>/g)].map(x=>[x[1],x[2]]));
const ids=JSON.parse(scripts.get('bundled-codes')),original=JSON.parse(scripts.get('content-data'));
assert.equal(ids.length,original.codes.length);
const deckArt=JSON.parse(scripts.get('bundled-art')).tarot;
assert.deepEqual(Object.keys(deckArt).map(Number),[0,1,2,3,4,5,7,8,9,10,11,12,13,14,16,18]);
for(const src of Object.values(deckArt)){
  assert(src.startsWith('data:image/jpeg;base64,'));
  assert.equal(html.indexOf(src),html.lastIndexOf(src));
}
const executable=new vm.Script(html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>')));
const storage=new Map(),db={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const noop=()=>{},zeroNetwork=[],base='file:///reader/Chinese-laws.html';
const fail=url=>{zeroNetwork.push(url);throw Error('No network')};
function launch(href){
  const mock=()=>({addEventListener:noop,classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},style:{setProperty:noop},dataset:{},querySelector:()=>null,querySelectorAll:()=>[],append:noop,appendChild:noop,insertAdjacentHTML:noop,setAttribute:noop,getBoundingClientRect:()=>({top:0,bottom:0}),showModal(){this.open=true;},close(){this.open=false;}});
  const nodes={app:mock(),modal:mock(),'selection-tools':mock(),toast:mock()};
  const doc={...mock(),getElementById:k=>scripts.has(k)?{textContent:scripts.get(k)}:nodes[k]||null,createElement:mock,documentElement:mock(),head:mock(),body:mock(),fonts:{ready:Promise.resolve()}};
  const env={fetch:fail,XMLHttpRequest:fail,WebSocket:fail,document:doc,localStorage:db,sessionStorage:db,matchMedia:()=>({matches:false,addEventListener:noop}),addEventListener:noop,scrollTo:noop,scrollY:0,getSelection:()=>null,history:{replaceState:(_state,_title,url)=>{env.location=new URL(url,env.location.href);}},navigator:{userAgent:'Offline',onLine:false,sendBeacon:fail},location:new URL(href),getComputedStyle:()=>({getPropertyValue:()=>''}),setTimeout:noop,clearTimeout:noop,setInterval:noop,requestAnimationFrame:noop,URL,URLSearchParams,Intl,Blob,TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,console,structuredClone};
  env.window=env;vm.createContext(env);const run=s=>vm.runInContext(s,env);executable.runInContext(env);
  assert(nodes.app.innerHTML.includes('study-cover')||nodes.app.innerHTML.includes('reader-grid'));
  return {run,env,nodes};
}
(async()=>{
  let home=launch(base),routes=new Map(),pairs=0;
  for(const c of original.codes)routes.set(c.id,home.run('codeHref(DATA.codes.find(c=>c.id==='+JSON.stringify(c.id)+'))'));
  assert.equal(new Set(routes.values()).size,ids.length);
  for(const [id,url] of routes){
    assert.equal(new URL(url).pathname,new URL(base).pathname);
    assert.equal(new URL(url).protocol,'file:');assert.equal(url.split('#')[0],base);
    const {run,nodes}=launch(url);
    await run('serviceStarted');
    assert.equal(run('CODEX.id'),id);assert.equal(run('service.connected'),false);
    assert.equal(run('serviceFreeEdition()'),'单文件离线版');
    assert(!nodes.app.innerHTML.includes('data-view="ai"'));
    assert(!run("ui.prefsTopic='about';settingsDesk()").includes('github'));
    assert.equal(run('tarotOn()'),false);
    run("ui.feedPool='all';ui.feedId=M.sequence(state.year)[0];deviceSettings.tarot=true;ui.revealed=false");
    const face=run('renderPractice()');
    assert(face.includes('src="data:image/jpeg;base64,'));
    assert(!face.includes('data-action="tarot-deck"'));
    const pick=run('tarotFor(ui.feedId,state.year)');
    assert(face.includes(deckArt[pick.n]));
    run('ui.revealed=true');
    assert(run('renderPractice()').includes(deckArt[pick.n]));
    run("deviceSettings.tarotSet='major';saveDeviceSettings()");
    const reentry=launch(url);
    assert.equal(reentry.run('tarotOn()'),true);assert.equal(reentry.run('tarotCards().length'),16);
    run("deviceSettings.tarot=false;deviceSettings.tarotSet='focus';saveDeviceSettings()");
    assert(!run('renderPractice()').includes('class="tarot-panel'));
    for(const c of run('DATA.codes')){
      const linked=await run('crossBook')(c);
      assert.equal(linked.codex.id,c.id);assert.equal(linked.edition.storageKey,c.storageKey);
      assert(!linked.seedNotes.length&&!linked.importedNotes.length);
      if(c.id!==id)pairs++;
    }
    run("M.addNote(state,{unitId:M.sequence(state.year)[0],year:state.year,text:'断网复核'+CODEX.id});persist();");
    const json=JSON.parse(run('bookBackup()'));assert.equal(json.notes.at(-1).text,'断网复核'+id);
    const bytes=run("StudyFiles.word([['title','断网导出'],['law',state.notes.at(-1).text]])");
    assert.equal(Buffer.from(bytes).readUInt32LE(0),0x04034b50);
    const nextUnit=run('M.sequence(state.year)[1]');
    const linkedAddress=run('addressOf')(nextUnit);
    assert.equal(linkedAddress.split('#')[0],base);
    const jump=launch(linkedAddress);
    assert.equal(jump.run('CODEX.id'),id);
    assert.equal(jump.run('state.current'),nextUnit);
    assert.equal(jump.run('ui.view'),'reader');
    jump.run("ui.view='outline';render()");
    assert.equal(jump.env.location.href,url);
    const second=launch(url);assert.equal(second.run('state.notes.at(-1).text'),'断网复核'+id);
    console.log('PASS',id,'first open, switch, read, persist/reopen, JSON, Word');
  }
  const user=launch(base);
  user.run("updateExportFormat('line','1.5');updateExportFormat('cn','楷体')");
  user.run("deviceSettings.showChanges=false;deviceSettings.appearance='glass';saveDeviceSettings()");
  const saved=launch(base);assert.equal(saved.run('ui.changes'),false);assert.equal(saved.run('deviceSettings.appearance'),'glass');
  assert.equal(saved.run('deviceSettings.exportFormat.line'),1.5);
  assert.equal(saved.run('deviceSettings.exportFormat.cn'),'楷体');
  assert.match(saved.run('feedbackPanel()'),/mailto:codesnote@163\.com/);
  saved.run('updateExportFormat()');assert.equal(launch(base).run('deviceSettings.exportFormat.line'),1);
  console.log('PASS export preferences reopen, restore defaults, offline mail link');
  saved.run("localStorage.setItem(PersonalCodes.key(originalBook),JSON.stringify([{id:'mine-abcdef123456abcdef123456',title:'课内测试',year:2026,text:'第一条　自建正文。'}]))");
  const mine=launch(base+'#law=mine-abcdef123456abcdef123456');
  assert(mine.run('CODEX.personal'));
  const next=mine.run('codeHref(DATA.codes.find(c=>!c.personal&&c.id!==originalBook.codex.id))');
  assert(!next.includes('law=mine-'));assert(!launch(next).run('CODEX.personal'));
  mine.run("M.addNote(state,{unitId:M.sequence(state.year)[0],year:state.year,text:'自建记录'});persist();");
  const backup=launch(base);let packet;
  backup.env.confirm=()=>true;backup.env.take=t=>packet=JSON.parse(t);
  backup.run('download=(name,t)=>take(t)');await backup.run('backupShelf()');
  assert.equal(packet.books.length,ids.length+1);
  assert.equal(new Set(packet.books.map(b=>b.id)).size,ids.length+1);
  assert(packet.books.every(b=>b.state.notes.length===1));
  assert.equal(packet.books.find(b=>b.personalRecord).personalRecord.text,'第一条　自建正文。');
  storage.clear();
  const restore=launch(base);restore.env.confirm=()=>true;
  await restore.run('inspectLibrary')(packet);await restore.run('inspectLibrary')(packet);
  for(const b of packet.books){
    const addr=b.personalRecord?base+'#law='+b.id:routes.get(b.id);
    const page=launch(addr);
    assert.equal(page.run('state.notes.length'),1);
    assert.equal(page.run('state.notes[0].text'),b.state.notes[0].text);
  }
  console.log('PASS deep links and whole-shelf backup, empty-store restore and duplicate import across',packet.books.length,'books');
  await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(zeroNetwork,[]);
  console.log('PASS',pairs,'cross-book directions, personal book, settings persistence, zero API requests');
})().catch(e=>{console.error(e);process.exitCode=1;});
