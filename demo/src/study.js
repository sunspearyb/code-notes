'use strict';
// Reading starts with the text. A single sticky row switches from navigation
// to selection, so both sets of controls can never occupy the same position.
function readingScope(value){
  if(value.startsWith('group:'))return {kind:'group',groupId:value.slice(6),year:state.year,unitIds:[]};
  const node=scopeNode(value);
  return node?{kind:'structure',nodeId:node.id,year:state.year,unitIds:[]}:{kind:'constitution',year:state.year,unitIds:[]};
}
function sameReadingScope(a,b){
  return a.kind===b.kind&&(a.kind==='group'?a.groupId===b.groupId:a.year===b.year&&a.nodeId===b.nodeId);
}
function readingBanner(group,units,scopeName){
  const titles=group?group.anchors.map(a=>a.unitId):units.map(u=>u.id);
  const ids=new Set(titles),read=state.read.filter(id=>ids.has(id)).length;
  const first=state.year===LATEST&&!state.preferences.welcomed&&ui.outlineScope==='all'&&CODEX.welcome;
  const name=ui.outlineScope==='all'?CODEX.name:scopeName;
  const edition=group?'自定部分':ui.outlineMode==='history'?FIRST+' — '+LATEST+' 年修正':state.year+' 年文本';
  const context=ui.outlineScope==='all'?'体系阅读':CODEX.short;
  return `<section class="study-cover">
    <div class="cover-copy"><div class="cover-caption">${esc(context)}<i></i>${esc(edition)}${versionButton(group||ui.outlineScope==='all'?null:units[0]?.id,true)}</div>
    <h2>${esc(name)}</h2>
    <div class="study-progress"><progress value="${read}" max="${ids.size||1}" aria-label="本范围内标为已读的条文"></progress>
    <span>已读 ${read} / ${ids.size} 条${!group&&units.some(u=>u.kind==='preamble')?'（含序言分段）':''}</span></div>
    ${first?`<div class="cover-start"><button data-action="welcome-start">${esc(CODEX.welcome.startLabel)} ${icon('right')}</button><button data-action="welcome-dismiss">收起引导</button></div>`:''}
    </div>${coverDrawing()}</section>`;
}
// Drawn as part of the interface, with a palette for each reading theme.
function coverDrawing(){
  const arch=(x,y,h)=>`<path d="M${x} ${y+h}v-${h-9}a9 9 0 0 1 18 0v${h-9}m-9 0v-${h}m-9 10h18"/>`;
  const row=(x,y,n)=>Array.from({length:n},(_,i)=>arch(x+i*26,y,32)).join('');
  const pine=(x,y,s)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0v-60m0 44-10-16m10 9 9-13"/><path d="M0-80Q-27-18-6-14Q23-6 0-80Z" fill="currentColor" fill-opacity=".15"/></g>`;
  return `<svg aria-hidden="true" class="cover-art" viewBox="0 0 420 172">
  <circle cx="280" cy="70" r="56" class="cover-sun" stroke="none"/>
  <path d="M2 153Q70 105 126 130T230 121T415 125V172H2Z" fill="currentColor" fill-opacity=".055" stroke="none"/>
  <path d="M118 59q6-2 11 3q3-8 12-8m-38 15q4-2 8 1q2-5 8-5m214-26q5-3 11 1q2-6 9-6"/>
  <path d="M45 159H416M75 165H350M106 157V96h268v61M92 96h298l-20-20H123Zm17 4h266m-269 43h268m-268 4h268"/>
  ${row(118,106,4)}${row(275,106,4)}
  <g fill="var(--cover-paper)"><path d="M213 158V56h54v102Z"/><path d="M208 57l32-37 32 37Zm3 5h58v4h-58ZM240 20V9"/></g>
  <circle cx="240" cy="81" r="10"/><path d="M240 74v7l5 2m-32 14h54m-54-4h54m-39 64v-37a12 12 0 0 1 24 0v37m-12-48v48m-12-37h24M204 158h72m-78 4h84"/>
  ${pine(96,157,1)}${pine(78,158,.67)}${pine(391,159,1.22)}${pine(407,158,.75)}
  </svg>`;
}
function outlineTools(group){
  if(ui.outlineSelect)return `<div class="outline-toolbar structure-selection" role="toolbar" aria-label="划分部分">
    <button class="icon-btn" data-action="outline-select" aria-label="结束划分">${icon('close')}</button>
    <span id="structure-count" aria-live="polite">已选 ${ui.structureSelection.length} 处</span>
    <button class="text-btn" data-action="select-scope" title="全选此范围">全选</button>
    <button class="text-btn" data-action="clear-structure">清除</button>
    <button class="btn small primary" data-action="structure-group" ${ui.structureSelection.length?'':'disabled'}>划为部分</button></div>`;
  return `<div class="outline-toolbar">
    <button class="btn small outline-toc-button" data-action="outline-toc">${icon('list')}目录</button>
    <select id="outline-scope" aria-label="阅读范围">${scopeOptions()}</select>
    <div class="wide-controls">${readingFields(!!group).replaceAll('outline-','desk-outline-')}</div>
    <button class="btn small" data-action="outline-options" aria-label="阅读模式" title="阅读模式">${icon('book')}<span>阅读模式</span></button>
    <button class="btn small" data-action="outline-select">划分部分</button>
    <button class="btn small desktop-help" data-action="outline-help" aria-label="怎样划分部分" title="怎样划分部分">${icon('help')}</button>
    </div>`;
}
function refreshStructureSelection(){
  const selected=new Set(ui.structureSelection.map(M.anchorKey));
  document.querySelectorAll('[data-structure-anchor]').forEach(input=>{
    input.checked=selected.has(M.anchorKey(JSON.parse(input.dataset.structureAnchor)));
  });
  document.getElementById('structure-count').textContent='已选 '+selected.size+' 处';
  document.querySelector('[data-action="structure-group"]').disabled=!selected.size;
}
function readingFields(group){return `${group?'<p>自定部分保留每段原文的年份。</p>':`
    <label for="outline-year">文本年份</label><select id="outline-year" ${ui.outlineMode==='history'?'disabled':''}>${yearOptions()}</select>
    <label for="outline-mode">阅读方式</label><select id="outline-mode">${[['text','正文'],...(M.years.length>1?[['history','历次修正']]:[]),...(DATA.english?[['english','中英对照']]:[]),...(CODEX.delegationTerms||DATA.relatedLaws?[['laws','立法实施']]:[])].map(([v,t])=>`<option value="${v}" ${ui.outlineMode===v?'selected':''}>${t}</option>`).join('')}</select>
  `}
    <select id="outline-notes" aria-label="笔记显示方式">${[['hidden','笔记隐藏'],['summary','笔记摘要'],['full','笔记全文']].map(([v,t])=>`<option value="${v}" ${state.preferences.noteMode===v?'selected':''}>${t}</option>`).join('')}</select>
`;}
function readingOptions(){
  showModal('阅读模式',`<div class="reading-options">${readingFields(ui.outlineScope.startsWith('group:'))}
    <div class="modal-actions"><button class="text-btn" data-action="outline-help">怎样划分部分</button><button class="btn primary" data-action="close">完成</button></div></div>`);
}
function scopeIntro(scope,top=false){
  if(ui.outlineSelect)return '';
  const node=scope.kind==='structure'?M.node(scope.nodeId,scope.year):null;
  const attr=node?`data-node="${esc(node.id)}"`:scope.kind==='group'?`data-group="${esc(scope.groupId)}"`:'';
  const level=node?'本'+(CODEX.levels?.[node.level]?.name||'部分'):scope.kind==='group'?'本部分':'全书';
  const notes=state.materialRelations.filter(r=>r.destination==='note'&&sameReadingScope(scope,r.scope));
  const mode=state.preferences.noteMode;
  return `<div class="scope-intro ${top?'leading':''}"><button class="text-btn" data-action="study-new" ${attr} aria-label="为${esc(scopeTitle(scope))}写笔记">${icon('edit')}${esc(level)}笔记</button>
    ${notes.length?`<button class="text-btn" data-action="study-list" ${attr}>${notes.length} 则笔记</button>`:''}</div>
    ${mode==='hidden'?'':notes.map(r=>mode==='summary'?`<button class="study-brief" data-action="study-view" data-id="${r.id}">${esc(r.question||r.text.slice(0,90))}</button>`:relationCard(r)).join('')}`;
}
function studyCard(r){
  const removed=r.scope.kind==='group'&&!state.groups.some(g=>g.id===r.scope.groupId);
  return `<article class="annotation-card note-own study-note" data-study-id="${r.id}">
  <div class="annotation-meta"><span>${esc(scopeTitle(r.scope))}</span><time>${date(r.updatedAt)}</time></div>
  ${r.question?`<h4>${esc(r.question)}</h4>`:''}${tagsHtml(r.methods)}<p class="annotation-body">${noteHtml(r.text)}</p>
  <footer><button class="text-btn" data-action="study-edit" data-id="${r.id}">修改</button>
  ${shareButton(r)}<button class="text-btn" data-action="study-private" data-id="${r.id}">${r.private?'已对AI助手隐藏 · 取消':'对AI助手隐藏'}</button>
  ${removed||ui.view==='outline'&&!modal.open?'':`<button class="text-btn" data-action="relation-original" data-id="${r.id}">回到原文</button>`}
  <button class="text-btn muted" data-action="study-delete" data-id="${r.id}">删除</button></footer></article>`;
}
function studyEditor(scope,n){
  ui.studyScope=scope;
  const group=scope.kind==='group',key=draftScopeKey(scope,n?.id);
  const saved=readScopeDraft(key);
  showModal(n?'修改笔记':'写笔记',`<form id="study-form" data-draft="${esc(key)}" data-id="${n?.id||''}">
    ${saved?'<div class="draft-status"><span>此处有未提交的草稿</span><button type="button" class="text-btn" data-action="resume-draft">恢复草稿</button><button type="button" class="text-btn" data-action="discard-draft">丢弃</button></div>':''}
    <p class="study-context">${esc(scopeTitle(scope))}</p>
    <label for="study-question">解释问题（选填）</label>
    <input id="study-question" name="question" maxlength="1000" value="${esc(n?.question)}" placeholder="${group?'这些条款解决了哪个共同问题？':'这一部分与前后章节有什么联系？'}">
    ${questionAid(scope.kind,'study-question')}
    <label for="study-body">我的理解</label><textarea id="study-body" name="text" maxlength="200000" rows="6" required placeholder="例如，哪些条款规定一般原则，哪些规定例外？">${esc(n?.text)}</textarea>
    ${methodField('study-methods',n?n.methods:['体系解释'])}
    <small class="draft-info" role="status"></small><p class="study-error" role="alert"></p><div class="modal-actions"><button type="button" class="btn" data-action="close">取消</button><button type="submit" class="btn primary">保存笔记</button></div>
  </form>`);
  if(saved)for(const field of modal.querySelectorAll('#study-form input,#study-form textarea,#study-form .question-aid button,#study-form button[type="submit"]'))field.disabled=true;
}
function shareButton(n){
  return window.FadianAndroid||window.FadianApple||navigator.share?`<button class="text-btn" data-action="share-note" data-kind="${n.scope?'scope':'unit'}" data-id="${esc(n.id)}">${icon('share')}分享</button>`:'';
}
function sharePreview(n){
  const exp=createStudyExport(M,state);
  showModal('分享这一则笔记',`<p class="note-source">仅分享下方文字。${n.private?'这则笔记已对AI助手隐藏，请确认分享内容。':''}</p>
    ${n.scope?'':'<label class="check"><input type="checkbox" id="share-article">附上本条原文</label>'}
    <pre class="share-preview"></pre><p class="study-error" role="alert"></p>
    <div class="modal-actions"><button class="btn" data-action="copy-share">复制文字</button><button class="btn primary" data-action="send-share">${icon('share')}选择应用</button></div>`);
  const toggle=modal.querySelector('#share-article'),preview=modal.querySelector('.share-preview');
  const refresh=()=>{preview.textContent=exp.share(n,toggle?.checked);};
  toggle?.addEventListener('change',refresh);refresh();
}
function privacyCopy(){
  return `<p>法条阅读和笔记无需账号。笔记、草稿与阅读位置保存在本机，附件由您选取。清除应用数据或卸载可能丢失笔记，请先导出 JSON。</p>
    <p>${OfflineShelf?'本文件内置法典和字体，阅读、跨法典关联与作业导出均可断网使用。外部出处需联网查看。请定期另存书库备份。':window.FadianAndroid||window.FadianApple?'本应用离线加载法典。点外部链接会交给系统浏览器，点分享后由您选择接收应用。':'在网页上切换法典或查阅跨法典内容，可能需要加载其他法典页面。电脑版本的目录同步、本机AI助手与模型服务按各自设置运行。'}</p>
    <p>作业信息由您选填，仅写入本次导出的文件。自建法典和笔记保留在当前存储区，移出书库仍会保留笔记。若需清理，请先备份，再在对应法典的“书库与备份”中清空记录，并单独删除附件。</p>
    <p>导出的文件和复制、分享的文字可能包含个人信息。清除应用中的记录不会删除已另存的副本。</p>`;
}
document.addEventListener('submit',event=>{
  const form=event.target;if(form.id!=='study-form')return;event.preventDefault();
  try{
    if(form.querySelector('.draft-status'))throw Error('请先恢复或丢弃此位置的旧草稿。');
    const f=Object.fromEntries(new FormData(form)),scope=ui.studyScope;
    if(!f.text.trim())throw Error('请写下自己的理解。');
    const r=form.dataset.id?M.editMaterialRelation(state,form.dataset.id,f):
      M.addMaterialRelation(state,{name:scopeTitle(scope).slice(0,500)},{...f,reason:f.text,text:'',scope,destination:'note',studyNote:true});
    persist();if(storageAvailable)forgetScopeDraft(form.dataset.draft);closeModal();render();
    toast(storageAvailable?'笔记已保存。':'本机保存失败，请立即导出 JSON。');
    if(ui.view==='outline')document.querySelector(`[data-study-id="${r.id}"]`)?.scrollIntoView({block:'nearest'});
  }catch(err){form.querySelector('.study-error').textContent=err.message;}
});
document.addEventListener('change',event=>{
  if(event.target.closest('.reading-options'))queueMicrotask(()=>{if(modal.open)readingOptions();});
});
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-action]');if(!el||el.disabled)return;
  const {action,id,group,node,kind}=el.dataset;
  const getScope=()=>readingScope(group?'group:'+group:node?'node:'+node:'all');
  const record=()=>state.materialRelations.find(r=>r.id===id);
  try{
    switch(action){
      case 'outline-options':readingOptions();break;
      case 'reader-actions':{
        const tools=[...document.querySelectorAll('.article-tools button')].filter(b=>['fw-new','compare-unit'].includes(b.dataset.action));
        showModal('研读工具',`<div class="study-actions">${tools.map(b=>b.outerHTML).join('')}
          <button class="btn" data-action="practice-pair" data-unit="${esc(state.current)}">易混条文对照</button><button class="btn" data-action="study-export">${icon('download')}导出本条与笔记</button>
          <button class="btn" data-action="edit-subtitle" data-unit="${esc(state.current)}">修改条旨</button></div>`);break;
      }
      case 'study-new':studyEditor(getScope());break;
      case 'study-edit':studyEditor(record().scope,record());break;
      case 'study-view':showModal('研读笔记',relationCard(record()));break;
      case 'study-list':showModal(scopeTitle(getScope()),state.materialRelations.filter(r=>r.destination==='note'&&sameReadingScope(getScope(),r.scope)).map(relationCard).join(''));break;
      case 'study-private':{
        const n=record();if(!n)break;
        if(n.private)delete n.private;else n.private=true;
        n.updatedAt=now();persist();closeModal();render();toast(n.private?'已对AI助手隐藏，导出阅读文档时默认跳过。':'已取消对AI助手隐藏。');break;
      }
      case 'study-delete':showModal('删除这则笔记？',`<p>原文与其他笔记会保留。</p><div class="modal-actions"><button class="btn" data-action="close">取消</button><button class="btn accent" data-action="study-confirm" data-id="${id}">删除笔记</button></div>`);break;
      case 'study-confirm':M.remove(state,'materialRelations',id);persist();closeModal();render();toast('已删除这则笔记。');break;
      case 'share-note':sharePreview(kind==='scope'?record():state.notes.find(n=>n.id===id));break;
      case 'copy-share':await copyText(modal.querySelector('.share-preview').textContent,'已复制。');closeModal();break;
      case 'send-share':{
        const text=modal.querySelector('.share-preview').textContent;
        if(window.FadianAndroid?.shareText){
          if(text.length>60000)throw Error('文字较长，请复制文字或导出文件后分享。');
          window.FadianAndroid.shareText(text);
        }else if(window.FadianApple)await window.FadianApple.shareText(text);else if(navigator.share)await navigator.share({text});
        else throw Error('此版本没有系统分享菜单，请复制后粘贴到微信。');
        closeModal();break;
      }
      case 'study-export':openStudyExport();break;
    }
  }catch(e){
    if(e.name==='AbortError')return;
    const error=modal.open&&modal.querySelector('.study-error');
    if(error)error.textContent=e.message;else toast(e.message);
  }
});
function studyExportButton(){
  return `<button class="btn primary" data-action="study-export">${icon('download')}法条与笔记 · Word / PDF</button>`;
}
function openStudyExport(){
  const exp=createStudyExport(M,state,DATA.frameworks),year=state.year;
  const initial=ui.view==='outline'?readingScope(ui.outlineScope):null;
  const custom=new Set(ui.view==='reader'&&ver().exists?[exp.key(state.current,year)]:initial?.kind==='structure'?exp.members(initial):[]);
  const groups=new Set(initial?.kind==='group'?[initial.groupId]:[]);
  const all=new Set(M.sequence(year).map(id=>exp.key(id,year)));
  const mode=groups.size?'groups':custom.size?'custom':state.notes.some(n=>!n.example)||state.materialRelations.some(n=>n.destination==='note')?'notes':'custom';
  showModal('导出法条与笔记',`<form id="export-study">
    <div class="export-head"><strong>${esc(CODEX.name)}</strong><span>${year} 年文本</span></div>
    <label for="export-mode">导出范围</label><select id="export-mode">
      <option value="custom">自选章节、条文</option>
      <option value="notes">全部笔记及所据原文（含历年）</option>
      <option value="all">本年全文与笔记</option>
      ${state.groups.length?'<option value="groups">自定部分及所涉法条</option>':''}</select>
    <div id="export-pick"></div>
    <label class="check" id="private-toggle" hidden><input type="checkbox" id="include-private">包含已对AI助手隐藏的笔记</label>
    <p class="note-source" id="export-hint"></p>
    <details class="assignment"><summary>作业信息（选填，仅用于本次导出）</summary>
      <label for="work-title">作业题目</label><input id="work-title" maxlength="80">
      <label for="work-course">课程</label><input id="work-course" maxlength="45">
      <div class="personal-fields"><div><label for="work-name">姓名</label><input id="work-name" maxlength="24"></div>
      <div><label for="work-no">学号</label><input id="work-no" maxlength="30"></div></div>
    </details>
    <div id="export-layout">
      <p class="note-source">Word 与 PDF 使用“设置 → 导出格式”。下方可直接调整。</p>
      <details class="assignment format-inline"><summary>调整排版<span data-format-summary>${esc(exportSummary())}</span></summary>${exportControls()}</details>
    </div>
    <div class="export-result"><output aria-live="polite" id="export-count"></output>
    <div class="export-controls"><select aria-label="导出格式" id="export-format"><option value="docx">Word (.docx)</option><option value="pdf">PDF (.pdf)</option><option value="md">Markdown (.md)</option></select>
    <button type="submit" class="btn primary">${icon('download')}导出</button></div>
    <p class="study-error" role="alert"></p></div>
  </form>`);
  const form=modal.querySelector('#export-study'),find=sel=>form.querySelector(sel);
  const pick=find('#export-pick'),select=find('#export-mode'),counter=find('#export-count'),submit=find('[type=submit]');
  let page=custom.size&&ui.view==='reader'?'articles':'nodes',query='',plan,busy=false,choices=[];
  select.value=mode;
  function update(){
    const type=select.value,keys=type==='notes'?exp.annotated():type==='all'?all:type==='groups'?
      new Set([...groups].flatMap(groupId=>exp.members({kind:'group',groupId}))):custom;
    plan=exp.plan(keys,{allNotes:type==='notes',includePrivate:find('#include-private').checked,groupIds:type==='groups'?groups:new Set()});
    find('#private-toggle').hidden=!plan.privateCount;
    find('#export-hint').textContent=({
      custom:'章节与单条可混选。选全一章或一节后，附上相应的章节笔记。',
      all:'附本年条文、章节及全书笔记。自定部分可单独导出。',
      notes:'按笔记所据年份配上原文。章节笔记会带出整章，示例、草稿和附件不导出。',
      groups:'包含所选部分的笔记和涉及的完整法条。重叠条文按年份去重。'
    })[type];
    counter.textContent=plan.rows.length+' 条（段） · '+plan.count+' 则笔记';
    submit.disabled=busy||(!plan.rows.length&&!plan.count);
    for(const box of pick.querySelectorAll('[data-pick]')){
      const item=choices[Number(box.dataset.pick)];
      if(type==='groups'){box.checked=groups.has(item.id);continue;}
      const count=item.keys.reduce((sum,k)=>sum+Number(custom.has(k)),0);
      box.indeterminate=count>0&&count<item.keys.length;box.checked=count===item.keys.length;
    }
  }
  function draw(){
    const type=select.value;
    if(type!=='custom'&&type!=='groups'){pick.innerHTML='';update();return;}
    if(type==='groups')choices=state.groups.map(g=>({id:g.id,title:g.name,info:g.anchors.length+' 处原文'}));
    else if(page==='nodes')choices=M.tree(year).flat.map(n=>({
      title:n.title,depth:n.depth,info:[n.level!=='law'&&M.lawOf(n.unitIds[0])?.short,n.unitIds.length+' 条'].filter(Boolean).join(' · '),keys:n.unitIds.map(id=>exp.key(id,year))
    }));
    else choices=M.sequence(year).map(id=>({
      title:exp.unitName(id,year),info:M.subtitle(state,id)||M.version(id,year).paragraphs[0]?.slice(0,24)||'',
      search:[M.get(id).number,...M.version(id,year).paragraphs].join(' '),keys:[exp.key(id,year)]
    }));
    pick.innerHTML=`<div class="pick-header">${type==='custom'?`<div class="segmented"><button type="button" data-list="nodes" class="${page==='nodes'?'active':''}">选章节</button><button type="button" data-list="articles" class="${page==='articles'?'active':''}">选条文</button></div>`:'<strong>我的部分</strong>'}
      <button type="button" class="text-btn" data-clear>清空选择</button></div>
      <input type="search" aria-label="筛选" placeholder="${page==='articles'&&type==='custom'?'条号、条旨或正文':'查找名称'}" value="${esc(query)}">
      <div class="pick-list" tabindex="0">${choices.map((item,i)=>`<label class="check" style="padding-left:${10+Math.min(3,item.depth||0)*13}px"><input type="checkbox" data-pick="${i}"><span>${esc(item.title)}</span><small>${esc(item.info)}</small></label>`).join('')}<p class="empty" hidden>未找到，请换个词试试。</p></div>`;
    filter();update();
  }
  function filter(){
    const q=query.trim().replace(/\s+/g,'').toLowerCase();let count=0;
    const items=pick.querySelectorAll('label');
    const ref=q&&page==='articles'&&select.value==='custom'?resolveReference(q,year):null;
    const label=ref&&M.laws.length>1&&/^(第)?[零一二三四五六七八九十百千两0-9]+(条(之[一二三四五六七八九十0-9]+)?)?$/.test(q)?M.version(ref,year)?.label:null;
    items.forEach((row,i)=>{
      const a=choices[i];
      row.hidden=label?!a.title.endsWith(label):ref?!a.keys.includes(exp.key(ref,year)):![a.title,a.info,a.search].join(' ').replace(/\s+/g,'').toLowerCase().includes(q);
      if(!row.hidden)count++;
    });
    pick.querySelector('.empty').hidden=!!count;
  }
  pick.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.type==='search')e.preventDefault();});
  pick.addEventListener('input',e=>{if(e.target.type==='search'){query=e.target.value;filter();}});
  pick.addEventListener('click',e=>{
    const button=e.target.closest('button');if(!button)return;
    if(button.dataset.list){page=button.dataset.list;query='';draw();}
    if(button.hasAttribute('data-clear')){(select.value==='groups'?groups:custom).clear();update();}
  });
  form.addEventListener('change',e=>{
    const t=e.target;
    if(t===find('#export-format')){find('#export-layout').hidden=t.value==='md';return;}
    if(t===select){query='';find('#include-private').checked=false;draw();return;}
    if(t.hasAttribute('data-pick')){
      const item=choices[Number(t.dataset.pick)],where=select.value==='groups'?groups:custom;
      for(const k of item.keys||[item.id]){if(t.checked)where.add(k);else where.delete(k);}
    }
    if(t.type==='checkbox')update();
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(busy||submit.disabled)return;
    busy=true;submit.disabled=true;
    const controls=[...form.querySelectorAll('select,input,button')];
    controls.forEach(c=>c.disabled=true);
    const error=find('.study-error');error.textContent='';
    try{
      const fmt=find('#export-format').value,blocks=exp.blocks(plan,{title:find('#work-title').value.trim(),course:find('#work-course').value.trim(),name:find('#work-name').value.trim(),number:find('#work-no').value.trim()});
      const name='法典笔记-'+CODEX.short+'-'+new Date().toISOString().slice(0,10)+'.'+fmt;
      const mime={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf',md:'text/markdown;charset=utf-8'}[fmt];
      counter.textContent='正在排版…';
      const format=deviceSettings.exportFormat;
      const content=fmt==='docx'?StudyFiles.word(blocks,format):fmt==='pdf'?await StudyFiles.pdf(blocks,null,p=>{counter.textContent='正在排版 '+p+'%';},format):StudyFiles.markdown(blocks);
      if(!modal.open||!form.isConnected)return;
      const result=await download(name,new Blob([content],{type:mime}),mime);
      if(!modal.open||!form.isConnected)return;
      if(result==='saved')closeModal();
      else if(result==='requested'){
        error.textContent='请核对文件。保存成功后可关闭此窗口，取消保存可直接重试。';
      }else error.textContent=(result==='cancelled'?'已取消保存。':'保存失败。')+'已保留本次勾选和作业信息，可直接重试。';
    }catch(e){error.textContent='无法生成文件。'+e.message;}
    finally{busy=false;controls.forEach(c=>c.disabled=false);update();}
  });
  draw();
}
