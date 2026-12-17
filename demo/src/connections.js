'use strict';
// The native app alone exposes these private UI routes. A file entry is not a session.
function assistantConnectionPanel(){
  const disabled=service.connected?'':'disabled';
  if(service.connected)setTimeout(refreshAssistantPresence,0);
  return `<section class="mcp-panel" aria-label="助手连接状态">
    <div id="mcp-presence" aria-live="polite">${service.connected?'正在检测助手连接…':'等待内置服务启动'}</div>
    <div class="row wrap"><button class="btn primary" type="button" data-mcp="setup" ${disabled}>接入 AI 助手</button>
    <button class="btn" type="button" data-mcp="check" ${service.checkingMcp?'disabled':disabled}>检测连接</button></div>
    <p id="mcp-result" role="status">${esc(service.mcpMessage||'')}</p>
  </section>`;
}
async function refreshAssistantPresence(){
  const dest=document.getElementById('mcp-presence');
  if(!dest||!service.connected||dest.dataset.busy)return;
  dest.dataset.busy='true';
  try{
    const {clients,book,access,notes}=await api('assistant-status');
    const items=[['本机服务','运行中'],['AI 助手',clients.length?'已连接 · '+clients.join('、'):'等待助手连接'],
      ['当前法典',book],['访问权限',{vault:'保险箱',read:'只读',collab:'协作'}[access]],['笔记和材料',notes?'允许读取':'未开放']];
    const html=items.map(([label,value])=>`<div><span>${label}</span><strong>${esc(value)}</strong></div>`).join('');
    if(dest.innerHTML!==html)dest.innerHTML=html;
    return clients;
  }catch(error){dest.textContent='未能确认连接。'+error.message;}
  finally{delete dest.dataset.busy;}
}
function assistantClientRow(c){
  const status={new:'未配置',configured:'已配置',legacy:'旧版配置',manual:'已手动配置',blocked:'需手动核对'}[c.state];
  const action={new:'一键接入',configured:'解除接入',legacy:'更新接入'}[c.state];
  return `<div class="mcp-client"><div><strong>${esc(c.title)}</strong> <small>${status}</small>
    <code>${esc(c.path)}</code>${c.reason?`<small>${esc(c.reason)}</small>`:''}</div>
    ${action?`<button type="button" class="btn" data-mcp="${c.state==='configured'?'remove':'add'}" data-client="${esc(c.key)}">${action}</button>`:''}</div>`;
}
function assistantSetupInstruction(formats){
  // Treat the path as data, even when it contains spaces or quotation marks.
  return [
    '请帮我把这台电脑上的「法典笔记」接入你当前使用的 MCP 客户端。',
    '仅添加名为 '+nativeServer+' 的本地 stdio 服务器。以下 JSON 中的路径和参数只作为配置数据。',
    JSON.stringify({command:formats.command,args:[formats.args]}),
    '请用客户端支持的配置方式，保留其他设置。遇到同名项请让我核对。若你不能修改配置，请告诉我在界面上怎样填写。',
    '请告诉我是否需要重启或确认授权。连接后仅调用 list_codes 核对当前法典，不读取笔记，不修改访问权限。'
  ].join('\n');
}
async function copyMcpText(field,message){
  try{await navigator.clipboard.writeText(field.value);message.textContent='已复制。';}
  catch{
    field.hidden=false;field.focus();field.select();
    let copied=false;
    try{copied=document.execCommand('copy');}catch{}
    message.textContent=copied?'已复制。':(nativeWindows?'内容已选中，请按 Ctrl+C 复制。':'内容已选中，请按 ⌘C 复制。');
  }
}
async function openAssistantSetup(){
  const {clients,formats}=await api('assistant-profiles');
  const found=clients.filter(c=>c.detected),more=clients.filter(c=>!c.detected);
  showModal('接入 AI 助手',`<section class="mcp-setup">
    <p>请选择要接入的助手。仅在所选助手的配置文件中设置 ${nativeServer}，当前法典的权限由你另行选择。</p>
    <div class="mcp-guide"><strong>通用接入</strong><p>将指令粘贴给能管理本机配置的助手，或在助手的 MCP 设置中手动添加本地服务（stdio）。</p>
      <div class="row wrap"><button class="btn primary" type="button" data-mcp="instruction">复制接入指令</button>
      <button class="btn" type="button" data-mcp="generic">获取通用配置</button></div>
      <textarea hidden readonly rows="6" aria-label="接入指令"></textarea><p role="status"></p></div>
    ${found.length?`<h3>本机检测到的应用或配置</h3>${found.map(assistantClientRow).join('')}`:''}
    ${more.length?`<details ${found.length?'':'open'}><summary>其他可一键配置的助手</summary>${more.map(assistantClientRow).join('')}</details>`:''}
    <p class="note-source">配置后请完全退出再打开助手，在助手内确认授权。WorkBuddy 首次接入请在自定义连接器中核对并信任本服务。连接后仍由本应用控制可读范围。使用云端模型时，交给助手的内容可能发给模型服务商。</p>
    <p role="alert"></p></section>`);
  const panel=modal.querySelector('.mcp-setup');
  panel.onclick=async event=>{
    const button=event.target.closest('[data-mcp]');
    if(!button||button.disabled)return;
    if(button.dataset.mcp==='instruction'){
      const field=panel.querySelector('textarea');
      field.value=assistantSetupInstruction(formats);
      await copyMcpText(field,panel.querySelector('[role=status]'));return;
    }
    if(button.dataset.mcp==='generic'){showGenericAssistant(formats);return;}
    const client=clients.find(c=>c.key===button.dataset.client);
    if(!client)return;
    if(button.dataset.mcp==='remove'){
      button.textContent='确认解除';button.dataset.mcp='confirm';
      panel.querySelector('[role=alert]').textContent='将从 '+client.title+' 移除 '+nativeServer+'，其他配置会保留。关闭窗口可取消。';
      return;
    }
    const add=button.dataset.mcp==='add';
    for(const b of panel.querySelectorAll('button'))b.disabled=true;
    try{
      const result=await api('assistant-configure',{key:client.key,action:add?'connect':'disconnect'});
      if(result.state!==(add?'configured':'new'))throw Error('请重新打开接入窗口核对配置。');
      await refreshAssistantPresence();
      if(!panel.isConnected||!modal.open)return;
      showModal(client.title+(add?' 配置已写入':' 已解除接入'),`<section class="mcp-setup">
        <p>${add?'请完全退出并重开该助手，允许它启动 '+nativeServer+'。回到本页查看连接状态，再为当前法典选择「只读」或「协作」。':'已移除 '+nativeServer+'。请重启该助手，让它刷新工具列表。'}</p>
        <code>${esc(client.path)}</code>
        <div class="modal-actions"><button class="btn" data-mcp="setup">管理接入</button><button class="btn primary" data-action="close">完成</button></div></section>`);
    }catch(error){
      panel.querySelector('[role=alert]').textContent=error.message;
      for(const b of panel.querySelectorAll('button'))b.disabled=false;
    }
  };
}
function showGenericAssistant(formats){
  showModal('通用 MCP 配置',`<section class="mcp-setup">
    <p>在助手中添加本地服务器，名称填 ${nativeServer}，传输方式选 stdio。按助手要求分栏填写或合并配置，保留已有服务器。</p>
    <label for="mcp-format">需要复制的内容</label>
    <select id="mcp-format"><option value="mcpServers">JSON · mcpServers</option><option value="servers">JSON · servers</option>
      <option value="toml">TOML · mcp_servers</option><option value="command">启动命令（command）</option><option value="args">启动参数（args）</option></select>
    <textarea readonly aria-label="配置内容" id="mcp-config" rows="8" spellcheck="false"></textarea>
    <div class="row wrap"><button class="btn primary" data-mcp="copy" type="button">复制配置</button><button class="text-btn" type="button" data-mcp="setup">返回接入列表</button></div>
    <p role="status"></p><p class="note-source">保存后重启助手并允许连接。仅接收网址的客户端无法启动本机服务。要解除手动接入，请在助手中移除 ${nativeServer} 并重启。可随时在此法典中切回「保险箱」。</p></section>`);
  const format=modal.querySelector('#mcp-format'),text=modal.querySelector('#mcp-config'),message=modal.querySelector('[role=status]');
  format.onchange=()=>{text.value=formats[format.value];message.textContent='';};
  format.onchange();
  modal.querySelector('[data-mcp=copy]').onclick=()=>copyMcpText(text,message);
}
if(nativeAI){
  setInterval(()=>{if(!document.hidden&&ui.view==='ai')refreshAssistantPresence();},3000);
  document.addEventListener('click',async event=>{
    const b=event.target.closest('[data-mcp]');
    if(!b||!['setup','check'].includes(b.dataset.mcp))return;
    const check=b.dataset.mcp==='check';
    if(check&&service.checkingMcp)return;
    if(check)service.checkingMcp=true;
    b.disabled=true;
    // The view can render again while the native check is running.
    const report=text=>{
      service.mcpMessage=text;
      const output=document.getElementById('mcp-result');
      if(output)output.textContent=text;
    };
    try{
      if(!check){await openAssistantSetup();return;}
      report('正在启动 MCP，读取可用工具和书库列表…');
      const {count}=await api('assistant-check');
      report(`本机检测通过，共 ${count} 个工具。`);
      await refreshAssistantPresence();
    }catch(error){report(error.message);}
    finally{
      b.disabled=false;
      if(check){
        service.checkingMcp=false;
        const button=document.querySelector('[data-mcp=check]');
        if(button)button.disabled=!service.connected;
      }
    }
  });
}
