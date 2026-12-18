const $=id=>document.getElementById(id),esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const badge=r=>'<span class="role '+r+'">'+r+'</span>', empty=s=>'<div class="empty">'+s+'</div>'
let list=[],logs=[],session=Date.now(),approved=false,output='',run=false,generation=0
function event(name,text,source='手入力',extra={}){
 let p=parse(text),e={eventId:logs.length+1,sessionId:session,observedAt:new Date().toISOString(),source,name,text,...p,...extra}
 e.pending=source==='OCR'||!name||['要確認','役割未定'].includes(p.intent)
 logs.push(e)
 if(!e.pending)update(list,name,p)
 approved=false
}
function render(){
 $('metrics').innerHTML=[[list.length,'参加者'],[Math.floor(list.length/5),'PT'],[list.length%5,'待機']].map(([n,s])=>'<span class="metric">'+n+'<small>'+s+'</small></span>').join('')
 $('roster').innerHTML=list.map((p,i)=>'<div class="entry row"><small>'+(i+1)+'</small><b>'+esc(p.name)+'</b><span>'+[...p.roles].map(badge).join('')+(p.pref?'★'+p.pref:'')+'</span><select title="役割固定" class="push" data-lock="'+i+'">'+['','T','H','D'].map(r=>'<option value="'+r+'" '+(p.lock===r?'selected':'')+'>'+(r?r+' 固定':'自動')+'</option>').join('')+'</select><button data-edit="'+i+'">訂正</button><button data-del="'+i+'">除外</button></div>').join('')||empty('受付中の参加者はありません')
 $('log').innerHTML=logs.slice(-120).reverse().map(e=>'<div class="entry"><small>'+esc(e.source)+'　'+esc(e.observedAt)+'　'+e.intent+(e.pending?'・未反映':e.resolution?'・'+e.resolution:'')+'</small><br><b>'+esc(e.name)+'</b>　'+esc(e.text)+'</div>').join('')||empty('発言がここに表示されます')
 let pending=logs.filter(e=>e.pending)
 $('count').textContent=pending.length
 const review=$('review')
 for(let el of [...review.children])if(!logs[el.dataset.i]?.pending)el.remove()
 for(let e of pending){
  let i=e.eventId-1
  if(review.querySelector('[data-i="'+i+'"]'))continue
  review.insertAdjacentHTML('beforeend','<div class="entry" data-i="'+i+'"><small>'+e.intent+(e.confidence!=null?'　OCR '+e.confidence:'')+(e.clipped?'　端切れ':'')+(e.uncertain?'　重複候補':'')+'</small>'+(e.sample?'<br><img alt="読み取り元" style="max-width:100%" src="'+e.sample+'">':'')+'<div class="row"><input placeholder="名前" value="'+esc(e.name)+'"><input placeholder="発言" value="'+esc(e.text)+'"></div><div class="row field"><button data-accept="'+i+'">反映</button><button data-skip="'+i+'">見送り</button></div></div>')
 }
 plan()
}
function plan(){
 let {teams=[],wait=[],error}=solve(list),lines=[],warn=false
 $('teams').innerHTML=teams.map((t,i)=>{
  t.sort((a,b)=>'THD'.indexOf(a.r)-'THD'.indexOf(b.r))
  let issues=[]
  for(let r of 'THD'){let d=t.filter(a=>a.r===r).length-(r==='D'?3:1);if(d)issues.push(r+Math.abs(d)+(d<0?'不足':'過剰'))}
  if(issues.length)warn=true
  let title='PT '+(i+1)+(issues.length?'　'+(approved?'確認済':'仮編成')+'　'+issues.join('・'):'')
  lines.push(title+'\n'+t.map(a=>a.r+' '+a.name).join(' ／ '))
  return '<div class="team"><div>'+title+'</div>'+t.map(a=>'<div>'+badge(a.r)+'　'+esc(a.name)+'</div>').join('')+'</div>'
 }).join('')||empty(error?'固定条件を確認してください':'あと '+(5-list.length)+' 人で最初のPTが成立します')
 $('hint').textContent=error||(warn&&!approved?'不足ロールを確認してから確定してください。':'')
 $('approve').hidden=!warn||approved
 $('copy').disabled=!!error||!teams.length||warn&&!approved
 let names=wait.map(p=>p.name+' ('+p.roles+')').join('、')
 $('wait').textContent=error?'再計算待ち':names?names+'　／　次のPTまであと'+(5-wait.length)+'人':'待機者なし'
 output=lines.join('\n\n')+(names?'\n待機　'+names:'')
}
$('add').onsubmit=e=>{e.preventDefault();if(!$('who').value.trim())return;event($('who').value.trim(),$('msg').value);render();e.target.reset();$('who').focus()}
$('roster').onchange=e=>{list[e.target.dataset.lock].lock=e.target.value;approved=false;plan()}
$('roster').onclick=e=>{
 let {del,edit}=e.target.dataset
 if(del!=null)list.splice(+del,1)
 else if(edit!=null){
  let p=list[edit],name=prompt('キャラ名',p.name)?.trim();if(!name)return
  let a=parse(prompt('候補ロールまたは希望発言',p.roles.split('').join('/'))||'')
  if(a.intent!=='参加'||list.some(q=>q!==p&&q.name===name))return alert('名前の重複か、ロールを判定できません。')
  Object.assign(p,{name,roles:a.roles,pref:a.pref})
 }else return
 approved=false;render()
}
$('review').onclick=e=>{
 let {accept,skip}=e.target.dataset,i=accept??skip;if(i==null)return
 let a=logs[i]
 if(accept!=null){
  let [n,t]=[...e.target.closest('.entry').querySelectorAll('input')].map(el=>el.value.trim()),p=parse(t)
  if(!n||!['参加','辞退'].includes(p.intent))return alert('名前と役割（例 D/H）または辞退を入力してください。')
  if(logs.slice(+i+1).some(l=>(l.corrected?.name??l.name)===n&&!l.pending&&l.resolution!=='見送り'&&['参加','辞退'].includes(l.corrected?.intent??l.intent)))return alert('新しい希望が反映済みです。必要なら手入力で更新してください。')
  update(list,n,p);a.corrected={name:n,text:t,...p};approved=false
 }
 delete a.sample;a.pending=false;a.resolution=accept!=null?'反映済':'見送り';render()
}
$('approve').onclick=()=>{approved=true;plan()}
$('refresh').onclick=plan
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText(output);note('コピーしました')}catch{prompt('選択してコピー',output)}}
$('save').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({session,list,logs,output},(key,value)=>key==='sample'?undefined:value,2)],{type:'application/json'}));a.download='cointei-'+session+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function clearAll(){
 if((logs.length||list.length)&&!confirm('現在の名簿とログを消去しますか？'))return false
 stop();cache.clear();stamp='';old=[];list=[];logs=[];session=Date.now();approved=false;$('review').replaceChildren();render();return true
}
$('reset').onclick=clearAll
const samples=['D or H','タンク','DPS','D','D','T','ヒラ','D','なんでも','D','参加します','D優先、Hも可','Tいない？']
$('demo').onclick=async()=>{
 if(!clearAll())return
 let g=generation
 $('status').textContent='●　サンプル再生中'
 for(let [i,s] of samples.entries()){
  if(g!==generation)return
  event('冒険者'+String(i+1).padStart(2,'0'),s,'サンプル');render()
  await new Promise(r=>setTimeout(r,180))
 }
 if(g===generation)$('status').textContent='●　サンプル終了'
}
