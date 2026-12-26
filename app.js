const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const roleLabel={T:'タンク',H:'ヒラ',D:'火力'}
const badge=r=>'<span class="role '+r+'" title="'+(roleLabel[r]||r)+'">'+r+'</span>', empty=s=>'<div class="empty t-sm">'+s+'</div>'
const formatTime=s=>{
 if(!s)return ''
 if(/秒$/.test(s))return s
 try{let d=new Date(s);if(!isNaN(d))return d.toLocaleTimeString('ja-JP',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}catch{}
 return s
}
let list=[],logs=[],session=Date.now(),approved=false,output='',run=false,generation=0,editingIndex=null,pickedRoles=new Set(),rosterExpanded=false

const DEFAULT_SETTINGS={brandName:'コイン亭',brandSub:'ギルチャ編成ツール',copyHeader:false,largeText:false}
let settings={...DEFAULT_SETTINGS}
try{
 let saved=JSON.parse(localStorage.getItem('cointei-settings')||'null')
 if(saved&&typeof saved==='object')settings={...DEFAULT_SETTINGS,...saved}
}catch{}
function saveSettings(){try{localStorage.setItem('cointei-settings',JSON.stringify(settings))}catch{}}

function setStatus(text,tone='idle'){
 $('statusText').textContent=text
 $('status').className='status-pill t-xs'+(tone==='running'?' status-running':tone==='ready'?' status-ready':'')
}

function setMode(isOcr,persist=true){
 document.body.classList.toggle('is-ocr',isOcr)
 $('workspace').classList.toggle('mode-ocr',isOcr)
 $('ocrColumn').classList.toggle('hidden',!isOcr)
 $('modeManualBtn').classList.toggle('active',!isOcr)
 $('modeOcrBtn').classList.toggle('active',isOcr)
 if(persist)try{localStorage.setItem('cointei-mode',isOcr?'ocr':'manual')}catch{}
 if(isOcr&&typeof draw==='function')draw()
 requestAnimationFrame(updateAllScrollCues)
}
$('modeManualBtn').onclick=()=>setMode(false)
$('modeOcrBtn').onclick=()=>setMode(true)

function applySettings(){
 let name=settings.brandName.trim(),sub=settings.brandSub.trim()
 let mainText=name||sub||'ギルチャ編成ツール',subText=name?sub:''
 $('brandTitle').textContent=mainText
 $('brandSub').textContent=subText
 $('brandSub').classList.toggle('hidden',!subText)
 $('helpTitle').textContent=mainText+' かんたん説明書'
 document.title=subText?mainText+'｜'+subText:mainText
 document.body.classList.toggle('text-large',!!settings.largeText)
 $('fontToggleBtn').textContent=settings.largeText?'文字：大きめ':'文字：標準'
 $('fontToggleBtn').classList.toggle('btn-active',!!settings.largeText)
 if(list.length||logs.length)plan()
 requestAnimationFrame(updateAllScrollCues)
}
$('fontToggleBtn').onclick=()=>{settings.largeText=!settings.largeText;saveSettings();applySettings()}
$('helpBtn').onclick=()=>$('helpDialog').showModal()
$('closeHelpBtn').onclick=()=>$('helpDialog').close()
$('helpDialog').addEventListener('click',e=>{if(e.target===$('helpDialog'))$('helpDialog').close()})

$('settingsBtn').onclick=()=>{
 $('settingBrandName').value=settings.brandName
 $('settingBrandSub').value=settings.brandSub
 $('settingCopyHeader').checked=!!settings.copyHeader
 $('settingsDialog').showModal()
 $('settingBrandName').focus()
}
$('closeSettingsBtn').onclick=()=>$('settingsDialog').close()
$('settingsDialog').addEventListener('click',e=>{if(e.target===$('settingsDialog'))$('settingsDialog').close()})
$('settingBrandName').addEventListener('input',()=>{settings.brandName=$('settingBrandName').value;saveSettings();applySettings()})
$('settingBrandSub').addEventListener('input',()=>{settings.brandSub=$('settingBrandSub').value;saveSettings();applySettings()})
$('settingCopyHeader').addEventListener('change',()=>{settings.copyHeader=$('settingCopyHeader').checked;saveSettings();applySettings()})
$('resetSettingsBtn').onclick=()=>{
 Object.assign(settings,{brandName:DEFAULT_SETTINGS.brandName,brandSub:DEFAULT_SETTINGS.brandSub,copyHeader:DEFAULT_SETTINGS.copyHeader})
 $('settingBrandName').value=settings.brandName
 $('settingBrandSub').value=settings.brandSub
 $('settingCopyHeader').checked=settings.copyHeader
 saveSettings();applySettings()
}
$('settingsForm').onsubmit=e=>{
 e.preventDefault()
 settings.brandName=$('settingBrandName').value
 settings.brandSub=$('settingBrandSub').value
 settings.copyHeader=$('settingCopyHeader').checked
 saveSettings();applySettings();$('settingsDialog').close()
}

function syncRoleButtons(){
 let p=parse($('msg').value)
 pickedRoles=new Set(p.intent==='参加'?p.roles.split(''):[])
 document.querySelectorAll('[data-pick]').forEach(btn=>btn.setAttribute('aria-pressed',pickedRoles.has(btn.dataset.pick)?'true':'false'))
}
document.querySelectorAll('[data-pick]').forEach(btn=>{
 btn.onclick=()=>{
  let r=btn.dataset.pick
  if(pickedRoles.has(r))pickedRoles.delete(r);else pickedRoles.add(r)
  $('msg').value=['T','H','D'].filter(x=>pickedRoles.has(x)).join('/')
  document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed',pickedRoles.has(b.dataset.pick)?'true':'false'))
 }
})
$('msg').addEventListener('input',syncRoleButtons)

function updateScrollCue(box){
 let wrap=box.closest('[data-scroll-wrap]');if(!wrap)return
 let moreBtn=document.querySelector('[data-scroll-more="'+box.id+'"]')
 let over=box.scrollHeight-box.clientHeight>6
 let canUp=over&&box.scrollTop>6
 let canDown=over&&box.scrollTop+box.clientHeight<box.scrollHeight-6
 wrap.classList.toggle('can-scroll-up',canUp)
 wrap.classList.toggle('can-scroll-down',canDown)
 if(moreBtn)moreBtn.classList.toggle('hidden',!canDown)
}
function updateAllScrollCues(){document.querySelectorAll('.scroll-box').forEach(updateScrollCue)}
document.querySelectorAll('.scroll-box').forEach(box=>box.addEventListener('scroll',()=>updateScrollCue(box),{passive:true}))
document.querySelectorAll('[data-scroll-more]').forEach(btn=>{
 btn.onclick=()=>{
  let box=$(btn.dataset.scrollMore);if(!box)return
  box.scrollBy({top:Math.max(180,box.clientHeight*.7),behavior:'smooth'})
 }
})
window.addEventListener('resize',updateAllScrollCues)
document.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>requestAnimationFrame(updateAllScrollCues)))
$('toggleRosterExpand').onclick=()=>{
 rosterExpanded=!rosterExpanded
 $('roster').classList.toggle('is-expanded',rosterExpanded)
 $('toggleRosterExpand').textContent=rosterExpanded?'枠内に収める':'すべて表示'
 $('toggleRosterExpand').classList.toggle('btn-active',rosterExpanded)
 requestAnimationFrame(updateAllScrollCues)
}

function event(name,text,source='手入力',extra={}){
 let p=parse(text),e={eventId:logs.length+1,sessionId:session,observedAt:new Date().toISOString(),source,name,text,...p,...extra}
 e.pending=source==='OCR'||!name||['要確認','役割未定'].includes(p.intent)
 logs.push(e)
 if(!e.pending)update(list,name,p)
 approved=false
}
function render(){
 $('metrics').innerHTML=[[list.length,'人 参加'],[Math.floor(list.length/5),'チーム成立'],[list.length%5,'人 待機']].map(([n,s])=>'<div class="metric-item"><span class="metric-num">'+n+'</span><span class="metric-label t-xs">'+s+'</span></div>').join('')
 $('rosterCount').textContent=list.length+'人'
 $('roster').innerHTML=list.map((p,i)=>{
  if(editingIndex===i){
   let roleText=p.pref?p.pref+'優先、'+p.roles.replace(p.pref,'')+'も可':p.roles.split('').join('/')
   return '<div class="entry" data-edit-row="'+i+'"><div class="inline-edit"><div class="inline-edit-grid"><input class="inp t-sm" data-edit-name value="'+esc(p.name)+'" placeholder="キャラ名"><input class="inp t-sm" data-edit-roles value="'+esc(roleText)+'" placeholder="例：D/H"></div><div class="inline-edit-foot"><span class="t-xs" style="color:#64748b">例：T、D/H、D優先、Hも可</span><div style="display:flex;gap:6px"><button type="button" class="btn btn-primary btn-sm t-xs" data-save-edit="'+i+'">保存</button><button type="button" class="btn btn-sm t-xs" data-cancel-edit>キャンセル</button></div></div></div></div>'
  }
  return '<div class="entry roster-row"><span class="roster-idx t-xs">'+(i+1)+'</span><b class="roster-name">'+esc(p.name)+'</b><span class="roster-roles">'+[...p.roles].map(badge).join('')+(p.pref?'<span class="pref-tag">'+p.pref+'優先</span>':'')+'</span><div class="roster-ctrl"><select title="役割固定" aria-label="'+esc(p.name)+'の役割固定" class="sel t-xs" data-lock="'+i+'">'+['','T','H','D'].map(r=>'<option value="'+r+'" '+(p.lock===r?'selected':'')+'>'+(r?r+' 固定':'自動')+'</option>').join('')+'</select><button type="button" class="btn btn-sm t-xs" data-edit="'+i+'">編集</button><button type="button" class="btn btn-sm btn-ghost-danger t-xs" data-del="'+i+'">除外</button></div></div>'
 }).join('')||empty('まだ参加者が登録されていません。<br>上のフォームから追加するか、「サンプル再生」で試せます。')
 $('logCount').textContent=logs.length+'件'
 $('log').innerHTML=logs.slice(-120).reverse().map(e=>'<div class="entry t-xs"><div class="log-meta"><span>'+esc(e.source)+' ・ '+esc(e.intent)+(e.pending?'（未反映）':e.resolution?'（'+esc(e.resolution)+'）':'')+'</span><span>'+esc(formatTime(e.observedAt))+'</span></div><div><b style="margin-right:6px">'+esc(e.name)+'</b>'+esc(e.text)+'</div></div>').join('')||empty('発言がここに表示されます')
 let pending=logs.filter(e=>e.pending)
 $('count').textContent=pending.length
 $('reviewCard').classList.toggle('hidden',!pending.length)
 const review=$('review')
 for(let el of [...review.children])if(!logs[el.dataset.i]?.pending)el.remove()
 for(let e of pending){
  let i=e.eventId-1
  if(review.querySelector('[data-i="'+i+'"]'))continue
  let tags=[e.intent]
  if(e.confidence!=null)tags.push('OCR '+e.confidence)
  if(e.clipped)tags.push('端切れ')
  if(e.uncertain)tags.push('重複候補')
  review.insertAdjacentHTML('beforeend','<div class="review-item" data-i="'+i+'"><div class="review-meta t-xs"><span class="review-badge">'+esc(tags.join(' ・ '))+'</span><span style="color:#64748b">'+esc(formatTime(e.observedAt))+'</span></div><div class="review-orig t-sm"><span class="t-xs" style="color:#64748b;margin-right:6px">元の発言:</span><b style="margin-right:6px">'+esc(e.name||'（名前なし）')+'</b>「'+esc(e.text)+'」</div>'+(e.sample?'<img alt="読み取り元" class="rev-sample" src="'+e.sample+'">':'')+'<div class="rev-inputs"><input class="inp t-sm" aria-label="キャラ名" placeholder="キャラ名" value="'+esc(e.name)+'"><input class="inp t-sm" aria-label="反映する役割・発言" placeholder="役割（例：T、D/H）" value="'+esc(e.text)+'"></div><div class="rev-foot"><div class="rev-quicks"><span class="t-xs" style="color:#64748b;margin-right:2px">かんたん入力:</span>'+['T','H','D','D/H'].map(r=>'<button type="button" class="rev-quick t-xs" data-rev-quick="'+r+'">'+r+'</button>').join('')+'</div><div class="rev-btns"><button type="button" class="btn btn-primary btn-sm t-xs" data-accept="'+i+'">名簿へ反映</button><button type="button" class="btn btn-sm t-xs" data-skip="'+i+'">見送り</button></div></div></div>')
 }
 plan()
 requestAnimationFrame(updateAllScrollCues)
}
function plan(){
 let {teams=[],wait=[],error}=solve(list),lines=[],warn=false
 $('teams').innerHTML=teams.map((t,i)=>{
  t.sort((a,b)=>'THD'.indexOf(a.r)-'THD'.indexOf(b.r))
  let issues=[]
  for(let r of 'THD'){let d=t.filter(a=>a.r===r).length-(r==='D'?3:1);if(d)issues.push((roleLabel[r]||r)+Math.abs(d)+(d<0?'不足':'超過'))}
  if(issues.length)warn=true
  let title='PT '+(i+1)+(issues.length?'（'+(approved?'確認済':'仮編成')+'：'+issues.join('・')+'）':'')
  lines.push(title+'\n'+t.map(a=>a.r+' '+a.name).join(' ／ '))
  let tag=issues.length?'<span class="team-tag t-xs '+(approved?'tag-ok':'tag-warn')+'">'+(approved?'確認済':'仮編成')+'・'+esc(issues.join(' / '))+'</span>':'<span class="team-tag t-xs tag-ok">構成OK</span>'
  return '<div class="team'+(issues.length&&!approved?' is-warn':'')+'"><div class="team-head"><span>PT '+(i+1)+'</span>'+tag+'</div>'+t.map(a=>'<div class="team-member">'+badge(a.r)+'<span class="team-member-name">'+esc(a.name)+'</span>'+(a.lock?'<span class="lock-tag">固定</span>':'')+'</div>').join('')+'</div>'
 }).join('')||empty(error?'固定条件を確認してください':'あと <b>'+(5-list.length)+'人</b> そろうと最初のチームが成立します')
 let hintMsg=error||(warn&&!approved?'不足している役割があります。内容を確認してから確定してください。':'')
 $('hintBox').classList.toggle('hidden',!hintMsg)
 $('hint').textContent=hintMsg
 $('approve').hidden=!warn||approved||!!error
 $('copy').disabled=!!error||!teams.length||(warn&&!approved)
 if(error){
  $('waitHint').textContent=''
  $('wait').innerHTML='<p class="t-sm sub-text" style="margin:0">固定条件を見直してください</p>'
 }else if(!wait.length){
  $('waitHint').textContent=''
  $('wait').innerHTML='<p class="t-sm sub-text" style="margin:0">待機メンバーはいません</p>'
 }else{
  $('waitHint').textContent='次のチームまで あと'+(5-wait.length)+'人'
  $('wait').innerHTML='<div class="wait-chips">'+wait.map(p=>'<span class="wait-chip t-sm">'+esc(p.name)+'<span class="t-xs">('+esc(p.roles.split('').join('/'))+')</span></span>').join('')+'</div>'
 }
 let names=wait.map(p=>p.name+' ('+p.roles+')').join('、')
 let prefix=settings.copyHeader&&settings.brandName.trim()?'【'+settings.brandName.trim()+'】\n':''
 output=lines.length?prefix+lines.join('\n\n')+(names?'\n\n待機：'+names:''):''
 $('copyPreview').textContent=output||'（編成が成立するとここに表示されます）'
}
$('add').onsubmit=e=>{
 e.preventDefault()
 if(!$('who').value.trim())return
 event($('who').value.trim(),$('msg').value)
 editingIndex=null
 render()
 e.target.reset()
 pickedRoles.clear()
 document.querySelectorAll('[data-pick]').forEach(b=>b.setAttribute('aria-pressed','false'))
 $('who').focus()
}
$('roster').onchange=e=>{
 if(e.target.dataset.lock==null)return
 list[+e.target.dataset.lock].lock=e.target.value;approved=false;plan()
}
$('roster').onclick=e=>{
 let btn=e.target.closest('button');if(!btn)return
 let {del,edit,saveEdit,cancelEdit}=btn.dataset
 if(del!=null){list.splice(+del,1);editingIndex=null}
 else if(edit!=null){editingIndex=+edit;render();return}
 else if(cancelEdit!=null){editingIndex=null;render();return}
 else if(saveEdit!=null){
  let i=+saveEdit,row=btn.closest('[data-edit-row]')
  let name=row.querySelector('[data-edit-name]').value.trim()
  let a=parse(row.querySelector('[data-edit-roles]').value.trim())
  if(!name||a.intent!=='参加'||list.some((q,idx)=>idx!==i&&q.name===name))return alert('名前の重複か、ロールを判定できません。')
  Object.assign(list[i],{name,roles:a.roles,pref:a.pref})
  editingIndex=null
 }else return
 approved=false;render()
}
$('roster').onkeydown=e=>{
 if(e.key==='Enter'&&e.target.closest('[data-edit-row]')){
  e.preventDefault()
  e.target.closest('[data-edit-row]').querySelector('[data-save-edit]')?.click()
 }else if(e.key==='Escape'&&e.target.closest('[data-edit-row]')){
  editingIndex=null;render()
 }
}
$('review').onclick=e=>{
 let btn=e.target.closest('button');if(!btn)return
 if(btn.dataset.revQuick){
  let card=btn.closest('[data-i]')
  let inputs=card.querySelectorAll('input')
  if(inputs[1])inputs[1].value=btn.dataset.revQuick
  return
 }
 let {accept,skip}=btn.dataset,i=accept??skip;if(i==null)return
 let a=logs[i]
 if(accept!=null){
  let [n,t]=[...btn.closest('[data-i]').querySelectorAll('input')].map(el=>el.value.trim()),p=parse(t)
  if(!n||!['参加','辞退'].includes(p.intent))return alert('名前と役割（例 D/H）または辞退を入力してください。')
  if(logs.slice(+i+1).some(l=>(l.corrected?.name??l.name)===n&&!l.pending&&l.resolution!=='見送り'&&['参加','辞退'].includes(l.corrected?.intent??l.intent)))return alert('新しい希望が反映済みです。必要なら手入力で更新してください。')
  update(list,n,p);a.corrected={name:n,text:t,...p};approved=false
 }
 delete a.sample;a.pending=false;a.resolution=accept!=null?'反映済':'見送り';render()
}
$('approve').onclick=()=>{approved=true;plan()}
$('refresh').onclick=plan
$('copy').onclick=async()=>{
 try{
  await navigator.clipboard.writeText(output)
  if(typeof note==='function')note('コピーしました')
  $('copyFeedback').textContent='コピーしました！ゲームのチャットにそのまま貼り付けられます。'
  $('copyFeedback').classList.remove('hidden')
  setTimeout(()=>$('copyFeedback').classList.add('hidden'),3000)
 }catch{
  $('previewDetails').open=true
  prompt('選択してコピー',output)
 }
}
$('save').onclick=e=>{
 e.preventDefault();e.stopPropagation()
 let a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({session,list,logs,output},(key,value)=>key==='sample'?undefined:value,2)],{type:'application/json'}))
 a.download='cointei-'+session+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function clearAll(){
 if((logs.length||list.length)&&!confirm('現在の名簿とログを消去しますか？'))return false
 stop();cache.clear();stamp='';old=[];list=[];logs=[];session=Date.now();approved=false;editingIndex=null;$('review').replaceChildren();render();return true
}
$('reset').onclick=clearAll
const samples=['D or H','タンク','DPS','D','D','T','ヒラ','D','なんでも','D','参加します','D優先、Hも可','Tいない？']
$('demo').onclick=async()=>{
 if(!clearAll())return
 let g=generation
 setStatus('サンプル再生中','running')
 for(let [i,s] of samples.entries()){
  if(g!==generation)return
  event('冒険者'+String(i+1).padStart(2,'0'),s,'サンプル');render()
  await new Promise(r=>setTimeout(r,180))
 }
 if(g===generation)setStatus('サンプル終了','idle')
}
applySettings()
