'use strict';
const SUPPORT_EMAIL='codesnote@163.com';
const APP_VERSION=nativeAI?'1.2.1':'1.1.1';
function feedbackPanel(){
  const subject=encodeURIComponent('法典笔记 · 问题反馈');
  return `<p>遇到使用问题、发现法条文字有误或想提建议，都可以来信。</p>
    <div class="service-mail"><span>官方服务邮箱</span><strong>${SUPPORT_EMAIL}</strong></div>
    <div class="row wrap"><a class="btn primary" href="mailto:${SUPPORT_EMAIL}?subject=${subject}">打开邮箱写信</a>
    <button type="button" class="btn" data-action="copy-support">${icon('copy')}复制邮箱地址</button></div>
    <p class="note-source">如未设置默认邮件应用，请复制地址，在常用邮箱中写信。邮件由你确认发送。</p>
    <p>请说明设备、软件版本和出现问题的步骤。附截图前，请遮住姓名、学号和私人笔记。</p>
    <p class="note-source">当前版本　${esc(editionName())} · ${APP_VERSION}</p>`;
}
function exportSummary(){
  const o=deviceSettings.exportFormat;
  const label=k=>StudyFiles.options[k][1].find(([v])=>v===o[k])[1];
  return [o.cn,o.en,label('size').split('（')[0],label('line')+'行距',o.indent?'首行缩进 '+o.indent+' 字符':'首行不缩进',o.bold?'标题加粗':'标题常规'].join(' · ');
}
function exportPreview(){
  const o=deviceSettings.exportFormat;
  return `<div class="format-preview" style="font-family:${esc(StudyFiles.fontStack(o))};font-size:${o.size}pt;line-height:${1.2*o.line}">
    <div style="text-align:center;font-weight:${o.bold?700:400};font-size:${o.titleSize}pt;margin-bottom:6pt">法条研读笔记</div>
    <div style="text-align:${o.align==='both'?'justify':'left'};text-indent:${o.indent}em">阅读同一条文的不同版本，可以从用词的变化入手，记录自己的理解和疑问。</div>
    <div style="margin-top:${o.after}pt;text-indent:${o.indent}em">Article 1　第一条</div></div>`;
}
function exportControls(){
  const fields=keys=>`<div class="format-grid">${keys.map(key=>{
    const [label,choices]=StudyFiles.options[key];
    return `<label><span>${label}</span><select data-format-field="${key}">${choices.map(([v,t])=>`<option value="${esc(String(v))}" ${deviceSettings.exportFormat[key]===v?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
  }).join('')}</div>`;
  return `<div class="format-editor">
    ${fields(['cn','en','size','line','indent','bold'])}
    <details class="format-more"><summary>更多排版</summary>${fields(['titleSize','align','after','margin','pages'])}</details>
    <div class="format-caption"><span>排版示例 · A4</span><button class="text-btn" type="button" data-action="reset-format">恢复默认格式</button></div>
    <div data-format-preview>${exportPreview()}</div>
    <p class="note-source">设置自动保存在本机，PDF 跟随 Word。缺少所选字体时，PDF 和示例会使用替代字体。</p></div>`;
}
// Keep an open export form intact, including its chosen articles and student information.
function updateExportFormat(key,value){
  if(key){
    const choice=StudyFiles.options[key]?.[1]?.find(([v])=>String(v)===value);
    if(!choice)return;
    deviceSettings.exportFormat[key]=choice[0];
  }else deviceSettings.exportFormat=StudyFiles.normalize();
  saveDeviceSettings();
  for(const select of document.querySelectorAll('[data-format-field]'))select.value=String(deviceSettings.exportFormat[select.dataset.formatField]);
  for(const target of document.querySelectorAll('[data-format-preview]'))target.innerHTML=exportPreview();
  for(const target of document.querySelectorAll('[data-format-summary]'))target.textContent=exportSummary();
}
document.addEventListener('change',e=>{
  const key=e.target.dataset?.formatField;if(key)updateExportFormat(key,e.target.value);
});
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-action]')?.dataset.action;
  if(action==='reset-format'){updateExportFormat();toast('已恢复默认导出格式。');}
  if(action==='copy-support')copyText(SUPPORT_EMAIL,'已复制邮箱地址。').catch(()=>toast('请长按或选中邮箱地址复制。'));
});
function settingsDesk(){
  const card=(title,body)=>`<section class="settings-card prefs-card"><h3>${title}</h3>${body}</section>`;
  const firstLine=u=>u?.versions?.[LATEST]?.paragraphs?.find(p=>p.trim());
  const sample=firstLine(M.get(CODEX.welcome?.start))||firstLine(current())||firstLine(M.units.find(firstLine))||'法条正文示例';

  return twoPane('prefs',[
    ['display','外观与字号',()=>card('外观',choiceGroup('外观',APPEARANCES,deviceSettings.appearance,'set-appearance')+`<p class="note-source">跟随系统会在温暖华政和暗夜华政之间切换。清透样式用于侧栏、导航和工具栏，法条正文保持实底。</p>`)+card('法条字号',`${choiceGroup('法条字号',LAW_SCALES.map(([v,t])=>[v,t]),deviceSettings.lawScale,'set-law-scale')}<p class="prefs-sample law-text" style="--law-scale:${deviceSettings.lawScale}" aria-live="polite">${esc(Array.from(sample).slice(0,60).join(''))}${Array.from(sample).length>60?'…':''}</p><p class="note-source">示例与普通精读正文同字号。调整后，法条和笔记正文一起缩放。</p>`)],
    ['reading','阅读与引用',()=>card('阅读',`${switchRow('beginner','简洁阅读','将分析、对读等进阶工具放在精读页的“研读工具”中')}${switchRow('showChanges','显示增删标记','在修正对照和历次修正中标出新增与删除的文字。关闭后，历次修正保留年份入口，正文仅显示最新文本。')}${switchRow('continuous','页尾继续滚动，翻到下一条','关闭后只能用 ← → 键或页尾按钮翻条')}${focusAvailable?switchRow('focusLarger','专注模式中放大正文','上课投屏时更清楚'):''}<div class="settings-row"><span><strong>笔记默认显示</strong><small>法条下方的随文笔记</small></span>${noteDisplayControl()}</div>${focusAvailable?`<div class="settings-row"><span><strong>专注模式</strong><small>隐藏两侧导航，鼠标移到屏幕边缘时打开</small></span><button class="btn small" data-action="focus">${focus.on?'退出专注模式':'进入专注模式'}</button></div>`:''}`)+card('引用',`<p>点“引用”时默认使用的格式，也可以在引用窗口中随时切换。</p>${choiceGroup('引用格式',CITE_FORMATS,citeFormat(),'set-cite-format')}`)],
    ['format','导出格式',()=>card('Word 与 PDF',`<p>法条与笔记共用以下排版。导出时可直接调整，Markdown 保留纯文本格式。</p>`+exportControls())],
    ['learning','记忆与复习',()=>tarotPreferences()+card('每日条数',choiceGroup('每日条数',[[3,'3 条'],[5,'5 条'],[10,'10 条'],[20,'20 条']],deviceSettings.dailyLimit,'set-limit')+`<p>先复习到期条文，再按编排顺序学习新条文。不同法典和年份分别计数。</p><button class="btn primary" data-action="daily">今日练习 · 还剩 ${dailyPool().length} 条</button>`)],
    ['editions','版本与出处',()=>editionList()],
    ['shelf','书库与备份',()=>shelfPanel()+card('数据与备份',`<p>笔记保存在这台设备上。导出、导入和网盘同步在“导出同步”中。</p><div class="row wrap"><button class="btn" data-action="nav" data-view="settings">${icon('download')}导出同步</button><button class="btn" data-action="export-json">导出数据（JSON）</button><button class="text-btn danger" data-action="reset">清空本法典的记录…</button></div>`)],
    ['privacy','隐私与数据',()=>card('隐私与本机数据',privacyCopy())],
    ['feedback','问题反馈',()=>card('联系法典笔记',feedbackPanel())],
    ['about','关于与快捷键',()=>card('关于',`<dl class="about-list"><div><dt>法典</dt><dd>${esc(CODEX.name)}${(DATA.codes||[]).length>1?` <button class="text-btn" data-action="code-menu">切换法典</button>`:''}</dd></div><div><dt>版本</dt><dd>${esc(DATA.edition.title)} ${APP_VERSION} · ${esc(editionName())}</dd></div><div><dt>文本</dt><dd>${esc(M.years.join('、'))} 年</dd></div></dl><p class="note-source">构建 ${APP_VERSION} · 正文字体为思源宋体（SIL 开放字体许可）。</p>`)+card('帮助',`<div class="row wrap"><button class="btn" data-action="nav" data-view="guide">${icon('help')}使用说明</button><button class="btn" data-action="desk-topic" data-key="feedback">问题反馈</button></div><h4 class="prefs-sub">快捷键</h4><dl class="shortcut-list">${SHORTCUTS.map(([k,t])=>`<div><dt><kbd>${esc(k)}</kbd></dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`)]
  ]);
}
function twoPane(view,items){
  const [id,title,draw]=items.find(([k])=>k===ui[view+'Topic'])||items[0],name=view==='prefs'?'设置':'帮助';
  return `<div class="two-pane"><nav aria-label="${name}分类"><h2>${name}</h2>
    <select data-topic="${view}" aria-label="${name}分类">${items.map(([k,t])=>`<option value="${k}" ${k===id?'selected':''}>${t}</option>`).join('')}</select>
    ${items.map(([k,t])=>`<button data-action="desk-topic" data-key="${k}" ${k===id?'aria-current="page"':''}><span>${t}</span>${icon('right')}</button>`).join('')}</nav>
    <section class="topic-body" aria-label="${title}"><h2>${title}</h2>${draw()}</section></div>`;
}
function helpDesk(){
  const articles=M.guideEntries(state),index=[
    ['start','快速入门','从目录选一章，点条号进入精读。可以直接记下理解，也可以先选中原文中的几个字。回到体系阅读时，笔记就列在相应条文下方。',/^(intro|tip-place|tip-focus|tip-choose)$/],
    ['method','法解释方法','先问一个具体问题，再选择适合的方法。展开下列示例，可以直接回到条文练习。',/^(step\d+|tip-methods|tip-faquan)$/],
    ['read','阅读与对照','电脑在顶部选择年份、阅读方式及笔记隐藏、笔记摘要或笔记全文。手机点“阅读模式”。增删标记默认显示，可在“设置 → 阅读与引用”中关闭。有多个版本的法典可比较修正前后的文字。点“版本与出处”核对文本年代。离线版可直接切换内置法典，打开外部出处时需要联网。',/^tip-(cite|version|english|marks|compare|related|crosscode|review)$/],
    ['notes','笔记与作业','点章、节标题旁的笔记按钮，或先用“划分部分”组合数条再写。草稿保存在本机，重新打开同一入口可恢复。提交作业请用“导出同步”中的 Word 或 PDF，勾选范围，可填姓名、学号和课程。导出前检查笔记与原文。',/^tip-(material|reflection)$/],
    ['review','复习与辨析','“记忆卡片”中点“今日练习”，按回忆情况评分。先看主体、条件和法律效果，再点“易混对照”并排比较另一条。今日任务按法典和年份分别计算。',/^tip-memory$/],
    ['create','自己添加法典','无需 AI助手。打开“切换法典 → 添加法典”，填好名称和年份，粘贴正文或选择 TXT、MD、DOCX 文件。扫描件请先识别文字并校对。',/^own-(intro|codex)$/],
    ['data','备份与恢复','设置 → 书库与备份。换设备前导出 JSON，在新设备上先看预检结果再合并。作业文档不能恢复书库。',/^tip-sync$/],
    ['ai','AI助手','读法条、建法典和写笔记都可以独立完成。请只提供必要的公开材料，逐条核对 AI助手生成的条号、解释和出处。',/^(tip-ai|own-agent)$/],
    ['other','我的补充','在这里新增使用提示。对原有条目的修改仍在对应分类中。',/^bottom$/]
  ];
  function entry(e){
    const lines=s=>esc(s||'').replace(/\n/g,'<br>');
    return `<details class="help-entry"><summary>${esc(e.title)}</summary><div><p>${lines(e.body)}</p>
     ${e.example?`<blockquote>${lines(e.example)}</blockquote>`:''}<div class="book-actions">
     ${e.unitId?`<button class="btn small" data-action="guide-practice" data-step="${esc(e.key)}">${esc(e.action||'读原文')}</button>`:''}
     <button class="text-btn" data-action="guide-edit" data-id="${esc(e.key)}">编辑说明</button></div></div></details>`;
  }
  return twoPane('guide',index.map(([k,t,intro,re])=>[k,t,()=>`<div class="topic-lead" ${k==='create'?'id="guide-own"':''}><p>${intro}</p>
    ${({create:'<button class="btn" data-action="add-personal">添加法典</button>',notes:studyExportButton(),review:'<button class="btn" data-action="daily">今日练习</button>',data:'<button class="btn" data-action="shelf-prefs">书库与备份</button>',other:'<button class="btn" data-action="guide-add">新增提示</button>',start:'<button class="btn" data-action="nav" data-view="outline">打开体系阅读</button>'})[k]||''}</div>
    ${k==='create'?`<section class="settings-card"><h3>正文怎样排</h3>
      <p>每次添加一个版本。删去重复目录，让编、章、节和每一条各起一行。同一条的各款可以另起一行。</p>
      <blockquote>第一章　总则<br>第一条　这里填写第一款。<br>这里填写第二款。<br>第二条　这里填写下一条。</blockquote>
      <p>预览时对照原文核对首尾条号和章节。遇到跳号，先查明原因再保存。新版请另建一部，旧笔记仍跟随旧版。换设备前在“设置 → 书库与备份”备份整个书库。</p></section>`:''}
    ${k==='ai'?`<section class="settings-card"><h3>添加法典需要什么能力</h3>
      <p><strong>整理文本</strong>　能读取粘贴的文字或所选文件即可。请它只整理换行、标出疑似漏条，自己核对后导入。无需电脑操作能力。</p>
      <p><strong>代为操作</strong>　让 AI助手代为点击、填写和预览，才需要电脑操作能力（Computer Use）及你的授权。请自己确认保存。</p>
      <p><strong>制作多版本数据包</strong>　用电脑源码工具处理多个年份、修正案和逐条对照时，需要读写指定目录、运行 Python 3 及校验脚本的能力。应先在副本中核对结果。</p></section>`:''}
    ${articles.filter(a=>re.test(a.key)||k==='other'&&!index.some(row=>row[3].test(a.key))).map(entry).join('')}`]));
}
function changeTopic(key){ui[ui.view+'Topic']=key;render();window.scrollTo(0,0);}
function versionButton(id,small=false){
  return `<button class="text-btn version-link" data-action="versions" data-unit="${esc(id||'')}">${state.year<LATEST?'历史文本 · ':''}${small?'版本与出处':state.year+' 年 · 出处'}</button>`;
}
function editionList(unitId){
  if(CODEX.personal)return `<section class="settings-card"><h3>${esc(CODEX.name)} · ${LATEST}</h3><p>自建文本，效力日期请自行核实。</p><p>${esc(CODEX.source||'未填写出处')}</p></section>`;
  const selected=unitId&&M.lawOf(unitId)?.nodeId;
  const laws=(CODEX.structure||[]).filter(n=>n.law&&(!selected||n.id===selected));
  if(!laws.length)laws.push({id:CODEX.id,name:CODEX.name});
  return `<p class="note-source">版本资料整理于 2026-12-12。历史版本的具体生效、失效及条文变动请结合公布原件复核。书库按修正年份收录，同年多次修正合并展示（刑法 2001 年列最后一次修正）。历史文本由后续版本接续，修正不等于整部法律失效。适用时请核对施行日期、过渡规定及最新公布文本。</p>`+laws.map(law=>{
    const dates=originalBook.editions?.[law.id]||[],chosen=dates.find(r=>r[0]<=state.year);
    return `<section class="settings-card date-list"><h3>${esc(law.name)}</h3>${!chosen?'<p>所选年份尚未收录这部法律。</p>':''}${dates.map(([y,pub,effect,url],i)=>{
      const end=dates[i-1]?.[2];
      return `<div><strong>${y} 年 · ${i?'历史文本':'本库最新'}${y===chosen?.[0]?' · 所选年份':''}</strong><small>${pub?'公布 '+pub:'公布日待核'}　${effect?'施行 '+effect:'施行日待核'}${end?'　后版施行 '+end:''}</small>
      <a href="${esc(url||'https://flk.npc.gov.cn/')}" target="_blank" rel="noopener noreferrer">${url?'核对原文或修正依据':'国家法律法规数据库核对'} ↗</a></div>`;
    }).join('')}</section>`;
  }).join('');
}
function questionAid(kind,input){
  const prompts=kind==='unit'?['本条适用于谁？须满足哪些条件？','产生何种法律效果？例外在哪里？','换一个关键词，适用范围如何变化？']:
    kind==='group'?['哪些条文保障权利，哪些条文配置权力？','一般规定与特别规定如何衔接？','相同事实适用不同条款，结果有何不同？']:
    ['本章或本节解决什么问题？','哪些条文保障权利，哪些条文配置权力？','实体规则和程序保障如何配合？'];
  return `<details class="question-aid"><summary>从一个问题开始</summary>${prompts.map(t=>`<button type="button" data-action="ask-hint" data-field="${input}">${t}</button>`).join('')}</details>`;
}
const draftScopeKey=(scope,id)=>id?'edit:'+id:scope.kind==='group'?'group:'+scope.groupId:scope.year+':'+(scope.nodeId||scope.kind);
function readScopeDraft(id){try{return scopeDrafts()[id];}catch{return null;}}
function saveScopeDraft(form,drop=false){
  const id=form.dataset.draft,info=form.querySelector('.draft-info');
  try{
    const all=scopeDrafts();
    if(drop)delete all[id];else all[id]={...Object.fromEntries(new FormData(form)),time:Date.now()};
    localStorage.setItem(KEY+'-chapter-drafts',JSON.stringify(all));
    info.textContent=drop?'草稿已丢弃':'草稿已保存到本机';
  }catch{info.textContent='草稿保存失败，请先复制文字。';}
}
function forgetScopeDraft(id){
  try{const all=scopeDrafts();delete all[id];localStorage.setItem(KEY+'-chapter-drafts',JSON.stringify(all));}catch{toast('草稿未能清除');}
}
function reviewQuestions(id){
  const q=[...new Set(state.notes.filter(n=>n.unitId===id&&n.year===state.year&&!n.example&&n.question).map(n=>n.question))];
  return q.length?`<div class="review-questions"><strong>我曾经问过</strong>${q.map(x=>`<p>${esc(x)}</p>`).join('')}</div>`:'';
}
function dailyPool(){
  const today=new Date().toDateString(),limit=Number(deviceSettings.dailyLimit)||5;
  let count=0;const due=[],fresh=[];
  for(const id of M.sequence(state.year)){
    const c=state.memoryCards[id+'@'+state.year];
    if(!c?.repetitions){fresh.push(id);continue;}
    if(new Date(c.updatedAt).toDateString()===today)count++;
    else if(c.due<=Date.now())due.push([id,c.due]);
  }
  return due.sort((a,b)=>a[1]-b[1]).map(x=>x[0]).concat(fresh).slice(0,Math.max(0,limit-count));
}
function compareStudy(id,second){
  const seq=M.sequence(state.year),a=M.get(id),b=M.get(second||seq[(seq.indexOf(id)+1)%seq.length]);
  if(!a||!b||seq.length<2){toast('当前年份没有第二条可对照的条文。');return;}
  const panel=u=>`<article><h3>${esc(label(u))}</h3><div class="law-text">${ver(u).paragraphs.map(p=>`<p>${esc(p)}</p>`).join('')}</div></article>`;
  showModal('易混条文对照',`<label for="pair-target">与${esc(unitName(a))}对照 · ${state.year} 年</label><select id="pair-target" data-unit="${esc(id)}">${unitOptions(b.id)}</select><p class="note-source">谁是主体？条件、例外、期限与效果分别有何不同？</p><div class="compare-study">${panel(a)}${panel(b)}</div>`);
  modal.classList.add('wide');modal.querySelector('#pair-target option[value="'+id+'"]').disabled=true;
}
document.addEventListener('change',event=>{
  const el=event.target;if(el.dataset.topic)changeTopic(el.value);
  if(el.id==='pair-target')compareStudy(el.dataset.unit,el.value);
});
document.addEventListener('input',event=>{
  const f=event.target.form;if(f?.id!=='study-form')return;
  if(f.querySelector('.draft-status')){f.querySelector('.draft-info').textContent='有旧草稿，请先恢复或丢弃。';return;}
  saveScopeDraft(f);
});
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');if(!el)return;
  switch(el.dataset.action){
    case 'desk-topic':changeTopic(el.dataset.key);break;
    case 'versions':showModal('版本与出处',editionList(el.dataset.unit));break;
    case 'daily':if(modal.open)closeModal();ui.view='practice';ui.feedPool='daily';resetFeed();render();break;
    case 'practice-pair':compareStudy(el.dataset.unit||ui.feedId);break;
    case 'ask-hint':{
      const field=document.getElementById(el.dataset.field);
      if(field.value.trim()&&!confirm('用这个问题替换已输入的问题吗？'))return;
      field.value=el.textContent;field.dispatchEvent(new Event('input',{bubbles:true}));el.closest('details').open=false;field.focus();break;
    }
    case 'resume-draft':case 'discard-draft':{
      const f=el.form,saved=readScopeDraft(f.dataset.draft);
      if(el.dataset.action==='resume-draft'&&saved){for(const k of ['question','text','methods'])f.elements.namedItem(k).value=saved[k]||'';}
      else if(!confirm('确定丢弃这份未提交的草稿？'))return;
      for(const field of f.querySelectorAll('input,textarea,.question-aid button,button[type="submit"]'))field.disabled=false;
      el.closest('.draft-status').remove();saveScopeDraft(f,el.dataset.action==='discard-draft');break;
    }
  }
});
function readScopeDraftCount(){try{return Object.keys(scopeDrafts()).length;}catch{return 0;}}
