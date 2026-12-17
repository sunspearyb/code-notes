// Run with Node, Playwright and a directory containing the extracted APK assets.
// The browser tests simulate only the Android bridge. Exercise Java and upgrades on a device as well.
const assert=require('node:assert/strict')
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path')
const folder=path.resolve(process.argv[2]||'assets')
;(async()=>{
 const br=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true})
 try{
   const out={},host='https://appassets.androidplatform.net/',errors=[]
   async function open(filename='法典笔记.html') {
    const context=await br.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block',locale:'zh-CN'})
    await context.addInitScript(()=>{
      window.FadianAndroid={saveText(){return ''},saveBytes(){return ''},shareText(text){window.share=text},copyText(){}}
      let running=false
      window.FadianMobile={
        load:key=>localStorage.getItem('assistant/'+key),
        store(key,value){localStorage.setItem('assistant/'+key,value);return true},
        start(){running=true;return 'example'},stop(){running=false},active(){return running},
        reply(id,value){window.rpcResult=JSON.parse(value)},configure(){return true},
        request(id,kind,body){
          window.requests.push({kind,payload:JSON.parse(body)})
          const response=kind==='model'?{choices:[{message:{content:JSON.stringify({notes:[{text:'测试检索建议',excerpt:'这里是一段摘要'}]})}}]}:
            {data:{webPages:{value:[{url:'https://example.org/law',name:'测试资料',summary:'这里是一段摘要'}]}}}
          window.fadianMobileResult(id,true,JSON.stringify(response))
        }
      }
      window.requests=[]
    })
    const page=await context.newPage()
    page.on('pageerror',e=>errors.push(String(e)))
    await context.route('**/*',route=>{
      const url=route.request().url()
      if(!url.startsWith(host))return route.abort()
      const name=url.slice(host.length)
      if(name==='index.html')return route.fulfill({path:path.join(folder,filename),contentType:'text/html;charset=UTF-8'})
      if(['pdf.min.mjs','pdf.worker.min.mjs'].includes(name))
        return route.fulfill({path:path.join(folder,name),contentType:'application/javascript'})
      return route.abort()
    })
    await page.goto(host+'index.html',{waitUntil:'load'})
    await page.waitForFunction(()=>typeof M!=='undefined'&&typeof mobileAssistant==='object'&&!!mobileAssistant,undefined,{timeout:5000})
    return page
   }
   const cyber=await open('法典笔记-cyber-law.html')
   out.search=await cyber.evaluate(()=>{
    state.current='cs13'
    const matches={}
    for (const branch of ['personal-information','data-security']){
     ui.outlineScope='node:'+branch
     const el=document.createElement('section');document.body.appendChild(el);el.innerHTML=outlineToc()
     const box=el.querySelector('[data-toc-filter]'),set=matches[branch]={}
     for(const term of ['13','十三','第十三条','１３','个保法第十三条']){
       box.value=term;box.dispatchEvent(new Event('input',{bubbles:true}))
       const hits=[...el.querySelectorAll('.toc-entry:not([hidden])')].map(x=>x.dataset.unit)
       ui.search=term
       const search=document.createElement('div');search.innerHTML=renderSearch()
       const global=[...search.querySelectorAll('button.result-card[data-unit]')].map(x=>x.dataset.unit)
       set[term]={hits,global,popup:tocMatches(term).map(x=>x.id)}
     }
     el.remove()
    }
    return matches
   })

   const main=await open(),other=await open()
   out.ui=await main.evaluate(()=>{
     ui.outlineSelect=true;ui.outlineScope='all'
     const holder=document.createElement('div');holder.innerHTML=renderOutline()
     const names=[...holder.querySelectorAll('#outline-a35 input[type=checkbox]')].map(el=>el.getAttribute('aria-label')||el.labels?.[0].textContent.trim().slice(0,55))
     return {names,aiEntries:document.querySelectorAll('[data-view=ai]').length,local:typeof localFiles?.importAll}
   })
   async function upload(page){
    return await page.evaluate(async()=>{
     const f=await localFiles.add(new File(['同一份测试材料。'],'验收材料.txt',{type:'text/plain'}))
     return (await localFiles.exportAll()).find(x=>x.id===f.id)
    })
   }
   const a=await upload(main),b=await upload(other)
   if(!a||!b||a.id===b.id||!a.sha256||a.sha256!==b.sha256)throw Error('fixture')
   out.file=await main.evaluate(async([a,b])=>{
      const added=await localFiles.importAll([b]),second=await localFiles.importAll([b])
      async function read(id){try{return new TextDecoder().decode((await localFiles.get(id)).data)}catch(e){return e.message}}
      return {added,second,files:(await localFiles.list()).length,original:await read(a.id),restored:await read(b.id)}
   },[a,b])
   const criminal=await open('法典笔记-criminal-law.html')
   out.criminal=await criminal.evaluate(()=>({gist:M.subtitle(state,'xs1'),official:!!officialGist('xs1'),body:ver(M.get('xs1')).paragraphs}))
   for(const [branch,set] of Object.entries(out.search)){
     for (const [term,match] of Object.entries(set)){
       const named=term.startsWith('个保法'),pi=branch==='personal-information'
       const expected=named?['pi13']:['cs13','ds13','pi13']
       assert.deepEqual(match.hits,pi?['pi13']:named?[]:['ds13'])
       assert.deepEqual(match.global,expected)
       assert.deepEqual(match.popup,expected)
     }
   }
   assert.deepEqual(out.ui.names,['选择第三十五条全文','选择第三十五条正文第一段'])
   assert.deepEqual(out.file,{added:1,second:0,files:2,original:'同一份测试材料。',restored:'同一份测试材料。'})
   assert.deepEqual(out.criminal,{gist:'立法目的与依据',official:false,body:['为了惩罚犯罪，保护人民，根据宪法，结合我国同犯罪作斗争的具体经验及实际情况，制定本法。']})
   console.log('PASS scopes, article matching, attachment IDs, subtitles and accessible labels')
   for(const pack of ['civil-code','legislation-law']){
     const p=await open('法典笔记-'+pack+'.html')
     assert.equal(await p.evaluate(()=>{ui.view='ai';render();return !!document.querySelector('[data-mobile="draft"]')}),true)
     await p.context().close()
   }
   if(process.argv[3]){
     const result=await main.evaluate(async input=>{
       const meta=await localFiles.add(new File([Uint8Array.from(atob(input),ch=>ch.charCodeAt(0))],'QA.pdf',{type:'application/pdf'}))
       return [meta.extraction,meta.text]
     },fs.readFileSync(process.argv[3],'base64'))
     assert.match(result[1],/AndroidPDF33/,result[0])
     console.log('PASS PDF text')
   }
   const checks=await main.evaluate(async()=>{
     const ok=[]
     function check(test,label){if(!test)throw Error(label+' '+JSON.stringify(window.rpcResult).slice(0,220));ok.push(label)}
     const el=s=>document.querySelector(s)
     async function call(name,args){
       await window.fadianMobileRpc('1',JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}}))
       return JSON.parse(window.rpcResult.result.content[0].text)
     }
     state.current='a33';ui.view='ai';render()
     const access=level=>el('input[name=mobile-access][value='+level+']').click()
     const act=name=>el('[data-mobile="'+name+'"]').click()
     const args={ref:'33',year:2018}
     check((await call('read_article',args)).error.includes('保险箱'),'vault')
     access('read')
     check((await call('article_notes',args)).error.includes('尚未允许'),'opt in')
     const detail={...args,title:'测试',text:'提交的建议',sourceText:'仅供测试',excerpt:'测试'}
     check((await call('propose_note',detail)).error.includes('只读'),'read only')
     access('collab');el('#mobile-notes').click()
     check((await call('propose_note',detail)).added===1&&(await call('propose_note',detail)).added===0,'duplicate')
     check(!state.notes.length,'no direct writes')
     const link={...detail,refs:['33','34'],text:'测试关联'}
     delete link.ref
     check((await call('propose_link',link)).added===1,'propose link')
     const suggestion=service.proposals.find(p=>p.proposalKind==='link')
     reviewProposal(suggestion.id)
     const f=el('#relation-proposal-form')
     f.querySelector('input[name=verified]').checked=true
     f.requestSubmit()
     await new Promise(r=>setTimeout(r,160))
     check(state.links.some(l=>l.agentProposalId===suggestion.id)&&mobileAssistant.saved(suggestion.id),'link approved')
     check((await call('article_context',args)).result.linksByReader.length===1,'context link')
     const pending=service.proposals.find(p=>p.status==='pending'&&p.proposalKind==='note')
     reviewProposal(pending.id)
     const review=el('#relation-proposal-form')
     review.querySelector('input[name=verified]').checked=true
     const write=Storage.prototype.setItem
     Storage.prototype.setItem=function(key,value){
       if(key===KEY)throw Error('disk full')
       return write.call(this,key,value)
     }
     try{
       review.requestSubmit()
       await new Promise(r=>setTimeout(r,100))
       check(!mobileAssistant.saved(pending.id)&&service.proposals.some(p=>p.id===pending.id&&p.status==='pending'),'pending on save failure')
     }finally{Storage.prototype.setItem=write}
     review.requestSubmit()
     await new Promise(r=>setTimeout(r,180))
     check(mobileAssistant.saved(pending.id)&&state.notes.filter(n=>n.ai?.proposalId===pending.id).length===1,'save retry')
     const n=state.notes.find(n=>n.ai?.proposalId===pending.id)
     n.private=true
     check(!(await call('article_notes',args)).result.notes.length&&!JSON.stringify(await call('article_materials',args)).includes(n.text),'private note and derived records')
     ui.view='ai';render()
     act('draft');el('#mobile-draft').requestSubmit();act('share')
     check(window.share.includes('一律平等'),'preview')
     act('paste')
     const reply=el('#mobile-response')
     reply.elements.mode.value='text';reply.elements.answer.value='普通回复';reply.elements.excerpt.value='不实摘录'
     reply.requestSubmit()
     check(modal.open&&service.proposals.every(p=>p.text!=='普通回复'),'excerpt guard')
     reply.elements.excerpt.value='一律平等';reply.requestSubmit()
     check(service.proposals.some(p=>p.text==='普通回复'),'plain text')
     ui.view='ai';render();act('settings')
     const s=el('#mobile-settings'),form=s.elements
     form.base.value='http://example.org';form.model.value='qa'
     form.apiKey.value='temporary-model-test'
     form.searchKey.value='temporary-search-test'
     form.auto.checked=true
     s.requestSubmit()
     check(modal.open,'block HTTP')
     form.base.value='https://example.org/v1';s.requestSubmit()
     check(!JSON.stringify(localStorage).includes('temporary-'),'no keys stored')
     act('search')
     await new Promise(r=>setTimeout(r,400))
     check(window.requests.map(r=>r.kind).join()==='search,model'&&service.proposals.some(p=>p.text==='测试检索建议'),'search and analyze')
     act('search')
     await new Promise(r=>setTimeout(r,400))
     check(window.requests.length===3,'no duplicate analysis')
     act('start');closeModal();access('vault')
     check(!FadianMobile.active(),'stop on lock')
     return ok
   })
   console.log('PASS',checks.join(', '))
   await main.reload()
   assert.ok(await main.evaluate(()=>service.proposals.some(p=>p.status==='pending'&&p.text==='普通回复')&&state.links.length===1))
   assert.deepEqual(errors,[])
   console.log('PASS reload, no browser errors')
 }finally{await br.close()}
})().catch(e=>{console.error(e.stack);process.exitCode=1})
