'use strict';
// A personal code is built from verified text on this device. Never evaluate imported markup,
// take a storage key from a backup, or let a new edition replace an annotated edition.
const PersonalCodes=(()=>{
  const valid=id=>/^mine-[a-f0-9]{24}$/.test(id);
  const uid=()=> 'mine-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');
  const digits='零一二三四五六七八九';
  function value(s){
    if(/^\d+$/.test(s))return Number(s);
    let a=0,n=0;
    for(const c of s){
      if(c==='十'||c==='百'||c==='千'){a+=(n||1)*({十:10,百:100,千:1000}[c]);n=0;}
      else n=c==='两'?2:c==='〇'?0:digits.indexOf(c);
    }
    return a+n;
  }
  function parse(input){
    if(!input||typeof input.text!=='string'||input.text.length>1500000||!input.text.trim())throw Error('请提供不超过 150 万字的法律正文。');
    const title=String(input.title||'').trim().replace(/^《(.+)》$/,'$1'),year=Number(input.year);
    if(!title||title.length>60||/[<>\\\/\x00-\x1f:*?"|]/.test(title))throw Error('请填写法典名称（60 字以内，不含特殊符号）。');
    if(!Number.isInteger(year)||year<1000||year>2999)throw Error('请填写四位数的文本年份。');
    const source=String(input.source||'').trim();
    if(source.length>800||/[<>\x00-\x1f]/.test(source))throw Error('请核对出处或网址。');
    const text=input.text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
    const list=[],structure=[],pending=[],stack=[],warnings=[],preface=[],seen=new Set();
    const levels={'编':'part','分编':'division','章':'chapter','节':'section'};
    const ranks=['编','分编','章','节'];
    const article=/^(第\s*([零〇一二两三四五六七八九十百千\d\s]+?)\s*条(?:\s*之\s*([零〇一二两三四五六七八九十百千\d]+))?)(.*)$/;
    const heading=/^第\s*[零〇一二两三四五六七八九十百千\d\s]+(分编|编|章|节)(.*)$/;
    let current=null,sectionId=0,last=0,insert=0;
    for(const raw of text.split('\n')){
      const line=raw.trim();if(!line)continue;
      if(/^目\s*录$/.test(line)&&!list.length)throw Error('请去掉单列的目录，保留正文里的编、章和节标题。');
      const h=line.match(heading),a=line.match(article);
      if(h&&line.length<=150){
        const rank=ranks.indexOf(h[1]);
        if(pending.some(x=>x.rank>=rank))throw Error('“'+pending.at(-1).title+'”下没有条文。请删除重复目录，或调整标题换行。');
        while(stack.length&&stack.at(-1).rank>=rank)stack.pop();
        const node={id:'s'+(++sectionId),rank,level:levels[h[1]],name:h[2].trim()||line,title:line,children:[]};
        (stack.at(-1)?.children||structure).push(node);stack.push(node);pending.push(node);current=null;continue;
      }
      if(a){
        const number=value(a[2].replace(/\s/g,'')),extra=a[3]?value(a[3]):0,label=a[1].replace(/\s/g,'');
        if(number<=0||number>9999||extra>999||list.length>=5000)throw Error('条号超出范围，或本次超过 5000 条。请核对正文。');
        const id='a'+number+(extra?'x'+extra:'');
        if(seen.has(id))throw Error(label+' 出现多次。请删除页眉、目录或多余版本，每次只导入一部法律的一个版本。');
        if(number<last||number===last&&extra<=insert)throw Error(label+' 的顺序异常。请检查条文顺序。');
        if(number>last+1||extra&&(number!==last||extra!==insert+1))warnings.push(label+' 前的条号不连续');
        if(!structure.length){
          const root={id:'s'+(++sectionId),level:'part',rank:-1,title:'正文',name:'正文',children:[]};
          structure.push(root);stack.push(root);
        }
        for(const x of stack){x.from||=id;x.to=id;}
        pending.length=0;
        seen.add(id);last=number;insert=extra;
        const body=a[4].trim(),paragraphs=body?[body]:[];
        current={id,kind:'article',number,label,chapter:stack[0].id,versions:{[year]:{exists:true,label,paragraphs,diff:[],amendments:[],status:'origin'}}};
        list.push(current);continue;
      }
      if(current)current.versions[year].paragraphs.push(line);
      else if(pending.length)throw Error('标题附近有无法归类的文字“'+line.slice(0,20)+'”。请将章名与章号放在同一行。');
      else preface.push(line);
    }
    if(!list.length)throw Error('没有识别到条文。请让每条另起一行，以“第一条”或“第1条”开头。');
    if(pending.length)throw Error('末尾标题下没有条文，请检查正文是否完整。');
    for(const u of list){
      const v=u.versions[year];if(!v.paragraphs.length)throw Error(u.label+' 缺少正文。');
      if(v.paragraphs.some(p=>/。[\s　]*第[一二三四五六七八九十百千零0-9]+条[\s　]/.test(p)))warnings.push(u.label+' 中可能有未分行的条文');
    }
    if(preface.length)warnings.push('标题前的 '+preface.length+' 行保留在导入原稿中，不作为法条。');
    const facts={};for(const [name,level] of Object.entries(levels))facts[level]={name,numbered:false};
    const record={title,year,source,text},history={years:[year],units:list,amendments:[],sources:{}};
    return {record,history,structure,levels:facts,warnings,preface,sections:sectionId};
  }
  function pack(record,base){
    if(!valid(record.id))throw Error('自建法典标识无效。');
    const {history,structure,levels,record:r}=parse(record),{title:name,year,source}=r,id=record.id;
    const short=name.replace(/^中华人民共和国(?=.)/,'');
    const citation={latest:'《'+name+'》',original:'《'+name+'》（{year} 年）',amended:'《'+name+'》（{year} 年）',aliases:[name,short],note:'自建法典，引用前请核对原文和年份。'};
    const codex={id,name,short,whole:'全文',amendment:'修正案',citation,levels,structure,features:{},personal:true,source,
      welcome:{start:history.units[0].id,startLabel:'从'+history.units[0].label+'读起'}};
    return {codex,history,subtitles:{},seedNotes:[],importedNotes:[],guide:{title:'研读自己的法典',intro:'先核对出处、条号和章节，再记下解释问题。',steps:[{title:'从条文出发',body:'谁享有权利，谁承担义务？哪些词语决定适用范围？',unitId:history.units[0].id,action:'读第一处原文'}],tips:{},own:{}},
      games:base.games,gameImages:base.gameImages,frameworks:base.frameworks,icon:base.icon,codes:base.codes,personalRecord:{...r,id},name:id,
      edition:{...base.edition,legacyStorageKey:null,storageKey:noteKey(base,id),title:'自建法典 · '+short,exportName:'法典笔记数据-'+short,markdownName:'法典笔记-'+short}};
  }
  const root=base=>base.codes[0].storageKey||base.edition.storageKey.split(':')[0];
  const noteKey=(base,id)=>root(base)+':'+id;
  const key=base=>root(base)+'-shelf-v1';
  function records(base){
    const saved=JSON.parse(localStorage.getItem(key(base))||'[]');
    if(!Array.isArray(saved)||saved.some(r=>!valid(r?.id)||typeof r.text!=='string'||typeof r.title!=='string'))throw Error('自建书目损坏，已保留原记录。');
    return saved;
  }
  function describe(base,r){
    return {name:r.id,id:r.id,short:r.title.replace(/^中华人民共和国(?=.)/,''),fullName:r.title,aliases:[r.title],personal:true,year:r.year,storageKey:noteKey(base,r.id)};
  }
  function boot(base){
    try{
      const saved=records(base),id=OfflineShelf?OfflineShelf.initial.law:new URL(location.href).searchParams.get('law'),r=saved.find(x=>x.id===id);
      base.codes.push(...saved.map(x=>describe(base,x)));
      if(r)return pack(r,base);
      if(id)base.shelfIssue='找不到所选自建法典。请在原设备和原入口打开，或从书库备份恢复。';
    }catch(e){base.shelfIssue='自建法典暂不能读取，原记录仍保留。'+e.message;}
    return base;
  }
  function open(id){
    if(OfflineShelf){location.href=OfflineShelf.href(OfflineShelf.initial.book,valid(id)?id:'');return;}
    const url=new URL(location.href);url.hash='';
    if(valid(id))url.searchParams.set('law',id);else url.searchParams.delete('law');
    location.href=url.href;
  }
  return {valid,uid,parse,pack,records,describe,boot,open,key,noteKey,root};
})();

// A portable distribution ships one HTML page. Read only the book being opened
// or linked to. There is no HTTP server, worker, cross-file fetch or DNS lookup.
const OfflineShelf=(()=>{
  const index=document.getElementById('bundled-codes');
  if(!index)return null;
  const ids=JSON.parse(index.textContent);
  const sharedArt=JSON.parse(document.getElementById('bundled-art')?.textContent||'null');
  function read(id){
    const slot=ids.indexOf(id);
    if(slot<0)throw Error('此法典未包含在离线文件中。');
    const node=document.getElementById(slot===0?'content-data':'bundled-code-'+slot);
    if(!node)throw Error('离线文件不完整，请重新复制原文件。');
    const data=JSON.parse(node.textContent);
    if(sharedArt)data.gameImages=sharedArt;
    if(data.codex?.id!==id||!data.history?.units||!data.edition?.storageKey)throw Error('离线法典内容与书目不符。');
    return data;
  }
  // Keep the file path and query identical across the whole shelf. Even browsers
  // that isolate different file URLs can then use one store for all code packs.
  function route(){
    const raw=location.hash.slice(1),q=new URLSearchParams(raw);
    const book=q.get('book'),law=q.get('law')||'';
    let article=q.get('article')||'';
    if(!q.has('book')&&!q.has('law')&&!q.has('article')){
      try{article=decodeURIComponent(raw);}catch{}
    }
    return {book:ids.includes(book)?book:ids[0],law:PersonalCodes.valid(law)?law:'',article};
  }
  const initial=route();
  function href(id,law='',article=''){
    if(!ids.includes(id))throw Error('离线版中找不到此法典。');
    const url=new URL(location.href),params=new URLSearchParams();
    if(id!==ids[0])params.set('book',id);
    if(law)params.set('law',law);
    if(article)params.set('article',article);
    url.hash=params.toString();
    return url.href;
  }
  function remember(article){
    const addr=href(initial.book,initial.law,article);
    if(addr!==location.href)try{history.replaceState(null,'',addr);}catch{}
  }
  return {current:()=>read(initial.book),read,href,route,initial,remember};
})();
