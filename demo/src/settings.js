'use strict';
// Appearance, reading and export preferences are device settings, independent of the notebooks.
const SETTINGS_KEY='fadian-settings';
const APPEARANCES=[['auto','跟随系统'],['paper','温暖华政'],['light','日光华政'],['dark','暗夜华政'],['glass','清透'],['plain','素白']];
function normalizeDisplay(s){
  // Retired paper texture: keep a warm, opaque reading surface after upgrade.
  if(s.appearance==='parchment')s.appearance='paper';
  if(!APPEARANCES.some(([k])=>k===s.appearance))s.appearance='auto';
  if(typeof s.showChanges!=='boolean')s.showChanges=true;
  if(typeof s.tarot!=='boolean')s.tarot=false;
  if(!['focus','major'].includes(s.tarotSet))s.tarotSet='focus';
  s.exportFormat=StudyFiles.normalize(s.exportFormat);
  return s;
}
const LAW_SCALES=[[0.9,'小'],[1,'标准'],[1.15,'大'],[1.3,'特大']];
const deviceSettings=(()=>{
  const defaults={appearance:'auto',showChanges:true,lawScale:1,focusLarger:true,continuous:true,tarot:false,beginner:true,dailyLimit:5};
  let saved={};try{saved=JSON.parse(localStorage.getItem(SETTINGS_KEY)||'{}')||{};}catch{}
  const s=normalizeDisplay({...defaults,...saved});
  if(!LAW_SCALES.some(([k])=>k===s.lawScale))s.lawScale=1;
  return s;
})();
function saveDeviceSettings(){try{localStorage.setItem(SETTINGS_KEY,JSON.stringify(deviceSettings));}catch{}}
const darkQuery=window.matchMedia?.('(prefers-color-scheme: dark)');
function applyDeviceSettings(){
  const root=document.documentElement,a=deviceSettings.appearance,theme=a==='auto'?(darkQuery?.matches?'dark':'paper'):a==='light'?'':a;
  ui.changes=deviceSettings.showChanges;
  if(theme)root.dataset.theme=theme;else delete root.dataset.theme;
  root.classList.toggle('simple-reading',!!deviceSettings.beginner);
  root.style.setProperty('--law-scale',String(deviceSettings.lawScale));
  root.classList.toggle('focus-large',!!deviceSettings.focusLarger);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',getComputedStyle(root).getPropertyValue('--bg').trim()||'#faf8f0');
}
darkQuery?.addEventListener?.('change',()=>{if(deviceSettings.appearance==='auto')applyDeviceSettings();});

function choiceGroup(name,options,current,action){return `<div class="segmented settings-choices" role="radiogroup" aria-label="${name}">${options.map(([value,text,title])=>`<button role="radio" data-action="${action}" data-value="${esc(value)}" class="${String(current)===String(value)?'active':''}" aria-checked="${String(current)===String(value)}" ${title?`title="${esc(title)}"`:''}>${action==='set-appearance'?`<span class="theme-swatch ${value}" aria-hidden="true"></span>`:''}${esc(text)}</button>`).join('')}</div>`;}
function switchRow(key,title,hint){return `<label class="settings-switch"><span><strong>${title}</strong><small>${hint}</small></span><input type="checkbox" role="switch" data-device-setting="${key}" ${deviceSettings[key]?'checked':''}></label>`;}
function editionName(){return SHELL?.edition||serviceFreeEdition()||(service.connected?'PC&Mac 通用版（本机服务）':'PC&Mac 通用版（直接打开）');}
const SHORTCUTS=[['← →','法条精读中翻到上一条、下一条'],['\\','进入或退出专注模式（电脑）'],['Esc','取消所选字句'],['⌘ + / ⌘ − / ⌘ 0','放大、缩小、恢复整个页面（Windows 用 Ctrl）'],['⌘ + 数字','Mac 教师版中按“法典”菜单所列快捷键切换法典']];
function renderPrefs(){return settingsDesk();}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action]');if(!el)return;
  const v=el.dataset.value;
  switch(el.dataset.action){
    case 'set-tarot-set':if(!['focus','major'].includes(v))return;deviceSettings.tarotSet=v;break;
    case 'set-limit':deviceSettings.dailyLimit=Number(v);break;
    case 'set-appearance':if(!APPEARANCES.some(([k])=>k===v))return;deviceSettings.appearance=v;break;
    case 'set-law-scale':deviceSettings.lawScale=Number(v);break;
    case 'set-cite-format':try{localStorage.setItem(KEY+'-cite',v);}catch{}render();return;
    default:return;
  }
  saveDeviceSettings();applyDeviceSettings();render();
});
document.addEventListener('change',event=>{
  const key=event.target.dataset?.deviceSetting;if(!key)return;
  deviceSettings[key]=event.target.checked;saveDeviceSettings();applyDeviceSettings();if(key==='beginner'||key==='showChanges'||key==='tarot')render();
});
// The focus button in 设置 changes its label with the mode.
document.addEventListener('click',event=>{if(event.target.closest('[data-action="focus"]')&&ui.view==='prefs')setTimeout(render,0);});
applyDeviceSettings();

// ---------- 切换法典: every data pack of this edition, from the sidebar, 更多 or 设置 ----------
// The Mac app switches in its own window (FadianShell.switchCodex); the web version and pages opened
// directly go to the other code's page. With the local service, each code has its own service and port,
// started by its own launcher, so the page names that launcher instead of opening the wrong service.
function showCodeMenu(){
  const codes=DATA.codes||[];
  showModal('切换法典',`<div class="book-actions"><button class="btn primary" data-action="add-personal">${icon('plus')}添加法典</button><button class="text-btn" data-action="shelf-prefs">管理与备份</button></div><div class="code-menu">${codes.map(c=>`<button class="code-choice ${c.id===CODEX.id?'active':''}" data-action="switch-code" data-id="${esc(c.id)}" ${c.id===CODEX.id?'aria-current="true"':''}><strong>${esc(c.short)}</strong><small>${esc(c.fullName)}${c.personal?' · 自建 '+c.year:''}</small>${c.id===CODEX.id?'<span class="pill">当前</span>':''}</button>`).join('')}</div><p class="note-source">每部法典的笔记分开保存，切换不会混在一起。</p>`);
}
document.addEventListener('click',event=>{
  const el=event.target.closest('[data-action="code-menu"],[data-action="switch-code"]');if(!el)return;
  if(el.dataset.action==='code-menu'){showCodeMenu();return;}
  const code=(DATA.codes||[]).find(c=>c.id===el.dataset.id);if(!code||code.id===CODEX.id){closeModal();return;}
  if(code.personal){PersonalCodes.open(code.id);return;}
  if(CODEX.personal&&code.id===originalBook.codex.id){PersonalCodes.open(null);return;}
  if(SHELL?.switchCodex){closeModal();SHELL.switchCodex(code.name);return;}
  if(service.connected&&!SHELL){toast(`${code.short}有自己的本机服务：请双击项目文件夹中的「${code.webFolder===''?'打开法典笔记':DATA.edition.name==='debug'?`打开${code.short}笔记`:`打开法典笔记-${code.short}`}」启动文件。`);return;}
  location.href=codeHref(code);
});
// In the apps (Windows, Mac, Android) every code opens in the same window; reopening the app goes back
// to the code used last. The teacher's Mac app remembers this itself.
if(!CODEX.personal&&!new URL(location.href).searchParams.has('law')&&SHELL&&(!SHELL.localService||nativeAI)&&(DATA.codes||[]).length>1){
  try{
    const first=!sessionStorage.getItem('fadian-opened'),last=(DATA.codes||[]).find(c=>c.id===localStorage.getItem('fadian-last-code'));
    sessionStorage.setItem('fadian-opened','1');
    if(first&&last&&last.id!==CODEX.id)location.replace(codeHref(last));else localStorage.setItem('fadian-last-code',CODEX.id);
  }catch{}
}
