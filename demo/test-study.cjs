// Exercise the actual assembled scripts with isolated storage and an inert document.
// No network, browser profile or teacher notes. This checks markup, not pixel placement.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,name),'utf8');
const pages=fs.readdirSync(__dirname).filter(x=>/^法典笔记(-[\w-]+)?\.html$/.test(x));
const noop=()=>{};
async function checkPage(page){
  const html=read(page),data=JSON.parse(html.match(/<script id="content-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
  data.seedNotes=[];data.importedNotes=[];
  const mock=()=>({addEventListener:noop,classList:{add:noop,remove:noop,toggle:noop,contains:()=>false},style:{setProperty:noop},dataset:{},querySelector:()=>null,querySelectorAll:()=>[],append:noop,appendChild:noop,insertAdjacentHTML:noop,setAttribute:noop,getBoundingClientRect:()=>({top:0,bottom:0}),showModal(){this.open=true;},close(){this.open=false;}});
  const nodes={app:mock(),modal:mock(),'content-data':{textContent:JSON.stringify(data)},'selection-tools':mock(),toast:mock()};
  const storage=new Map(),db={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  const doc={...mock(),getElementById:k=>nodes[k]||null,createElement:mock,documentElement:mock(),head:mock(),body:mock(),fonts:{ready:Promise.resolve()}};
  const env={document:doc,localStorage:db,sessionStorage:db,matchMedia:()=>({matches:false,addEventListener:noop}),FadianAndroid:{shareText:noop},addEventListener:noop,scrollTo:noop,scrollY:0,getSelection:()=>null,history:{replaceState:noop},navigator:{userAgent:'Android'},location:new URL('https://appassets.androidplatform.net/index.html'),getComputedStyle:()=>({getPropertyValue:()=>''}),setTimeout:noop,clearTimeout:noop,setInterval:noop,requestAnimationFrame:noop,URL,Intl,Blob,TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,console,structuredClone};
  env.window=env;vm.createContext(env);const run=s=>vm.runInContext(s,env);
  run(html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>')));
  const M=run('M'),book=run('state'),ui=run('ui'),year=book.year;
  assert.match(nodes.app.innerHTML,/study-cover/);
  assert.doesNotMatch(nodes.app.innerHTML,/共享讨论|data-view="discussions"|data-view="ai"/);
  assert.match(run("outlineTools(null)"),/desk-outline-year/);
  assert.match(run("outlineTools(null)"),/阅读模式/);
  assert.equal(new Set(data.codes.map(c=>c.storageKey)).size,data.codes.length);
  const articleIds=(query,scope,selectedYear)=>Array.from(run('searchArticles')(query,scope,selectedYear).units,u=>u.id);
  if(M.codex.id==='cn-cyber-law'){
    const previous=book.current;
    book.current='cs1';
    const scope=M.scopeUnits('node:personal-information',year);
    for(const query of ['13','１３','第13条','第十三条','十三']){
      assert.deepEqual(articleIds(query,scope),['pi13']);
      assert.deepEqual(articleIds(query),['cs13','ds13','pi13']);
      assert.deepEqual(Array.from(run('tocMatches')(query),u=>u.id),['cs13','ds13','pi13']);
    }
    assert.deepEqual(articleIds('《中华人民共和国个人信息保护法》第１３条'),['pi13']);
    assert.deepEqual(articleIds('个保法13',M.scopeUnits('node:data-security',year)),[]);
    assert.deepEqual(articleIds('个保法13',undefined,2016),[]);
    ui.search='13';
    const results=run('renderSearch()');
    for(const law of ['网络安全法','数据安全法','个人信息保护法'])assert(results.includes(law+'第十三条'));
    assert.equal(run('resolveReference("13")'),'cs13');
    ui.search='';book.current=previous;
  }
  if(M.codex.id==='cn-civil-code'){
    for(const query of ['1260','１２６０','第一千二百六十条'])assert.deepEqual(articleIds(query),['a1260']);
  }
  if(M.codex.id==='user-criminal-law'){
    for(const query of ['第120条之1','１２０之１','120-1','第一百二十条之一'])assert.deepEqual(articleIds(query),['xs120-1']);
    const phrase='为谋取不正当利益';
    assert(articleIds(phrase).length>0);
    assert.deepEqual(Array.from(run('tocMatches')(phrase),u=>u.id),articleIds(phrase));
    assert.equal(M.subtitle(book,'xs1'),'立法目的与依据');
    assert.equal(run('officialGist("xs1")'),'');
  }
  if(M.codex.id==='cn-constitution'){
    assert.deepEqual(articleIds('第１２３条',undefined,1982),['a128']);
    assert.deepEqual(articleIds('序言７'),['p7']);
    const temporary=M.addNote(book,{unitId:'a33',year,text:'同规则测试 ＡＢＣ １２３'});
    ui.search='abc123';
    assert(run('renderSearch()').includes(`data-action="goto-note" data-id="${temporary.id}"`));
    book.notes.splice(book.notes.indexOf(temporary),1);ui.search='';
    ui.outlineSelect=true;ui.outlineScope='node:rights';
    const selection=run('renderOutline()');
    assert(selection.includes('aria-label="选择第三十五条全文"'));
    assert(selection.includes('aria-label="选择第三十五条正文第一段"'));
    assert(selection.includes('aria-label="选择第三十三条第一款"'));
    ui.outlineSelect=false;ui.outlineScope='all';
  }
  for(const v of ['reading','format','learning','editions','shelf','privacy','feedback','about','display']){
    ui.prefsTopic=v;assert.match(run('settingsDesk()'),/topic-body/);
  }
  assert.match(nodes.app.innerHTML,/class="icon-btn mobile-settings" data-action="nav" data-view="prefs"/);
  assert.match(run('icon("gear")'),/<path[^>]+Z"\/><circle/);
  const palette=Array.from(run('APPEARANCES'),v=>v[1]);
  assert.deepEqual(palette,['跟随系统','温暖华政','日光华政','暗夜华政','清透','素白']);
  assert.equal(run("normalizeDisplay({appearance:'green'}).appearance"),'auto');
  assert(!palette.includes('暖纸')&&!palette.includes('羊皮纸'));
  assert.equal(run("normalizeDisplay({appearance:'parchment'}).appearance"),'paper');
  assert.doesNotMatch(run('settingsDesk()'),/羊皮纸|暖纸/);
  const prevTopic=ui.prefsTopic;
  ui.prefsTopic='feedback';
  const feedback=run('settingsDesk()');
  assert.match(feedback,/href="mailto:codesnote@163\.com\?subject=/);
  assert.match(feedback,/data-action="copy-support"/);assert.doesNotMatch(feedback,/github\.com|&body=|attachment=/i);
  ui.prefsTopic='format';
  const fmt=run('settingsDesk()');
  assert.equal((fmt.match(/data-format-field=/g)||[]).length,11);
  assert.match(fmt,/data-action="reset-format"/);
  assert.match(run('exportSummary()'),/宋体 · Times New Roman · 小四 · 单倍行距 · 首行缩进 2 字符 · 标题加粗/);
  const notesBefore=JSON.stringify(book);
  run("updateExportFormat('cn','楷体');updateExportFormat('size','14');updateExportFormat('line','1.5');updateExportFormat('bold','false')");
  const stored=JSON.parse(storage.get('fadian-settings')).exportFormat;
  assert.equal(stored.cn,'楷体');assert.equal(stored.size,14);assert.equal(stored.line,1.5);assert.equal(stored.bold,false);
  assert.match(run('exportSummary()'),/四号 · 1.5 倍行距/);
  run("updateExportFormat('line','50');updateExportFormat('en','<bad>')");
  assert.equal(run('deviceSettings.exportFormat.line'),1.5);
  assert.equal(run('deviceSettings.exportFormat.en'),'Times New Roman');
  run("updateExportFormat()");
  assert.equal(run('deviceSettings.exportFormat.size'),12);
  assert.equal(JSON.stringify(book),notesBefore);
  ui.prefsTopic=prevTopic;
  const savedTopic=ui.prefsTopic;
  ui.prefsTopic='learning';
  const off=run('settingsDesk()');
  assert.match(off,/data-device-setting="tarot"/);
  assert(!off.includes('data-device-setting="tarot" checked'));
  run("deviceSettings.tarot=true");
  const enabled=run('settingsDesk()');
  assert.match(enabled,/data-device-setting="tarot" checked/);
  assert.match(enabled,/法律解释精选 · 12 张/);assert.match(enabled,/大阿卡纳 · 16 张/);
  assert.match(enabled,/src="data:image\/jpeg;base64,/);
  assert.equal(run('Object.keys(DATA.gameImages.tarot).length'),16);
  ui.prefsTopic='reading';assert(!run('settingsDesk()').includes('data-device-setting="tarot"'));
  run("deviceSettings.tarot=false");ui.prefsTopic=savedTopic;
  const originalMode=ui.outlineMode;ui.outlineMode='history';
  for(const controls of [run('outlineTools(null)'),run('readingFields(false)'),run('readingFields(true)')]){
    assert.doesNotMatch(controls,/随文笔记|增删标记|outline-marks/);
    assert.match(controls,/>笔记隐藏<.*>笔记摘要<.*>笔记全文</);
    assert.match(controls,/aria-label="笔记显示方式"/);
  }
  ui.outlineMode=originalMode;
  ui.prefsTopic='reading';
  assert.equal(ui.changes,true);assert.match(run('settingsDesk()'),/data-device-setting="showChanges" checked/);
  const revised=M.units.find(u=>run('revisionYears')(u).length);
  if(revised)env.revised=revised;
  run('deviceSettings.showChanges=false;saveDeviceSettings();applyDeviceSettings()');
  assert.equal(ui.changes,false);
  assert.equal(JSON.parse(storage.get('fadian-settings')).showChanges,false);
  assert.doesNotMatch(run('settingsDesk()'),/data-device-setting="showChanges" checked/);
  if(revised)assert.doesNotMatch(run('versionLineage(revised)'),/<ins|<del|<sup/);
  run('deviceSettings.showChanges=true;saveDeviceSettings();applyDeviceSettings()');
  if(revised)assert.match(run('versionLineage(revised)'),/cumulative-text colored/);
  assert.equal(ui.changes,true);ui.prefsTopic='display';
  if(run('FRAMEWORK?.id')==='faquan'){
    const details=run('frameworkSummary()');
    const exact='法权说是童之伟教授提出并论证的法学理论。以下是相关论文要点的概括，引用请核对原文。';
    assert(details.includes('<p class="note-source">'+exact+'</p>'));
    assert.equal(details.split(exact).length,2);
  }
  console.log('PASS',page,'theme order, retired palette, gear, note controls, revision setting and framework text');
  const before=run("settingsDesk()");run('deviceSettings.lawScale=1.3');
  assert.match(before,/prefs-sample law-text" style="--law-scale:1"[^>]*>[^<]+</);
  assert.match(run("settingsDesk()"),/prefs-sample law-text" style="--law-scale:1\.3"/);
  assert.match(html,/\.reading-paper \.law-text,\.settings-card \.prefs-sample\.law-text\{font-size:calc\(20px \* var\(--law-scale\)\)/);
  assert.notEqual(before,run("settingsDesk()"));run('deviceSettings.lawScale=1');
  for(const v of ['start','read','create','method','notes','ai','data','review','other']){
    ui.guideTopic=v;assert.match(run('helpDesk()'),/topic-body/);
    if(v==='create')assert.match(run('helpDesk()'),/无需 AI助手/);
    if(v==='ai')assert.match(run('helpDesk()'),/Computer Use/);
  }
  assert.match(run("questionAid('group','study-question')"),/哪些条文保障权利/);
  assert(run('dailyPool()').length===5);
  run("M.rateCard(state,dailyPool()[0],state.year,'good')");
  assert(run('dailyPool()').length===4);book.memoryCards={};
  const helper=run('PersonalCodes');
  const input={title:'课堂法典',text:'第一章 总则\n第一节 规定\n第一条 第一款。\n第二款。\n第二条 乙。\n第二条之一 新增。\n第二章 附则\n第三条 施行。',year:2024,id:helper.uid()};
  const pack=helper.pack(input,data),model=run('createLearningModel')(pack);
  assert.equal(model.sequence(2024).length,4);assert.equal(model.path('a1',2024).length,2);
  assert.equal(model.version('a1',2024).paragraphs.length,2);
  assert.throws(()=>helper.parse({...input,text:'第一条 a\n第一条 b'}),/多次/);
  assert.throws(()=>helper.parse({...input,text:'无编号'}),/没有识别/);
  assert.throws(()=>helper.parse({...input,title:'<script>'}));
  const mine=model.fresh();model.validate(mine);
  if(data.codex.id==='cn-constitution'){
    const saved=nodes['content-data'].textContent;
    storage.set(helper.key(data),JSON.stringify([input]));
    env.location.search='?law='+input.id;
    const branch={...env};branch.window=branch;vm.createContext(branch);
    vm.runInContext(html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>')),branch);
    for(const v of ['outline','reader','guide','notes','prefs','settings','practice']){
      vm.runInContext("ui.view='"+v+"';render()",branch);
      assert(nodes.app.innerHTML.includes('view-'+v));
    }
    assert.equal(vm.runInContext('CODEX.id',branch),input.id);
    assert.equal(vm.runInContext('resolveReference("2")',branch),'a2');
    storage.delete(helper.key(data));env.location.search='';nodes['content-data'].textContent=saved;
  }
  const tree=M.tree(year),node=tree.flat.find(n=>n.level==='chapter'&&n.unitIds.length>2),section=tree.flat.find(n=>n.level==='section');
  assert(node,page);
  const id=node.unitIds[0],other=node.unitIds[1],a=M.whole(id,year);
  const group=M.saveGroup(book,{name:'自定范围<测试>',anchors:[a,M.whole(other,year)]});
  const add=(scope,reason)=>M.addMaterialRelation(book,{name:'测试'},{
    scope:{year,unitIds:[],...scope},destination:'note',reason,studyNote:true,methods:'体系解释',question:'解释问题'
  });
  const chapter=add({kind:'structure',nodeId:node.id},'修改前');
  M.editMaterialRelation(book,chapter.id,{text:'章笔记与原文',methods:'体系解释'});
  if(section)add({kind:'structure',nodeId:section.id},'节的解释');
  add({kind:'group',groupId:group.id},'自定笔记');
  const note=M.addNote(book,{unitId:id,year,text:'要件与效果 & <例外>\n第二段',question:'区分？',methods:['文义解释']});
  const priv=M.addNote(book,{unitId:id,year,text:'不应出现在默认导出'});priv.private=true;
  M.addNote(book,{unitId:other,year,text:'另外一条'});
  const old=M.years.find(y=>y!==year&&M.version(id,y)?.exists);
  if(old)M.addNote(book,{unitId:id,year:old,text:'旧版专用'});
  const exp=run('createStudyExport(M,state)'),files=run('StudyFiles'),one=new Set([exp.key(id,year)]);
  const single=exp.plan(one),singleText=files.markdown(exp.blocks(single));
  assert.equal(single.rows.length,1);assert.equal(single.count,1);assert.equal(single.privateCount,1);
  assert(singleText.includes(M.version(id,year).paragraphs[0])&&singleText.includes(note.text));
  assert.doesNotMatch(singleText,/另外一条|旧版专用|不应出现在|章笔记与原文|自定笔记/);
  assert.equal(exp.plan(one,{includePrivate:true}).count,2);
  const analysisDoc=exp.blocks({rows:[{id,year,notes:[{...note,analysis:{items:[],links:[],balance:'测试平衡',basis:'测试依据'}}]}],count:1,sections:new Map(),standalone:[]});
  assert.match(files.markdown(analysisDoc),/测试平衡[\s\S]*测试依据/);
  const hiddenOnly=run('createStudyExport(M,{notes:state.notes.filter(n=>n.private),materialRelations:[],groups:[]})');
  assert.equal(hiddenOnly.plan(hiddenOnly.annotated(),{allNotes:true}).rows.length,0);
  assert.match(run('fullMarkdown()'),/章节与部分笔记/);
  const share=exp.share({...note,history:[{text:'曾用草稿'}],source:{file:'私人路径'}},true);
  assert(share.includes(note.text)&&share.includes(M.version(id,year).paragraphs[0]));
  assert.doesNotMatch(share,/曾用草稿|私人路径|不应出现在|另外一条/);
  const nodesSelection=new Set([node,...(section?[section]:[])].flatMap(n=>n.unitIds.map(x=>exp.key(x,year))));
  const mixed=exp.plan(nodesSelection),text=files.markdown(exp.blocks(mixed));
  assert.equal(mixed.rows.length,nodesSelection.size);
  assert.equal(text.split('章笔记与原文').length,2);
  if(section)assert(text.includes('节的解释'));
  assert(!text.includes('自定笔记'));
  const selected=exp.plan(new Set([exp.key(id,year),exp.key(other,year)]),{groupIds:new Set([group.id])});
  assert(files.markdown(exp.blocks(selected)).includes('自定笔记'));
  if(old)assert(files.markdown(exp.blocks(exp.plan(exp.annotated(),{allNotes:true}))).includes('旧版专用'));
  const migrated=M.migrate(JSON.parse(JSON.stringify(book))),merged=M.merge(M.fresh(),migrated).state;
  assert(merged.materialRelations.find(r=>r.id===chapter.id).studyNote);
  assert.equal(merged.materialRelations.find(r=>r.id===chapter.id).history[0].text,'修改前');
  M.remove(merged,'materialRelations',chapter.id);
  assert(!M.merge(merged,migrated).state.materialRelations.some(r=>r.id===chapter.id));
  ui.outlineScope='node:'+node.id;
  assert.match(run('renderOutline()'),/章笔记与原文/);
  ui.outlineSelect=true;let h=run('renderOutline()');
  assert.equal((h.match(/class="outline-toolbar/g)||[]).length,1);
  assert.doesNotMatch(h,/id="outline-scope"/);assert.match(h,/data-action="structure-group"/);
  ui.outlineSelect=false;ui.outlineScope='group:'+group.id;
  assert.match(run('renderOutline()'),/自定笔记/);
  ui.notesTab='overall';assert.match(run('renderNotes()'),/章笔记与原文/);
  for(const view of ['reader','notes','terms','prefs','settings','guide']){
    ui.view=view;run('render()');
    assert(nodes.app.innerHTML.includes('view-'+view),view);
    assert(!nodes.app.innerHTML.includes('共享讨论'));
  }
  delete env.FadianAndroid;env.navigator.userAgent='Desktop';ui.view='outline';run('render()');
  assert.doesNotMatch(nodes.app.innerHTML,/data-action="share-note"/);
  assert.match(nodes.app.innerHTML,/data-action="study-new"/);
  run('studyEditor(readingScope(ui.outlineScope))');assert(nodes.modal.innerHTML.includes('study-form'));
  const testBlocks=exp.blocks(selected);
  const docx=Buffer.from(files.word(testBlocks));assert.equal(docx.readUInt32LE(0),0x04034b50);
  assert(docx.includes(Buffer.from('&amp; &lt;例外&gt;')));
  assert(!/w:color w:val="(?!000000)/.test(docx.toString()));
  assert(docx.includes(Buffer.from('宋体')));
  assert(docx.includes(Buffer.from('w:jc w:val="center"')));
  const sample=[['title','页首'],['article','第一条'],['law','正文'],['note','　　甲段\n乙段']];
  const wordText=cfg=>Buffer.from(files.word(sample,cfg)).toString();
  const def=wordText();
  for(const check of ['word/styles.xml','w:eastAsia="宋体"','w:ascii="Times New Roman"','w:line="240" w:lineRule="auto"','w:firstLine="480" w:firstLineChars="200"','w:sz w:val="24"','<w:b/>','w:instr="PAGE"','w:top="1440"'])assert(def.includes(check),check);
  assert.equal((def.split('<w:body>')[1].match(/w:firstLineChars="200"/g)||[]).length,3);
  assert(!def.includes('　　甲段'));assert(!def.includes('<w:br/>'));
  const custom=wordText({cn:'楷体',en:'Arial',size:14,titleSize:18,bold:false,align:'left',after:6,indent:1,line:1.5,pages:false,margin:2});
  for(const check of ['w:eastAsia="楷体"','w:ascii="Arial"','w:line="360"','w:firstLine="280" w:firstLineChars="100"','w:sz w:val="28"','w:sz w:val="36"','w:after="120"','w:val="left"','w:top="1134"'])assert(custom.includes(check),check);
  assert.doesNotMatch(custom,/w:footerReference|footer1.xml|<w:b\/>/);
  assert.equal(wordText({cn:'<bad>',en:'"foo',indent:9,line:0,size:300}),def);
  if(process.env.FADIAN_TEST_OUTPUT&&M.codex.id==='cn-constitution'){
    const output=process.env.FADIAN_TEST_OUTPUT;
    fs.writeFileSync(path.join(output,'test.docx'),docx);
    fs.writeFileSync(path.join(output,'blocks.json'),JSON.stringify(exp.blocks(mixed)));
  }
  console.log('PASS',page,'startup, study scopes, editing, deletion, merge, exports, sharing and navigation');
  nodes.modal.close();
  const key=run('KEY'),when=key+'-exported',later=key+'-remind-after';
  storage.set(later,'1');storage.set(when,'12');
  const download=run('download'),shell=run('SHELL');
  const save=(t=32)=>download('样本.json','{}','application/json',[key],t);
  shell.saveText=async()=>{throw Error('空间不足')};
  assert.equal(await save(),'failed');assert.equal(storage.get(when),'12');
  shell.saveText=()=> '已取消';assert.equal(await save(),'cancelled');
  shell.saveText=()=> '保存失败：文件被占用';assert.equal(await save(),'failed');
  assert.equal(storage.get(when),'12');assert.equal(storage.get(later),'1');
  let verify;
  nodes.modal.querySelector=q=>q==='#confirm-backup-file'?{addEventListener:(type,f)=>{verify=f}}:null;
  shell.saveText=()=> '请选择保存位置。';
  assert.equal(await save(),'requested');assert(nodes.modal.open);nodes.modal.close();
  assert.equal(storage.get(when),'12');assert.equal(storage.get(later),'1');
  shell.saveText=async()=> '已交给所选应用';
  await save();assert.equal(storage.get(when),'12');verify();
  assert.equal(storage.get(when),'32');assert(!storage.has(later));
  shell.saveText=()=> '已保存到手机“下载/法典笔记”文件夹';
  assert.equal(await save(61),'saved');await save(42);assert.equal(storage.get(when),'61');
  env.btoa=btoa;
  shell.saveBytes=async()=> '已取消';
  assert.equal(await download('作业.pdf',new Blob(['pdf']),'application/pdf'),'cancelled');
  shell.saveBytes=async()=> '已保存';
  assert.equal(await download('作业.pdf',new Blob(['pdf']),'application/pdf'),'saved');
  assert.equal(storage.get(when),'61');
  const readText=async(name,text)=>{const bytes=new TextEncoder().encode(text);return run('localFiles').legalText({name,size:bytes.length,arrayBuffer:async()=>bytes.buffer})};
  const raw='# 第一章 总则\n**第一条** 甲。\n__第二条__ 乙。\n普通段落 **保留**。';
  assert.equal(await readText('原文.txt',raw),raw);
  const markdown=await readText('原文.md',raw);
  assert.equal(markdown,'第一章 总则\n第一条 甲。\n第二条 乙。\n普通段落 **保留**。');
  assert.equal(run('PersonalCodes').parse({year:2024,title:'导入检查',text:markdown}).history.units.length,2);
  console.log('PASS',page,'storage confirmation, cancellation, failed and out-of-order saves, markdown, raw text and font previews');
  const drafts=key+'-chapter-drafts';
  storage.set(drafts,JSON.stringify({'2024:s1':{time:75,text:'章草稿'},'group:abc':{time:74,text:'部分草稿'}}));
  const backup=JSON.parse(run('bookBackup()'));
  assert.equal(JSON.parse(run('bookBackup([])')).scopeDrafts['group:abc'].text,'部分草稿');
  assert.equal(backup.scopeDrafts['2024:s1'].text,'章草稿');assert(run('backupDue()'));
  storage.set(drafts,JSON.stringify({'2024:s1':{time:76,text:'本机新稿'}}));
  env.confirm=()=>false;await run('inspectLibrary')(backup);
  assert(!JSON.parse(storage.get(drafts))['group:abc']);
  env.confirm=()=>true;await run('inspectLibrary')(backup);
  const recovered=JSON.parse(storage.get(drafts));
  assert.equal(recovered['2024:s1'].text,'本机新稿');assert.equal(recovered['group:abc'].text,'部分草稿');
  assert(!run('state.scopeDrafts'));assert(!JSON.parse(storage.get(key)).scopeDrafts);
  console.log('PASS',page,'single book, optional files, chapter and group drafts, preflight cancellation, same-key conflict');
  env.setTimeout=setTimeout; return files;
}
(async()=>{
  assert(pages.length>=1);
  let files;for(const page of pages)files=await checkPage(page);
  const raster=()=>({width:1000,bits:new Uint8Array(144*18)});
  const pdf=Buffer.from(await files.pdf([['title','测试😀'],['law',Array.from({length:512},(_,i)=>String.fromCodePoint(0x4e00+i)).join('').repeat(9)]],raster));
  assert(pdf.subarray(0,8).toString().startsWith('%PDF-1.4'));
  assert(pdf.includes(Buffer.from('/ToUnicode'))&&pdf.includes(Buffer.from('<d83dde00>')));
  const start=Number(pdf.toString('latin1').match(/startxref\n(\d+)/)[1]);
  assert.equal(pdf.subarray(start,start+4).toString(),'xref');
  assert(pdf.includes(Buffer.from('/F3 ')));assert(pdf.includes(Buffer.from('/Count 4'))||pdf.toString('latin1').match(/\/Count [2-9]/));
  const seen=[],capture=(ch,bold,o)=>{seen.push([ch,bold,o.cn,o.en]);return raster();};
  const test=[['title','题'],['article','第一条'],['law','法'],['note','笔\n记']];
  const standard=Buffer.from(await files.pdf(test,capture)).toString('latin1');
  assert(seen.some(([c,b])=>c==='题'&&b));assert(seen.some(([c,b])=>c==='条'&&b));
  assert(seen.some(([c,b])=>c==='法'&&!b));assert(seen.some(([c])=>c==='1'));
  assert(standard.includes('96 '));assert(standard.includes(' 12 Tf '));
  seen.length=0;
  const other=Buffer.from(await files.pdf(test,capture,null,{size:14,bold:false,cn:'楷体',en:'Arial',line:1.5,indent:1,pages:false,margin:2})).toString('latin1');
  assert(seen.every(([,b,c,e])=>!b&&c==='楷体'&&e==='Arial'));assert(!seen.some(([c])=>c==='1'));
  const positions=Array.from(other.matchAll(/0 0 0 rg ([\d.]+) ([\d.]+) Td/g),m=>m.slice(1).map(Number));
  assert.equal(positions.length,4);
  assert.equal(positions[1][0],70.693);assert.equal(positions[2][0],70.693);
  assert.equal((positions[2][1]-positions[3][1]).toFixed(1),'25.2');
  assert(other.includes(' 14 Tf '));
  console.log('PASS PDF multi-page, multiple font subsets, Unicode mapping and byte offsets');
})().catch(e=>{console.error(e);process.exitCode=1});

