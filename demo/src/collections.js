'use strict';
function shelfPanel(){
  const mine=DATA.codes.filter(c=>c.personal);
  return `<section class="settings-card prefs-card"><h3>我的法典</h3>
    ${originalBook.shelfIssue?`<p role="alert">${esc(originalBook.shelfIssue)}</p>`:''}
    <div class="book-actions"><button class="btn primary" data-action="add-personal">添加法典</button><button class="btn" data-action="code-menu">切换法典</button></div>
    ${mine.map(c=>`<div class="book-actions"><button class="text-btn" data-action="switch-code" data-id="${c.id}">${esc(c.short)} · ${c.year} 年</button><button class="text-btn danger" data-action="hide-code" data-id="${c.id}">移出书库</button></div>`).join('')}
    <p>自建法典只保存在本机。收到新版本时请另建法典，避免错配旧笔记。</p></section>
    <section class="settings-card prefs-card"><h3>书库备份</h3><p>备份此存储区能访问的法典记录、自建原文、草稿和附件，含私密笔记。不同浏览器、设备、文件地址和端口可能各自存储。${usesServiceFiles()?'电脑服务附件和其他端口的法典请另做目录备份。':''}</p>
    <div class="book-actions"><button class="btn primary" data-action="shelf-export">备份整个书库</button><button class="btn" data-action="shelf-import">导入备份</button><input type="file" id="import-file" hidden accept=".json,application/json"></div></section>`;
}
function addPersonal(){
  showModal('添加法典',`<form id="personal-code">
    <p class="note-source">不需要 AI助手。每次导入一部法律的一个版本。先删去目录和页眉，章、节、条各起一行。</p>
    <div class="personal-fields"><div><label for="personal-title">名称</label><input id="personal-title" name="title" required maxlength="60" placeholder="如 行政复议法"></div>
    <div><label for="personal-year">文本年份</label><input id="personal-year" name="year" required type="number" min="1000" max="2999" placeholder="四位数字"></div></div>
    <label for="personal-source">出处（选填）</label><input id="personal-source" name="source" maxlength="800" placeholder="公布机关、日期或原文网址">
    <label for="personal-file">从文件读取（TXT、MD、DOCX）</label><input type="file" id="personal-file" accept=".txt,.md,.docx">
    <label for="personal-body">法条正文</label><textarea name="text" id="personal-body" required rows="7" maxlength="1500000" placeholder="第一章 总则&#10;第一条 ……&#10;第二条 ……"></textarea>
    <div id="personal-preview"></div><p class="study-error" role="alert"></p><div class="modal-actions"><button class="btn" type="button" data-action="close">取消</button><button class="btn primary" id="personal-submit">预览识别结果</button></div></form>`);
}
document.addEventListener('input',e=>{
  const f=e.target.form;if(f?.id!=='personal-code')return;
  f.querySelector('#personal-submit').textContent='预览识别结果';f.querySelector('#personal-preview').innerHTML='';f.readyRecord=null;
});
document.addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(e.target.id!=='personal-file'||!file)return;
  const f=e.target.form,err=f.querySelector('.study-error'),field=f.elements.namedItem('text'),b=f.querySelector('#personal-submit');
  if(field.value.trim()&&!confirm('用文件正文替换输入框中的文字吗？'))return;
  err.textContent='正在读取…';b.disabled=true;
  try{const body=await localFiles.legalText(file);field.value=body;field.dispatchEvent(new Event('input',{bubbles:true}));err.textContent='';}
  catch(ex){err.textContent=ex.message;}finally{b.disabled=false;}
});
document.addEventListener('submit',e=>{
  const f=e.target;if(f.id!=='personal-code')return;e.preventDefault();
  const err=f.querySelector('.study-error');err.textContent='';
  try{
    const records=PersonalCodes.records(originalBook),data=PersonalCodes.parse(Object.fromEntries(new FormData(f))),{record,history,sections,preface,warnings}=data;
    if(records.some(r=>r.title===record.title&&r.year===record.year&&r.text===record.text))throw Error('书库中已有相同版本，请直接切换。');
    if(f.readyRecord!==JSON.stringify(record)){
      const preview=f.querySelector('#personal-preview');
      preview.innerHTML=`<h3>${sections} 个标题 · ${history.units.length} 条</h3><p>请核对条号、段落与标题。${preface.length?'条号前的文字仅保存在原始文本中。':''}</p>
        ${warnings.slice(0,6).map(w=>`<p>${esc(w)}</p>`).join('')}
        <div class="legal-preview">${record.text.split('\n').map(t=>/^第.*(编|章|节)/.test(t)&&!/^第[^条]+条/.test(t)?`<b>${esc(t)}</b>`:esc(t)).join('\n')}</div>`;
      f.readyRecord=JSON.stringify(record);f.querySelector('#personal-submit').textContent='确认添加并打开';preview.scrollIntoView({block:'nearest'});return;
    }
    const item={...record,id:PersonalCodes.uid()},model=createLearningModel(PersonalCodes.pack(item,originalBook));model.validate(model.fresh());
    localStorage.setItem(PersonalCodes.key(originalBook),JSON.stringify([...records,item]));PersonalCodes.open(item.id);
  }catch(ex){err.textContent=ex.name==='QuotaExceededError'?'本机空间不足。请先备份书库再释放空间。':ex.message;}
});
function mergeSummary(title,r,files=0,current=state,incoming={}){
  const differences=[];
  for(const part of ['notes','materialRelations']){
    const local=new Map((current[part]||[]).map(n=>[n.id,n]));
    for(const n of incoming[part]||[]){
      const old=local.get(n.id);
      if(!old||old.text===n.text&&old.question===n.question)continue;
      const name=n.unitId?('条文 '+n.unitId+' · '+n.year):'范围笔记';
      const line=(old.private||n.private)?'已隐藏内容':String(n.question||old.question||n.text||'').replace(/\s/g,' ').slice(0,32);
      differences.push(name+'　'+line);
    }
  }
  const diff=differences.length?'\n同一记录有改动（最多列三项）\n'+differences.slice(0,3).join('\n'):'';

  return title+'　新增 '+r.added+'，冲突 '+r.conflicts+'，附件 '+files+'，更新 '+(r.updated||0)+'，暂存 '+(r.state.parked?.length||0)+diff;
}
async function backupShelf(){
  const snapshot=Date.now(),records=PersonalCodes.records(originalBook),books=[];
  if(unreadableBackup!==null)throw Error('本机有无法读取的记录，请先导出原始记录。');
  for(const code of DATA.codes){
    const key=code.storageKey,raw=localStorage.getItem(key);
    const scopeDraftsHere=scopeDrafts(key);
    const files=typeof indexedDB==='undefined'||usesServiceFiles()&&code.id===CODEX.id?[]:await localFiles.exportAll(key);
    if(!raw&&code.id!==CODEX.id&&!code.personal&&!Object.keys(scopeDraftsHere).length&&!files.length)continue;
    const personalRecord=records.find(r=>r.id===code.id);
    const data=code.id===CODEX.id?state:raw?JSON.parse(raw):null;
    books.push({id:code.id,personalRecord,state:data,scopeDrafts:scopeDraftsHere,attachmentFiles:files});
  }
  const text=JSON.stringify({format:'fadian-shelf/1',exportedAt:now(),books});
  if(new Blob([text]).size>200*1024*1024)throw Error('书库超过 200 MB，请分部导出并另存附件。');
  const summary=books.map(b=>DATA.codes.find(c=>c.id===b.id).short+'　笔记 '+((b.state?.notes?.length||0)+(b.state?.materialRelations||[]).filter(r=>r.destination==='note').length)+'，附件 '+b.attachmentFiles.length).join('\n');
  if(confirm('保存以下 '+books.length+' 部法典在此处的记录？备份含私密内容，请妥善保管。\n'+summary+(usesServiceFiles()?'\n本机服务的附件请用目录备份。':''))){
    const keys=books.map(b=>DATA.codes.find(c=>c.id===b.id).storageKey);
    await download('法典笔记-书库-'+now().slice(0,10)+'.json',text,'application/json;charset=utf-8',keys,snapshot);
  }
}
function checkAttachments(files){
  if(!Array.isArray(files))throw Error('附件列表无效。');
  for(const f of files){
    if(!f||!/^[a-f0-9]{32}$/.test(f.id)||typeof f.content!=='string'||f.content.length>24*1024*1024||atob(f.content).length>LOCAL_FILE_MAX)throw Error('附件无效或过大。');
  }
}
async function inspectLibrary(input){
  if(unreadableBackup!==null)throw Error('本机记录不可读，导入已暂停。');
  const books=input.format==='fadian-shelf/1'?input.books:[{id:input.bookId,personalRecord:input.personalRecord,state:input,scopeDrafts:input.scopeDrafts,attachmentFiles:input.attachmentFiles}];
  if(!Array.isArray(books)||!books.length||books.length>200||new Set(books.map(x=>x.id)).size!==books.length)throw Error('书目为空、重复或超限。');
  const before=new Map(),after=new Map(),plan=[],skip=[];
  const read=k=>{if(!before.has(k))before.set(k,localStorage.getItem(k));return before.get(k);};
  const shelfKey=PersonalCodes.key(originalBook);read(shelfKey);
  const records=PersonalCodes.records(originalBook);
  let changed=false;const initial=JSON.stringify(state);
  for(const item of books){
    const {id,personalRecord:r,attachmentFiles:files=[]}=item,code=DATA.codes.find(c=>c.id===id);
    let book;
    if(r){
      if(!PersonalCodes.valid(id)||r.id!==id)throw Error('自建法典编号不一致。');
      book=PersonalCodes.pack(r,originalBook);
      const local=records.find(x=>x.id===id);
      if(local&&['text','year','title'].some(k=>local[k]!==r[k]))throw Error('同一法典的原文不一致，无法安全匹配笔记。');
      if(!local){changed=true;records.push(book.personalRecord);}
    }else{
      if(!code||code.personal)throw Error('有无法识别的法典，请核对版本。');
      try{book=await crossBook(code);}catch{skip.push(code.short);continue;}
    }
    if(usesServiceFiles()&&id!==CODEX.id&&!r){skip.push(code.short);continue;}
    const model=id===CODEX.id?M:createLearningModel(book),key=book.edition.storageKey,raw=read(key);
    const current=id===CODEX.id?state:raw?model.migrate(JSON.parse(raw)):model.fresh();
    const incoming={...(item.state||model.fresh())};delete incoming.personalRecord;delete incoming.attachmentFiles;delete incoming.scopeDrafts;
    if(incoming.bookId!==id)throw Error('备份内容与书目不符。');
    const result=model.merge(current,incoming);
    if(!raw&&id!==CODEX.id)result.state=model.migrate(incoming);
    else result.state.drafts={...incoming.drafts,...current.drafts};
    model.validate(result.state);
    checkAttachments(files);
    if(files.length&&(usesServiceFiles()||typeof indexedDB==='undefined'))throw Error('请在支持附件的应用版或网页版恢复这份备份。');
    after.set(key,JSON.stringify(result.state));
    const dk=key+'-chapter-drafts',saved=JSON.parse(read(dk)||'{}'),drafts=item.scopeDrafts||{};
    if(typeof drafts!=='object'||Array.isArray(drafts))throw Error('章节草稿格式有误。');
    for(const [k,d] of Object.entries(drafts)){
      if(!/^(?:edit|group|\d{4}):[\w:.-]+$/.test(k)||!d||typeof d.text!=='string'||d.text.length>200000)throw Error('章节草稿格式有误。');
    }
    if(Object.keys(drafts).length)after.set(dk,JSON.stringify({...drafts,...saved}));
    plan.push({id,key,files,result,line:mergeSummary(book.codex.short,result,files.length,current,incoming)+(Object.keys(drafts).length?`，章节及部分草稿 ${Object.keys(drafts).length} 份`:'')});
  }
  if(!plan.length)throw Error('此入口不能加载相应的法典，请到对应法典页面导入。');
  if(changed)after.set(shelfKey,JSON.stringify(records));
  if(!confirm('导入预检\n'+plan.map(p=>p.line).join('\n')+(skip.length?'\n以下法典本次跳过，请在对应入口再导入：'+skip.join('、'):'')+'\n同位置草稿保留本机版本。合并可能应用备份中的删除记录，建议先备份。确认合并？'))return;
  for(const [k,v] of before)if(localStorage.getItem(k)!==v)throw Error('本机内容已更新，请重新导入。');
  if(initial!==JSON.stringify(state))throw Error('笔记已更新，请重新导入。');
  const done=[];
  try{for(const [k,v] of after){localStorage.setItem(k,v);done.push(k);}}
  catch(err){for(const k of done.reverse()){if(before.get(k)===null)localStorage.removeItem(k);else localStorage.setItem(k,before.get(k));}throw Error('写入失败，已还原本机笔记。请检查可用空间。');}
  const active=plan.find(p=>p.id===CODEX.id);
  if(active){state=active.result.state;persist();}
  if(changed)for(const r of records)if(!DATA.codes.some(c=>c.id===r.id))DATA.codes.push(PersonalCodes.describe(originalBook,r));
  try{for(const p of plan)if(p.files.length)await localFiles.importAll(p.files,p.key);if(active?.files.length)await loadLocalFiles();}
  catch{render();throw Error('笔记已合并，附件未全部恢复。请保留备份并重试。');}
  closeModal();render();toast('已合并 '+plan.length+' 部法典。'+(skip.length?'另有 '+skip.length+' 部需单独导入。':''));
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-action]');if(!b)return;
  try{switch(b.dataset.action){
    case 'add-personal':addPersonal();break;
    case 'shelf-prefs':if(modal.open)closeModal();ui.view='prefs';changeTopic('shelf');break;
    case 'shelf-export':b.disabled=true;try{await backupShelf();}finally{b.disabled=false;}break;
    case 'shelf-import':document.getElementById('import-file').click();break;
    case 'hide-code':{
      const id=b.dataset.id,c=DATA.codes.find(x=>x.id===id&&x.personal);if(!c)return;
      if(!confirm('移出《'+c.fullName+'》后需通过书库备份恢复。原笔记数据仍保留在此处。已另存备份并确认移出吗？'))return;
      localStorage.setItem(PersonalCodes.key(originalBook),JSON.stringify(PersonalCodes.records(originalBook).filter(r=>r.id!==id)));
      if(id===CODEX.id)PersonalCodes.open(null);else{DATA.codes.splice(DATA.codes.indexOf(c),1);render();}break;
    }
  }}catch(err){toast(err.message);}
});
