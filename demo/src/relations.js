'use strict';
// Association reading keeps whole-constitution and amendment records distinct from article notes.
Object.assign(ui,{relationTab:ui.relationTab||'concepts',relationFilter:'all'});
// Codes without amendments (one text, or laws revised as a whole) do not offer amendment scopes.
const HAS_AMENDMENTS=(DATA.history.amendments||[]).length>0;
const termsBeforeRelations=renderTerms,notesBeforeRelations=renderNotes,outlineBeforeRelations=renderOutline;
function scopeTitle(scope){
  if(scope.kind==='constitution')return `${CODEX.whole} · ${scope.year} 年文本`;
  if(scope.kind==='amendment')return `${scope.year} 年${CODEX.amendment}`;
  if(scope.kind==='structure'){
    const path=[];let n=M.node(scope.nodeId,scope.year);
    while(n){path.unshift(n.title);n=n.parent&&M.node(n.parent,scope.year);}
    return `${path.join(' / ')||'该年份没有这一部分'} · ${scope.year} 年文本`;
  }
  if(scope.kind==='group')return `我的部分：${state.groups.find(g=>g.id===scope.groupId)?.name||'（这个部分已删除）'}`;
  return scope.unitIds.map(id=>label(M.get(id),scope.year)).join('、');
}
const scopeKindName=kind=>({constitution:CODEX.whole,amendment:'修正案',structure:'章节',group:'我的部分',articles:'法条／段落'})[kind];
function scopeReadLabel(scope){return ({constitution:'阅读'+CODEX.whole,amendment:'阅读本次修正案',structure:'阅读这一部分',group:'阅读这个部分'})[scope.kind];}
function proposalScope(p){return p.scope||{kind:'articles',year:p.year||LATEST,unitIds:[p.unitId]};}
function relationTabs(active){return `<div class="relation-tabs segmented" aria-label="关联阅读方式">${[['concepts','词条与条文关联'],['import','新知导入'],['records','材料关联'],...Object.entries(M.categories()).filter(([key])=>key!=='crosscode').map(([key,c])=>[key,c.name])].map(([tab,title])=>`<button data-action="relation-tab" data-tab="${tab}" class="${active===tab?'active':''}">${title}</button>`).join('')}</div>`;}
function relationHeading(){return `${pageHead('关联阅读','把词句、条文和材料联系起来，写明每一项关联的理由。',`<button class="btn primary" data-action="relation-import">${icon('plus')}新知导入</button>`)}`;}
function relationDetails(r){const fields=M.categories()[r.category]?.fields||[];return fields.filter(([key])=>r.details?.[key]).map(([key,name])=>`<span><b>${esc(name)}</b>${esc(r.details[key])}</span>`).join('');}
function relationSearchText(r){return [r.title,r.text,r.sourceText,r.question,...Object.values(r.details||{}),scopeTitle(r.scope)].join(' ');}
function relationCard(r){if(r.studyNote)return studyCard(r);return `<article class="relation-card annotation-card ${r.ai?'color-1':'color-0'}" data-search-text="${esc(relationSearchText(r))}"><div class="row wrap">${r.category?`<span class="pill category-pill">${esc(M.categories()[r.category]?.name||r.category)}</span>`:''}<span class="pill">${esc(scopeKindName(r.scope.kind))}</span><span class="pill ${r.ai?'ai':''}">${r.ai?'AI助手关联 · '+(r.ai.verification==='reviewed'?'已核对':'待核'):'手动关联'}</span><time>${date(r.updatedAt)}</time></div><h3>${esc(r.question||r.title)}</h3><p class="small muted">${esc(scopeTitle(r.scope))}</p>${r.details&&Object.keys(r.details).length?`<p class="relation-details">${relationDetails(r)}</p>`:''}<p class="annotation-body">${esc(r.text)}</p><details class="source-note"><summary>材料来源与摘记</summary><strong>${esc(r.title)}</strong><blockquote class="guide-prose">${esc(r.sourceText||'尚未填写摘记')}</blockquote>${r.attachmentId?`<button class="text-btn" data-action="file-download" data-id="${r.attachmentId}">查看原文件</button>`:''}${r.url?`<a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener">打开来源 ↗</a>`:''}${r.ai?`<p class="small muted">${esc(r.ai.model)}</p>`:''}</details><footer class="row wrap">${r.scope.kind==='articles'?`${r.category?`<button class="text-btn" data-action="relation-edit" data-id="${r.id}">修改</button>`:''}${r.scope.unitIds.map(id=>`<button class="text-btn" data-action="read-year" data-unit="${id}" data-year="${r.scope.year}">${esc(label(M.get(id),r.scope.year))} ↗</button>`).join('')}`:`<button class="text-btn" data-action="relation-edit" data-id="${r.id}">修改</button>${r.scope.kind==='group'&&!state.groups.some(g=>g.id===r.scope.groupId)?'':`<button class="text-btn" data-action="relation-original" data-id="${r.id}">${scopeReadLabel(r.scope)} ↗</button>`}`}</footer></article>`;}
function relationRecords(){
  const legacy=state.materials.filter(m=>!state.materialRelations.some(r=>r.scope.kind==='articles'&&r.scope.year===m.year&&r.scope.unitIds.includes(m.unitId)&&r.title===m.title&&r.sourceText===(m.sourceText||''))).map(m=>{
    const ai=state.notes.find(n=>n.evidenceIds?.includes(m.id)&&n.ai)?.ai;
    return {...m,scope:{kind:'articles',year:m.year,unitIds:[m.unitId]},text:m.reason,question:m.question||'',sourceText:m.sourceText||'',updatedAt:m.createdAt,destination:'material',...(ai?{ai}:{})};
  });
  const records=[...state.materialRelations.filter(r=>!r.studyNote&&r.category!=='crosscode'),...legacy].filter(r=>ui.relationFilter==='all'||r.scope.kind===ui.relationFilter);
  return `<div class="row between wrap"><p class="muted">同一份材料可以建立多项关联；整体材料与条文材料分别保留。</p><label>关联范围 <select id="relation-filter">${[['all','全部关联'],['constitution',CODEX.whole],...(HAS_AMENDMENTS?[['amendment','修正案']]:[]),['structure','章节'],['group','我的部分'],['articles','法条／段落']].map(([v,t])=>`<option value="${v}" ${ui.relationFilter===v?'selected':''}>${t}</option>`).join('')}</select></label></div><div class="relation-records">${records.map(relationCard).join('')||'<div class="big-empty"><h3>在阅读中建立第一项材料关联。</h3><p>进入“新知导入”，选择关联范围，再自己整理，或请AI助手协助。</p></div>'}</div>`;
}
renderTerms=function(){if(ui.relationTab==='crosscode')ui.relationTab='concepts';const old=termsBeforeRelations();return relationHeading()+relationTabs(ui.relationTab)+(ui.relationTab==='records'?relationRecords():M.categories()[ui.relationTab]?renderCategoryPage(ui.relationTab):`<div class="concept-reading">${old}</div>`);};
// Records about the scope on screen: the whole code, a 章 or 节, or one of the reader's own 部分.
renderOutline=function(){
  const here=readingScope(ui.outlineScope);
  const records=state.materialRelations.filter(r=>r.destination!=='note'&&sameReadingScope(here,r.scope));
  return outlineBeforeRelations()+(records.length?`<section class="overall-notes"><h3>相关材料</h3>${records.map(relationCard).join('')}</section>`:'');
};
// extended adds a 章 or 节 and the reader's own 部分; the assistant's analysis keeps the three original kinds.
function scopePicker(prefix,scope={kind:'constitution',year:M.years.at(-1),unitIds:[]},extended=false){
  const kinds=[['constitution',CODEX.whole],...(HAS_AMENDMENTS?[['amendment','某次'+CODEX.amendment]]:[]),...(extended?[['structure','一章或一节'],...(state.groups.length?[['group','自己划分的部分']]:[])]:[]),['articles','某个或某几个法条／序言段落']];
  return `<fieldset class="association-scope" data-scope-picker><legend>这份材料与什么有关？</legend><label for="${prefix}-scope">关联范围</label><select id="${prefix}-scope" name="scopeKind" data-scope-kind>${kinds.map(([v,t])=>`<option value="${v}" ${scope.kind===v?'selected':''}>${esc(t)}</option>`).join('')}</select><div data-scope-section="amendment" ${scope.kind==='amendment'?'':'hidden'}><label for="${prefix}-amendment">关联哪次修正案</label><select id="${prefix}-amendment" name="amendmentYear">${M.years.slice(1).map(y=>`<option value="${y}" ${y===scope.year?'selected':''}>${y} 年${esc(CODEX.amendment)}</option>`).join('')}</select></div>${extended?`<div data-scope-section="structure" ${scope.kind==='structure'?'':'hidden'}><label for="${prefix}-node">哪一部分（${M.years.at(-1)} 年文本）</label><select id="${prefix}-node" name="nodeId">${M.tree(M.years.at(-1)).flat.map(n=>`<option value="${n.id}" ${scope.nodeId===n.id?'selected':''}>${'　'.repeat(n.depth)}${esc(n.title)}</option>`).join('')}</select></div><div data-scope-section="group" ${scope.kind==='group'?'':'hidden'}><label for="${prefix}-group">哪个部分</label><select id="${prefix}-group" name="groupId">${state.groups.map(g=>`<option value="${g.id}" ${scope.groupId===g.id?'selected':''}>${esc(g.name)}</option>`).join('')}</select></div>`:''}<div data-scope-section="articles" ${scope.kind==='articles'?'':'hidden'}><label for="${prefix}-year">条文年份</label><select id="${prefix}-year" name="articleYear" data-association-year>${M.years.map(y=>`<option value="${y}" ${y===scope.year?'selected':''}>${y} 年文本</option>`).join('')}</select><label for="${prefix}-filter">查找并勾选条文（可多选）</label><input id="${prefix}-filter" data-scope-filter type="search" placeholder="例如：33、人身自由、序言"><div class="association-unit-list">${scopeChecks(scope.year,scope.unitIds)}</div><p class="note-source">可勾选多条。每条会保留对应的材料依据与笔记。</p></div><p data-scope-section="constitution" class="note-source" ${scope.kind==='constitution'?'':'hidden'}>以 ${M.years.at(-1)} 年${esc(CODEX.whole)}为关联对象，整体理解保存在“材料关联”和“我的笔记”。</p></fieldset>`;
}
function scopeChecks(year,ids){return M.units.filter(u=>ver(u,year).exists).map(u=>`<label class="check scope-unit" data-unit-search="${esc(u.id+' '+u.number+' '+label(u,year))}"><input type="checkbox" name="unitIds" value="${u.id}" ${ids.includes(u.id)?'checked':''}>${esc(label(u,year))}</label>`).join('');}
function scopeFromForm(form){const f=new FormData(form),kind=f.get('scopeKind');return M.validateScope({kind,year:kind==='amendment'?Number(f.get('amendmentYear')):kind==='articles'?Number(f.get('articleYear')):M.years.at(-1),unitIds:kind==='articles'?f.getAll('unitIds'):[],...(kind==='structure'?{nodeId:f.get('nodeId')}:{}),...(kind==='group'?{groupId:f.get('groupId')}:{})});}
function showRelationForm(file=null){
  ui.relationSource=file;
  showModal('手动关联材料',`<form id="relation-form"><label for="relation-title">材料名称</label><input id="relation-title" name="title" required maxlength="500" value="${esc(file?.name||'')}">${scopePicker('relation',undefined,true)}<label for="relation-question">解释问题（选填）</label><input id="relation-question" name="question" maxlength="1000">${methodField('relation-methods',[])}<label for="relation-source">来源摘记</label><textarea id="relation-source" name="text" rows="5" maxlength="200000">${esc(file?.text.slice(0,20000)||'')}</textarea><label for="relation-url">来源链接（选填）</label><input id="relation-url" name="url" type="url" value="${esc(file?.url||'')}"><label for="relation-reason">我的理解／关联理由</label><textarea id="relation-reason" name="reason" required rows="4" maxlength="20000"></textarea><label for="relation-destination">保存方式</label><select id="relation-destination" name="destination"><option value="note">关联材料并形成笔记</option><option value="material">仅关联材料，暂不形成笔记</option></select><p class="note-source">条文笔记显示在相应法条下方；${esc(CODEX.whole)}与修正案笔记可在“材料关联”和“我的笔记”中修改。</p><div class="modal-actions"><button type="submit" class="btn primary">保存关联</button></div></form>`);
}
function showFileLink(id){const file=service.files.find(x=>x.id===id);if(!file)throw Error('附件不存在。');showRelationForm(file);};
function showAnalyzeFile(id){const file=service.files.find(x=>x.id===id);if(!file)throw Error('附件不存在。');showScopedAnalysis(file);};
function showScopedAnalysis(file,scope={kind:'constitution',year:LATEST,unitIds:[]}){
  ui.analysisSource=file;
  if(!service.status?.aiConnected||!service.status?.config.model){ui.pendingAnalysisSource={file,scope};showModal('先设置AI助手',`<p>材料已保留。请在独立的“AI助手”功能中填写模型服务地址、名称与密钥。保存后返回这份材料，选择关联范围。</p><div class="modal-actions"><button class="btn primary" data-action="open-ai">前往AI助手</button></div>`);return;}
  showModal('AI助手关联',`<form id="association-analyze-form"><p>${esc(file.name)}</p>${scopePicker('analysis',scope)}${thinkingFields('analysis',state.preferences.assistantTask||{})}<label for="scoped-analysis-text">发送给模型的材料文字</label><textarea id="scoped-analysis-text" name="text" required rows="8" maxlength="60000">${esc(file.text.slice(0,60000))}</textarea><p class="note-source">${file.text.length>60000?'当前列出前 60000 字，可选取其他章节分次分析。':''}模型依据所选范围提出最多 8 则候选。材料文字会发送给所设置的模型服务，按接口用量计费；核对后才收入笔记。</p><div class="modal-actions"><button class="btn primary" type="submit">分析所选关联</button></div></form>`);
}
function reviewProposal(id){const p=service.proposals.find(x=>x.id===id);if(!p)return;showModal('审阅AI助手建议',`<form id="relation-proposal-form" data-id="${id}"><span class="pill ai">AI助手关联 · 待核</span>${p.proposalKind==='link'?'<p class="note-source">核对后，将首个条文与其余条文分别建立关联。关联理由及来源另存为材料。</p>':''}${scopePicker('proposal',proposalScope(p))}<label for="scoped-proposal-question">解释问题</label><input id="scoped-proposal-question" name="question" maxlength="1000" value="${esc(p.question)}">${methodField('scoped-proposal-methods',p.methods)}<details class="source-note"><summary>AI助手原建议 · 保留原稿</summary><p class="guide-prose">${esc(p.text)}</p></details><label for="scoped-proposal-text">审阅后的理解 · 可自由修改</label><textarea id="scoped-proposal-text" name="reason" required rows="6" maxlength="20000">${esc(p.text)}</textarea><details open class="source-note"><summary>核对来源摘录</summary><blockquote>${esc(p.excerpt)}</blockquote><p>${esc(p.title)}</p></details><label class="check"><input type="checkbox" name="verified" required>我已核对摘录与解释依据</label><div class="modal-actions"><button class="btn primary" type="submit">${p.proposalKind==='link'?'建立关联':'收入关联笔记'}</button></div></form>`);};
function candidateCard(p){const scope=proposalScope(p);return `<article class="candidate-card"><span class="pill ai">${p.producer==='local-agent'?'本地AI助手 · '+(p.proposalKind==='link'?'关联建议':'笔记建议'):'AI助手关联'} · 待核</span><h3>${esc(p.question)}</h3><p class="candidate-scope">${esc(scopeTitle(scope))}</p><p>${esc(p.text)}</p><blockquote>${esc(p.excerpt)}</blockquote><span class="small muted">${esc(p.title)} · ${esc(p.model)}</span><div class="row"><button class="btn primary small" data-action="review-proposal" data-id="${p.id}">核对并编辑</button><button class="text-btn" data-action="ignore-proposal" data-id="${p.id}">暂不收入</button></div></article>`;}
function materialFileCard(file){
  const relations=state.materialRelations.filter(r=>r.attachmentId===file.id),materials=state.materials.filter(m=>m.attachmentId===file.id),notes=state.notes.filter(n=>n.evidenceIds?.some(id=>materials.some(m=>m.id===id))),candidates=service.proposals.filter(p=>p.attachmentId===file.id&&p.status==='pending');
  const units=[...new Set(materials.map(m=>m.unitId))],overall=relations.filter(r=>r.scope.kind!=='articles');
  return `<article class="library-file"><div class="file-type">${esc(file.name.split('.').at(-1).toUpperCase())}</div><div><h3>${esc(file.name)}</h3><p>${(file.size/1024).toFixed(1)} KB · ${esc(file.extraction)}</p><div class="row wrap file-primary-actions"><button class="btn small" data-action="file-link" data-id="${file.id}">手动关联</button>${service.connected||androidAI?`<button class="btn primary small" data-action="file-analyze" data-id="${file.id}" ${service.busy?'disabled':''}>AI助手关联</button>`:''}<button class="text-btn" data-action="file-download" data-id="${file.id}">查看原文件</button><button class="text-btn danger" data-action="file-delete" data-id="${file.id}">删除</button></div><div class="file-note-status"><span>${notes.length+overall.filter(r=>r.destination==='note').length} 则关联笔记</span>${candidates.length?`<button class="text-btn" data-action="material-tab" data-tab="candidates">${candidates.length} 则候选待核 ↗</button>`:''}${overall.map(r=>`<button class="text-btn" data-action="relation-record" data-id="${r.id}">${esc(scopeTitle(r.scope))} ↗</button>`).join('')}${units.map(id=>`<button class="text-btn" data-action="goto" data-unit="${id}">${esc(label(M.get(id),LATEST))} ↗</button>`).join('')}</div></div></article>`;
};
renderUpdates=function(){
  const candidates=service.proposals.filter(p=>p.status==='pending');
  return relationHeading()+relationTabs('import')+`<div class="page-heading import-heading"><div><h3>新知导入</h3><p>先确定关联对象，再选择手动关联或AI助手关联。</p></div><div class="row wrap"><button class="btn" data-action="new-relation">录入文字材料</button><button class="btn primary" data-action="upload-file">${icon('upload')}上传本地文件</button></div></div>${connectionNotice()}${service.busy?`<p class="service-progress" role="status">正在${esc(service.busy)}…</p>`:''}${service.error?`<p class="service-error" role="alert">${esc(service.error)}</p>`:''}<div class="import-scopes"><div><span>01</span><h3>${esc(CODEX.whole)}</h3><p>把整体相关的材料与理解留在一起。</p></div>${HAS_AMENDMENTS?'<div><span>02</span><h3>某次修正案</h3><p>围绕一次修正，关联背景与研究材料。</p></div>':''}<div><span>${HAS_AMENDMENTS?'03':'02'}</span><h3>一个或多个法条</h3><p>选择相关条文，也可包含序言段落。</p></div></div><div class="material-tabs segmented">${[['files',`材料库 ${service.files.length}`],['candidates',`待审建议 ${candidates.length}`],['manual',`原有摘记 ${state.updates.filter(u=>u.status==='pending').length}`]].map(([id,title])=>`<button data-action="material-tab" data-tab="${id}" class="${ui.materialTab===id?'active':''}">${title}</button>`).join('')}</div>${ui.materialTab==='files'?`<div class="library-intro"><p>${service.connected||androidAI?'支持 PDF、DOCX、TXT、MD、图片及旧版 DOC，每个文件不超过 16 MB；扫描件等可补充摘记。':'支持 PDF、DOCX、TXT、MD、CSV 和图片，每个文件不超过 16 MB，保存在这台设备上。DOCX、TXT、MD 会自动提取文字；PDF、DOC 和图片只保存原文件，需要引用时请复制段落到摘记。'}</p><button class="text-btn" data-action="open-ai">配置AI助手 ↗</button></div><div class="file-library">${[...service.files].sort((a,b)=>(b.id===ui.uploadedFile?1:0)-(a.id===ui.uploadedFile?1:0)).map(materialFileCard).join('')||'<div class="big-empty"><h3>导入一份值得关联的材料。</h3><p>上传后，两个关联入口会出现在文件下方。</p></div>'}</div>`:ui.materialTab==='candidates'?`<p class="hint-panel">核对关联范围、出处与候选理解。条文关联收入法条下方，整体关联保存在“材料关联”和“我的笔记”。</p><div class="candidate-grid">${candidates.map(candidateCard).join('')||'<p class="empty">暂无待核候选，可从材料库开始AI助手关联。</p>'}</div>`:`<div class="manual-updates">${originalUpdates()}</div>`}<input id="material-upload" type="file" accept=".pdf,.docx,.doc,.txt,.md,.csv,.png,.jpg,.jpeg" hidden>`;
};
function finishRelation(r){
  state.preferences.noteMode='full';persist();closeModal();
  if(r.scope.kind==='articles'&&r.scope.unitIds.length===1)readUnit(r.scope.unitIds[0],r.scope.year,r.destination==='note'?'mine':'materials');
  else{ui.view='terms';ui.relationTab='records';ui.relationFilter='all';render();}
  toast('关联已保存，可继续补充理解。');
}
const markdownBeforeRelations=appendWorkspaceMarkdown;
appendWorkspaceMarkdown=function(lines){markdownBeforeRelations(lines);lines.push('','# 材料关联','');for(const r of state.materialRelations)lines.push('## '+scopeTitle(r.scope),r.question,r.text,'来源：'+r.title,r.sourceText,r.ai?'AI助手关联 · '+r.ai.model+' · '+r.ai.verification:'手动关联','');};
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-action]');if(!el)return;const action=el.dataset.action;
  try{
    if(action==='nav'&&el.dataset.view==='terms'){ui.relationTab='concepts';render();}
    if(action==='relation-tab'){ui.relationTab=el.dataset.tab;ui.view=ui.relationTab==='import'?'updates':'terms';render();}
    if(action==='relation-import'||action==='relation-candidates'){ui.view='updates';ui.materialTab=action==='relation-candidates'?'candidates':'files';render();if(service.connected){await refreshService();if(ui.view==='updates')render();}}
    if(action==='new-relation')showRelationForm();
    if(action==='relation-record'){ui.view='terms';ui.relationTab='records';ui.relationFilter='all';render();}
    if(action==='relation-edit'&&state.materialRelations.find(r=>r.id===el.dataset.id)?.category){showCategoryForm(state.materialRelations.find(r=>r.id===el.dataset.id).category,{record:state.materialRelations.find(r=>r.id===el.dataset.id)});return;}
    if(action==='relation-edit'){const r=state.materialRelations.find(r=>r.id===el.dataset.id);showModal('修改关联笔记',`<form id="relation-edit-form" data-id="${r.id}"><p>${esc(scopeTitle(r.scope))}</p><label for="relation-edit-question">解释问题</label><input id="relation-edit-question" name="question" maxlength="1000" value="${esc(r.question)}">${methodField('relation-edit-methods',r.methods)}<label for="relation-edit-text">我的理解／关联理由</label><textarea id="relation-edit-text" name="text" rows="7" required maxlength="20000">${esc(r.text)}</textarea>${r.ai?`<label class="check"><input type="checkbox" name="verified" ${r.ai.verification==='reviewed'?'checked':''}>我已核对依据</label>`:''}<div class="modal-actions"><button type="submit" class="btn primary">保存修改</button></div></form>`);}
    if(action==='relation-original'){if(modal.open)closeModal();const r=state.materialRelations.find(r=>r.id===el.dataset.id);if(['constitution','structure','group'].includes(r.scope.kind)){if(r.scope.kind!=='group')state.year=r.scope.year;ui.view='outline';ui.outlineScope=r.scope.kind==='structure'?'node:'+r.scope.nodeId:r.scope.kind==='group'?'group:'+r.scope.groupId:'all';ui.outlineMode='text';persist();render();window.scrollTo({top:0});}else showModal(`${r.scope.year} 年${CODEX.amendment}`,DATA.history.amendments.filter(a=>a.year===r.scope.year).map(a=>`<section><h3>${esc(a.label)}</h3>${paraList([a.text],'law-text')}</section>`).join(''));}
  }catch(error){toast(error.message);}
});
document.addEventListener('change',event=>{
  if(event.target.id==='relation-filter'){ui.relationFilter=event.target.value;render();}
  const picker=event.target.closest('[data-scope-picker]');if(!picker)return;
  if(event.target.matches('[data-scope-kind]'))for(const section of picker.querySelectorAll('[data-scope-section]'))section.hidden=section.dataset.scopeSection!==event.target.value;
  if(event.target.matches('[data-association-year]')){const ids=[...picker.querySelectorAll('[name=unitIds]:checked')].map(x=>x.value);picker.querySelector('.association-unit-list').innerHTML=scopeChecks(Number(event.target.value),ids);picker.querySelector('[data-scope-filter]').value='';}
});
document.addEventListener('input',event=>{if(event.target.matches('[data-scope-filter]')){const q=event.target.value.trim().toLowerCase();for(const label of event.target.closest('[data-scope-picker]').querySelectorAll('.scope-unit'))label.hidden=!label.dataset.unitSearch.toLowerCase().includes(q);}});
document.addEventListener('submit',async event=>{
  const form=event.target;if(!['relation-form','association-analyze-form','relation-proposal-form','relation-edit-form'].includes(form.id))return;event.preventDefault();const f=Object.fromEntries(new FormData(form));
  try{
    if(form.id==='relation-form'){const file={...(ui.relationSource||{}),name:f.title,url:f.url};const r=M.addMaterialRelation(state,file,{...f,scope:scopeFromForm(form)});finishRelation(r);}
    if(form.id==='association-analyze-form'){
      const scope=scopeFromForm(form),file=ui.analysisSource,learning=readThinking(form);
      closeModal();
      await withServiceTask('分析材料关联',async()=>{
        const result=await api('analyze',{attachmentId:file.id,text:f.text,title:file.name,url:file.url,scope,learning});
        ui.view='updates';ui.materialTab='candidates';
        if(result.added??result.proposals.length)toast('已生成候选关联，请核对。');
        else if(result.proposals.length)toast('已有相同建议，本次沿用原记录。');
        else toast('没有找到明确关联，可调整材料或范围。');
      });
    }
    if(form.id==='relation-proposal-form'){
      const submit=form.querySelector('button[type="submit"]');
      if(submit.disabled)return;
      const p=service.proposals.find(p=>p.id===form.dataset.id);if(!p)throw Error('候选记录不存在。');
      submit.disabled=true;
      try{
        let r=state.materialRelations.find(r=>r.ai?.proposalId===p.id);
        if(!r&&!state.notes.some(n=>n.ai?.proposalId===p.id))r=M.acceptProposal(state,p,{...f,scope:scopeFromForm(form),verified:f.verified==='on'});
        persist();
        // The candidate can disappear from the queue only after its note or link is on disk.
        if(!(androidAI?mobileAssistant.saved(p.id):await saveToService()))throw Error('本机笔记保存未完成，建议仍在待审列表。'+(service.error?' '+service.error:''));
        await api('resolve',{id:p.id,status:'accepted',reviewed:true});await refreshService();if(r)finishRelation(r);else{closeModal();render();toast('这则候选已收入。');}
      }finally{submit.disabled=false;}
    }
    if(form.id==='relation-edit-form'){M.editMaterialRelation(state,form.dataset.id,f);persist();closeModal();render();toast('关联笔记已保存。');}
  }catch(error){toast(error.message);}
});
