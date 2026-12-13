'use strict';
// Reading copies never contain a notebook dump. Each entry names its own edition,
// so a different year's note cannot appear under a renumbered provision.
function createStudyExport(M, book, frameworks={}) {
  const key=(id,year)=>year+'@'+id;
  const scopeKey=s=>s.kind==='group'?'group:'+s.groupId:s.year+':'+s.kind+':'+(s.nodeId||'');
  const scopeNotes=book.materialRelations.filter(r=>r.destination==='note'&&r.scope.kind!=='articles');
  const articleNotes=new Map();
  const add=(map,k,n)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(n);};
  for(const n of book.notes)if(!n.example)add(articleNotes,key(n.unitId,n.year),n);
  const groups=new Map(book.groups.map(g=>[g.id,g]));
  const title=s=>{
    if(s.kind==='group')return '自定部分 · '+(groups.get(s.groupId)?.name||'原部分已删除');
    if(s.kind==='structure'){
      const path=[];let n=M.node(s.nodeId,s.year);
      while(n){path.unshift(n.title);n=n.parent&&M.node(n.parent,s.year);}
      return path.join(' / ');
    }
    return s.kind==='amendment'?s.year+' 年'+(M.codex.amendment||'修正案'):M.codex.name;
  };
  const unitName=(id,year)=>(M.lawOf(id)?.short||'')+M.version(id,year).label;
  const article=(id,year)=>M.version(id,year).paragraphs.join('\n');
  const noteParts=n=>[
    ['question',[n.ai?'AI助手笔记':n.imported?'讲义笔记':'研读笔记',n.question].filter(Boolean).join(' · ')],
    ['meta',[M.methodLabels(n.methods).join('、'),n.ai?(n.ai.verification==='reviewed'?'已核对':'待核'):''].filter(Boolean).join(' · ')],
    ['quote',[...new Set([...(n.anchors||[]).map(a=>a.quote),n.quote].filter(Boolean))].map(x=>'「'+x+'」').join(' ')],
    ['note',n.text]
  ].filter(([,v])=>v);
  function analysisBlocks(n){
    const a=n.analysis;if(!a)return [];
    const fw=frameworks[a.framework],items=a.items||[],links=a.links||[];
    const name=(list,k)=>list?.find(o=>o.id===k)?.name||k||'待定';
    const details=[['question',fw?.name||'分析记录']];
    for(const i of items)details.push(['note',`“${i.quote}”　${name(fw?.subjects,i.subject)}，${name(fw?.categories,i.category)}${i.reason?'。'+i.reason:''}`]);
    for(const l of links){
      const x=items.find(i=>i.id===l.from),y=items.find(i=>i.id===l.to);
      if(!x||!y)continue;
      details.push(['note',[`“${x.quote}”与“${y.quote}”`,M.relationType(x,y)||'关系待定',l.form,l.facts].filter(Boolean).join(' · ')]);
    }
    if(a.balance)details.push(['note','配置与平衡　'+a.balance]);
    if(a.basis)details.push(['note','依据　'+a.basis]);
    return details;
  }
  function members(s){
    if(s.kind==='group')return [...new Set((groups.get(s.groupId)?.anchors||[]).map(a=>key(a.unitId,a.year)))];
    if(s.kind==='structure')return (M.node(s.nodeId,s.year)?.unitIds||[]).map(id=>key(id,s.year));
    if(s.kind==='constitution')return M.sequence(s.year).map(id=>key(id,s.year));
    // A note on an amendment is a note on the instrument, not on the consolidated code.
    return [];
  }
  function annotated(){
    const keys=new Set(articleNotes.keys());
    for(const r of scopeNotes)for(const k of members(r.scope))keys.add(k);
    return keys;
  }
  function plan(keys,{allNotes=false,includePrivate=false,groupIds=new Set()}={}){
    const rows=[],sections=new Map(),standalone=[],included=new Set();
    const visible=n=>includePrivate||!n.private;
    let count=0,privateCount=0;
    for(const r of scopeNotes){
      const s=r.scope,items=members(s);
      if(!allNotes&&(!items.length||!items.every(k=>keys.has(k))||s.kind==='group'&&!groupIds.has(s.groupId)))continue;
      if(r.private)privateCount++;
      if(!visible(r))continue;
      count++;
      if(!items.length)standalone.push(r);
      else {add(sections,scopeKey(s),r);if(allNotes)for(const k of items)included.add(k);}
    }
    for(const year of M.years)for(const id of M.sequence(year)){
      const k=key(id,year);if(!keys.has(k))continue;
      const own=articleNotes.get(k)||[],notes=own.filter(visible);
      count+=notes.length;privateCount+=own.filter(n=>n.private).length;
      if(!allNotes||notes.length||included.has(k))rows.push({id,year,notes});
    }
    return {rows,sections,standalone,count,privateCount};
  }
  function blocks(p,author={}){
    const out=[],put=(style,text)=>{if(text)out.push([style,String(text)]);};
    put('title',author.title||M.codex.name);
    put('byline',[author.course,author.name&&'姓名　'+author.name,author.number&&'学号　'+author.number].filter(Boolean).join('　　'));
    if(author.title)put('byline','《'+M.codex.name+'》');
    const notes=xs=>{for(const n of xs||[])out.push(...noteParts(n),...analysisBlocks(n));};
    for(const r of p.standalone){put('heading',title(r.scope));notes([r]);}
    for(const rs of p.sections.values()){
      const s=rs[0].scope;if(s.kind!=='group')continue;
      put('heading',title(s));
      const links=groups.get(s.groupId).anchors.map(a=>unitName(a.unitId,a.year)+'（'+a.year+'）'+(a.quote?'「'+a.quote+'」':''));
      put('meta',links.join('、'));notes(rs);
    }
    let prevYear,prev=[];
    for(const {id,year,notes:own} of p.rows){
      if(year!==prevYear){
        prevYear=year;prev=[];put('year',year+' 年文本');
        notes(p.sections.get(scopeKey({kind:'constitution',year})));
      }
      const path=M.path(id,year);
      for(let i=0;i<path.length;i++){
        const node=path[i];if(node.id===prev[i])continue;
        put('heading',node.title);notes(p.sections.get(scopeKey({kind:'structure',nodeId:node.id,year})));
      }
      prev=path.map(n=>n.id);
      put('article',unitName(id,year));
      for(const para of M.version(id,year).paragraphs)put('law',para);
      notes(own);
    }
    return out;
  }
  // Explicit allowlist. No other notes, history, drafts, file names or AI prompts in a share.
  function share(n,withArticle){
    const head=n.scope?title(n.scope):unitName(n.unitId,n.year);
    const date=n.scope?.kind==='group'?'':(n.scope?.year||n.year)+' 年文本';
    return [[M.codex.short||M.codex.name,head,date].filter(Boolean).join(' · '),
      withArticle&&!n.scope?article(n.unitId,n.year):'',...noteParts(n).map(b=>b[1])].filter(Boolean).join('\n\n');
  }
  return {key,scopeKey,title,unitName,article,annotated,plan,blocks,share,members};
}

const StudyFiles=(()=>{
  const bytes=s=>new TextEncoder().encode(s);
  const concat=chunks=>{
    const parts=chunks.map(x=>typeof x==='string'?bytes(x):x);
    const buf=new Uint8Array(parts.reduce((sum,x)=>sum+x.length,0));
    let off=0;for(const x of parts){buf.set(x,off);off+=x.length;}return buf;
  };
  // UI, OOXML and PDF share the same validated option values and paragraph roles.
  const options={
    cn:['中文字体',['宋体','仿宋','楷体','黑体','微软雅黑']],
    en:['英文字体',['Times New Roman','Arial','Calibri']],
    size:['正文字号',[[12,'小四（12 磅）'],[10.5,'五号（10.5 磅）'],[14,'四号（14 磅）'],[15,'小三（15 磅）']]],
    line:['行距',[[1,'单倍'],[1.25,'1.25 倍'],[1.5,'1.5 倍'],[2,'双倍']]],
    indent:['首行缩进',[[2,'2 字符'],[0,'无'],[1,'1 字符']]],
    bold:['标题加粗',[[true,'加粗'],[false,'常规']]],
    titleSize:['主标题字号',[[16,'三号（16 磅）'],[18,'小二（18 磅）'],[22,'二号（22 磅）']]],
    align:['正文对齐',[['both','两端对齐'],['left','左对齐']]],
    after:['正文段后间距',[[0,'0 磅'],[3,'3 磅'],[6,'6 磅'],[12,'12 磅']]],
    margin:['A4 页边距',[[2.54,'常规（2.54 厘米）'],[2,'适中（2 厘米）'],[3,'宽（3 厘米）']]],
    pages:['页脚页码',[[true,'居中'],[false,'不显示']]]
  };
  for(const item of Object.values(options))item[1]=item[1].map(v=>Array.isArray(v)?v:[v,v]);
  function normalize(input){
    const out={};
    for(const [key,[,choices]] of Object.entries(options)){
      out[key]=(choices.find(([v])=>v===input?.[key])||choices[0])[0];
    }
    return out;
  }
  function fontStack(o){
    const cn={'宋体':'"宋体",SimSun,"Songti SC",STSong','仿宋':'"仿宋",FangSong,STFangsong','楷体':'"楷体",KaiTi,"Kaiti SC",STKaiti','黑体':'"黑体",SimHei,"Heiti SC"','微软雅黑':'"微软雅黑","Microsoft YaHei","PingFang SC"'};
    const latin=o.en==='Times New Roman'?'"Times New Roman",Times':o.en==='Calibri'?'Calibri,Carlito,Arial':'Arial,Helvetica';
    const fallback=['黑体','微软雅黑'].includes(o.cn)?'"Noto Sans CJK SC",sans-serif':'"Fadian Serif","Noto Serif CJK SC",serif';
    return latin+','+cn[o.cn]+','+fallback;
  }
  const keep=style=>['year','heading','article','question','title','byline'].includes(style);
  const clean=s=>String(s).replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'');
  function paperBlocks(blocks,o){
    const out=[];
    for(let i=0;i<blocks.length;i++){
      let [style,text]=blocks[i],number='';
      if(style==='article'&&blocks[i+1]?.[0]==='law'){
        number=text;style='first';text=number+'　'+String(blocks[++i][1]).replace(/^[　 \t]+/,'');
      }
      const heading=['title','year','heading','question','article'].includes(style);
      const centered=['title','heading','year','byline'].includes(style);
      const size=style==='title'?o.titleSize:style==='heading'?Math.max(o.size,14):['meta','byline'].includes(style)?Math.min(o.size,11):o.size;
      const before=({title:0,byline:3,year:8,heading:8,first:5,article:5,question:4})[style]||0;
      const indent=['first','law','note','quote'].includes(style)?o.indent:0;
      for(let line of clean(text).split('\n')){
        if(['first','law','note','quote'].includes(style))line=line.replace(/^(?:　+|\t+| {2,})/,'');
        out.push({style,text:line,number:o.bold?number:'',bold:heading&&o.bold,keep:keep(style),
          centered,size,before,after:style==='title'?6:!heading&&!centered?o.after:0,indent});
        number='';
      }
    }
    return out;
  }
  const xml=s=>clean(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const xmlHeader='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  // STORE-only ZIP writer for OOXML parts.
  function zip(files){
    const word=v=>Uint8Array.of(v,v>>>8),dword=v=>Uint8Array.of(v,v>>>8,v>>>16,v>>>24);
    const table=Array.from({length:256},(_,c)=>{for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);return c;});
    const chunks=[],central=[];let at=0;
    for(const [path,source] of Object.entries(files)){
      const name=bytes(path),data=bytes(xmlHeader+source);
      let crc=-1;for(const b of data)crc=(crc>>>8)^table[(crc^b)&255];
      const shared=concat([word(20),word(0),word(0),word(0),word(33),dword(~crc),dword(data.length),dword(data.length),word(name.length),word(0)]);
      const h=concat([dword(0x04034b50),shared,name]);
      central.push(concat([dword(0x02014b50),word(20),shared,word(0),word(0),word(0),dword(0),dword(at),name]));
      chunks.push(h,data);at+=h.length+data.length;
    }
    const index=concat(central);
    return concat([...chunks,index,dword(0x06054b50),dword(0),word(central.length),word(central.length),dword(index.length),dword(at),word(0)]);
  }
  function word(blocks,settings){
    const o=normalize(settings),m=Math.round(o.margin*1440/2.54);
    const ns='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const type='application/vnd.openxmlformats-officedocument.wordprocessingml.';
    const props=(size,bold=false)=>`<w:rPr><w:rFonts w:ascii="${o.en}" w:hAnsi="${o.en}" w:eastAsia="${o.cn}" w:cs="${o.en}"/>${bold?'<w:b/><w:bCs/>':''}<w:color w:val="000000"/><w:sz w:val="${2*size}"/><w:szCs w:val="${2*size}"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>`;
    const run=(value,size,bold)=>`<w:r>${props(size,bold)}<w:t xml:space="preserve">${xml(value).replace(/\t/g,'</w:t><w:tab/><w:t xml:space="preserve">')}</w:t></w:r>`;
    const paragraph=({before,after,indent,size,centered})=>`<w:snapToGrid w:val="0"/><w:spacing w:before="${before*20}" w:after="${after*20}" w:line="${Math.round(o.line*240)}" w:lineRule="auto"/><w:ind w:left="0" w:firstLine="${Math.round(indent*size*20)}" w:firstLineChars="${indent*100}"/><w:jc w:val="${centered?'center':o.align}"/>`;
    const paras=paperBlocks(blocks,o).map(p=>{
      const {style,text,number,size,bold}=p,outline=['title','year','heading'].indexOf(style);
      const content=number?run(number,size,true)+run(text.slice(number.length),size,false):run(text,size,bold);
      return `<w:p><w:pPr>${p.keep?'<w:keepNext/>':''}<w:widowControl/>${paragraph(p)}${outline>=0?'<w:outlineLvl w:val="'+outline+'"/>':''}${props(size,bold)}</w:pPr>${content}</w:p>`;
    }).join('');
    const files={
      '[Content_Types].xml':`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${type}document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${type}styles+xml"/>${o.pages?'<Override PartName="/word/footer1.xml" ContentType="'+type+'footer+xml"/>':''}</Types>`,
      '_rels/.rels':`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/></Relationships>`,
      'word/_rels/document.xml.rels':`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rStyles" Type="${rel}/styles" Target="styles.xml"/>${o.pages?'<Relationship Id="rFooter" Type="'+rel+'/footer" Target="footer1.xml"/>':''}</Relationships>`,
      'word/styles.xml':`<w:styles xmlns:w="${ns}"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr>${paragraph({size:o.size,indent:o.indent,before:0,after:o.after})}</w:pPr>${props(o.size)}</w:style></w:styles>`,
      'word/document.xml':`<w:document xmlns:w="${ns}" xmlns:r="${rel}"><w:body>${paras}<w:sectPr>${o.pages?'<w:footerReference w:type="default" r:id="rFooter"/>':''}<w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${m}" w:right="${m}" w:bottom="${m}" w:left="${m}" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`
    };
    if(o.pages)files['word/footer1.xml']=`<w:ftr xmlns:w="${ns}"><w:p><w:pPr>${paragraph({size:10,indent:0,centered:true,before:0,after:0})}</w:pPr><w:fldSimple w:instr="PAGE">${run('1',10)}</w:fldSimple></w:p></w:ftr>`;
    return zip(files);
  }

  // PDF 1.4. Embed only the glyphs actually used, including characters outside
  // the bundled subset. Type 3 masks are shared across pages. ToUnicode keeps
  // the text searchable on readers that do not have a Chinese font installed.
  function canvasFont(o){
    const c=document.createElement('canvas');c.width=144;c.height=144;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    if(!ctx)throw Error('设备无法排版 PDF，请改用 Word。');
    const family=fontStack(o);let weight;
    ctx.textBaseline='alphabetic';
    return (char,bold)=>{
      if(weight!==bold){weight=bold;ctx.font=(bold?'700':'400')+' 112px '+family;}
      ctx.clearRect(0,0,144,144);ctx.fillText(char,12,110,124);
      const data=ctx.getImageData(0,0,144,144).data;
      const bits=new Uint8Array(144*18);
      for(let i=0;i<bits.length*8;i++)if(data[i*4+3]>90)bits[i>>3]|=128>>(i&7);
      return {width:Math.max(180,Math.min(1110,Math.round(ctx.measureText(char).width*1000/112))),bits};
    };
  }
  const hex=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0'));
  function ucs(char){let v='';for(let i=0;i<char.length;i++)v+=char.charCodeAt(i).toString(16).padStart(4,'0');return v;}
  async function pdf(blocks,raster,onProgress,settings){
    const o=normalize(settings),margin=o.margin*72/2.54;
    blocks=paperBlocks(blocks,o);
    if(!raster){
      try{await Promise.all([400,600].map(w=>document.fonts?.load(w+' 112px "Fadian Serif"','法')));}catch{/* fall back to local fonts */}
      raster=canvasFont(o);
    }
    const objects=[null],fonts=[],glyphs=new Map(),pages=[];
    const add=obj=>objects.push(obj)-1,ref=id=>id+' 0 R';
    const stream=(v,opts='')=>concat(['<< '+opts+' /Length '+v.length+' >>\nstream\n',v,'\nendstream']);
    const root=add(null),tree=add(null),resources=add(null);
    const key=(ch,bold)=>(bold?'b':'r')+ch,chars=new Set();
    if(o.pages)for(const ch of '0123456789')chars.add(key(ch,false));
    const eachChar=(p,visit)=>{
      let offset=0;
      for(const ch of p.text.replace(/\t/g,'    ')){
        visit(key(ch,p.bold||offset<p.number.length));offset+=ch.length;
      }
    };
    for(const p of blocks)eachChar(p,k=>chars.add(k));
    let done=0;
    for(const k of chars){
      const ch=k.slice(1),{width,bits}=raster(ch,k[0]==='b',o);
      // A separate length-delimited stream avoids ambiguity with inline image delimiters.
      const mask=add(stream(bits,'/Type /XObject /Subtype /Image /Width 144 /Height 144 /ImageMask true /BitsPerComponent 1 /Decode [1 0]'));
      const proc=add(stream(bytes(`${width} 0 d0\nq 1285.714 0 0 1285.714 -107.143 -303.571 cm /g${mask} Do Q`)));
      if(done%240===0)fonts.push([]);
      const font=fonts.at(-1),g={ch,width,mask,proc,font:fonts.length,code:font.length+1};
      font.push(g);glyphs.set(k,g);done++;
      if(done%48===0){onProgress?.(Math.floor(done*90/chars.size));await new Promise(resolve=>setTimeout(resolve,0));}
    }
    const refs=fonts.map((font,i)=>{
      let map='/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Fadian'+i+' def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n';
      for(let j=0;j<font.length;j+=96){
        const part=font.slice(j,j+96);
        map+=part.length+' beginbfchar\n'+part.map(g=>'<'+hex[g.code]+'> <'+ucs(g.ch)+'>').join('\n')+'\nendbfchar\n';
      }
      const unicode=add(stream(bytes(map+'endcmap\nCMapName currentdict /CMap defineresource pop\nend end')));
      const join=fn=>font.map(fn).join(' ');
      const obj=`<< /Type /Font /Subtype /Type3 /Name /F${i+1} /FontBBox [-108 -304 1179 983] /FontMatrix [0.001 0 0 0.001 0 0] /FirstChar 1 /LastChar ${font.length} /Widths [${join(g=>g.width)}] /Encoding << /Type /Encoding /Differences [1 ${join(g=>'/c'+g.code)}] >> /CharProcs << ${join(g=>'/c'+g.code+' '+ref(g.proc))} >> /Resources << /XObject << ${join(g=>'/g'+g.mask+' '+ref(g.mask))} >> >> /ToUnicode ${ref(unicode)} >>`;
      return '/F'+(i+1)+' '+ref(add(obj));
    });
    objects[resources]='<< /Font << '+refs.join(' ')+' >> >>';
    const pt=n=>Number(n.toFixed(3));
    const length=(row,size)=>row.reduce((sum,g)=>sum+g.width,0)*size/1000;
    const draw=(row,x,y,size,extra=0)=>{
      if(!row.length)return '';
      // Insert justification space at word boundaries, never inside a Latin word.
      const gaps=new Set();
      if(extra>0)for(let i=0;i<row.length-1;i++){
        if(row[i].ch===' '||/[\u3000-\u9fff\uff00-\uffef]/u.test(row[i].ch+row[i+1].ch))gaps.add(i);
      }
      const adjust=gaps.size?pt(-extra*1000/size/gaps.size):0;
      let run='',font=0;
      for(let i=0;i<row.length;i++){
        const g=row[i];
        if(font!==g.font){run+=(font?'>] TJ ':'')+'/F'+g.font+' '+size+' Tf [<';font=g.font;}
        run+=hex[g.code];
        if(adjust&&gaps.has(i))run+='> '+adjust+' <';
      }
      return `BT 0 0 0 rg ${pt(x)} ${pt(y)} Td ${run}>] TJ ET\n`;
    };
    const lines=p=>{
      const items=[],rows=[],full=595-2*margin,em=p.size;
      eachChar(p,k=>items.push(glyphs.get(k)));
      const closing='，。；：、！？）」』】》〉…％,.!?;:)]”’',opening='（「『【《〈([“‘';
      const latin=g=>g&&/[A-Za-z0-9]/.test(g.ch);
      let from=0;
      do{
        const inset=from?0:p.indent*em,limit=full-inset;
        let end=from,width=0;
        while(end<items.length){
          const advance=items[end].width*em/1000;
          if(end>from&&width+advance>limit+0.001)break;
          width+=advance;end++;
        }
        if(end<items.length){
          if(latin(items[end])&&latin(items[end-1])){
            let word=end;while(word>from&&latin(items[word-1]))word--;
            if(word>from&&end-word<=Math.max(8,(end-from)/3))end=word;
          }
          while(end>from+1&&(closing.includes(items[end].ch)||opening.includes(items[end-1].ch)))end--;
        }
        const row=items.slice(from,end);
        while(row.at(-1)?.ch===' ')row.pop();
        from=end;while(items[from]?.ch===' ')from++;
        const used=length(row,em),extra=limit-used;
        const justify=!p.centered&&o.align==='both'&&from<items.length&&extra<limit*.32;
        rows.push({row,x:p.centered?(595-used)/2:margin+inset,extra:justify?Math.max(0,extra):0});
      }while(from<items.length);
      return rows;
    };
    let y=842-margin,ops='';
    const start=()=>{if(ops)pages.push(ops);y=842-margin;ops='1 1 1 rg 0 0 595 842 re f\n';};
    start();
    // Single spacing is one text line, including the font's ascenders and descenders.
    const lineHeight=p=>p.size*1.2*o.line;
    for(let i=0;i<blocks.length;i++){
      const p=blocks[i],rows=lines(p),line=lineHeight(p),next=blocks[i+1];
      const keepNext=p.keep&&next?next.before+lineHeight(next)+p.after:0;
      const need=line*(p.keep?rows.length:Math.min(2,rows.length))+keepNext;
      if(y-p.before-need<margin&&y<842-margin)start();
      if(y<842-margin)y-=p.before;
      for(let j=0;j<rows.length;j++){
        if(y-line<margin||(j>0&&rows.length-j===2&&y-2*line<margin))start();
        const {row,x,extra}=rows[j];
        ops+=draw(row,x,y-(line-p.size)/2-p.size*.84,p.size,extra);y-=line;
      }
      y-=p.after;
    }
    pages.push(ops);
    const children=pages.map((page,i)=>{
      const digits=o.pages?Array.from(String(i+1),ch=>glyphs.get(key(ch,false))):[];
      const contents=add(stream(bytes(page+draw(digits,(595-length(digits,10))/2,36,10))));
      return ref(add(`<< /Type /Page /Parent ${ref(tree)} /MediaBox [0 0 595 842] /Resources ${ref(resources)} /Contents ${ref(contents)} >>`));
    });
    objects[root]='<< /Type /Catalog /Pages '+ref(tree)+' /Lang (zh-CN) >>';
    objects[tree]='<< /Type /Pages /Count '+pages.length+' /Kids ['+children.join(' ')+'] >>';
    const file=[bytes('%PDF-1.4\n%âãÏÓ\n')];
    let offset=file[0].length,xref='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
    for(let i=1;i<objects.length;i++){
      const part=concat([i+' 0 obj\n',objects[i],'\nendobj\n']);
      xref+=String(offset).padStart(10,'0')+' 00000 n \n';file.push(part);offset+=part.length;
    }
    file.push(xref+'trailer\n<< /Size '+objects.length+' /Root '+ref(root)+' >>\nstartxref\n'+offset+'\n%%EOF\n');
    return concat(file);
  }
  function markdown(blocks){
    const prefix={title:'# ',year:'## ',heading:'### ',article:'#### ',question:'##### ',quote:'> '};
    return blocks.map(([style,value])=>(prefix[style]||'')+value).join('\n\n')+'\n';
  }
  return {word,pdf,markdown,options,normalize,fontStack};
})();
