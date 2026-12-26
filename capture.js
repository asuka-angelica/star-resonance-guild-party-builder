const view=$('screen'),video=$('video'),ctx=view.getContext('2d'),note=s=>$('note').textContent=s,social=()=>$('mode').selectedIndex===1
let src,stream,url,rect,valid=false,drag,old=[],busy=false,stamp='',profile,liveAt=0
function stop(msg=''){
 generation++;run=false;video.pause();$('start').textContent='受付開始';setStatus(valid?'準備完了':'受付停止',valid?'ready':'idle');if(msg)note(msg)
}
function detach(){
 stop();stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;video.removeAttribute('src');video.hidden=true;src=null;profile=null;valid=false;$('off').hidden=true;if(url)URL.revokeObjectURL(url);setStatus('待機中','idle');draw()
}
function preset(useSaved=false){
 stop();valid=false
 rect=social()?[.065,.176,.334,.518]:[.025,.625,.243,.264]
 if(useSaved)try{
  let a=JSON.parse(localStorage.getItem('cointei-'+social()))
  if(a){rect=a.rect;$('scale').value=a.scale}
 }catch{}
 setStatus(src?'枠未確定':'待機中','idle')
 note('枠とUI倍率を確認し「枠を確定」を押してください。');draw()
}
function size(){return src===video?[video.videoWidth,video.videoHeight]:[src.naturalWidth,src.naturalHeight]}
function load(){
 let [w,h]=size();if(!w)return
 view.width=w;view.height=h;profile=[w,h];preset(true);$('off').hidden=false;setMode(true,false)
}
function draw(){
 let {width:w,height:h}=view
 if(!src||!rect){
  ctx.fillStyle='#172a3e';ctx.fillRect(0,0,w,h);ctx.fillStyle='#a5c6db';ctx.textAlign='center';ctx.font='600 22px sans-serif';ctx.fillText('動画・画像を選ぶか、ウィンドウ選択を押してください',w/2,h/2);return
 }
 ctx.drawImage(src,0,0,w,h)
 let [x,y,a,b]=rect.map((v,i)=>v*(i%2?h:w))
 ctx.fillStyle='#0c1c3055';ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(x,y,a,b);ctx.fill('evenodd')
 ctx.lineWidth=w/240;ctx.strokeStyle=valid?'#34d399':'#fbbf24';ctx.strokeRect(x,y,a,b)
}
$('off').onclick=detach
$('file').onchange=async e=>{
 let f=e.target.files[0];if(!f)return
 detach();url=URL.createObjectURL(f);e.target.value=''
 if(f.type.startsWith('image')){
  src=new Image();src.src=url;try{await src.decode();load()}catch{detach();note('画像を開けません')}
 }else{src=video;video.hidden=false;video.src=url}
}
video.onloadeddata=()=>{if(src===video)load()}
video.ontimeupdate=()=>{if(src===video&&rect)draw()}
video.onerror=()=>{if(src===video)stop('この形式は再生できません')}
$('share').onclick=async()=>{
 detach()
 try{
  stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'window'},audio:false})
  let track=stream.getVideoTracks()[0],kind=track.getSettings().displaySurface
  if(kind&&kind!=='window'){detach();note('ゲームのウィンドウを選択してください');return}
  track.onended=()=>{detach();note('共有終了')};track.onmute=()=>stop('画面取得停止')
  video.srcObject=stream;src=video;await video.play();load()
  function frame(){if(!stream||stream.getVideoTracks()[0]!==track)return;liveAt=performance.now();draw();video.requestVideoFrameCallback(frame)}
  if(video.requestVideoFrameCallback)video.requestVideoFrameCallback(frame)
 }catch{detach();note('共有をキャンセル、または非対応です。動画を選択できます。')}
}
$('preset').onclick=()=>preset();$('mode').onchange=()=>preset(true)
$('scale').oninput=()=>{valid=false;stop('枠の再確認が必要です');setStatus('枠未確定','idle');draw()}
function point(e){let a=view.getBoundingClientRect();return [(e.clientX-a.left)/a.width,(e.clientY-a.top)/a.height].map(v=>Math.max(0,Math.min(1,v)))}
view.onpointerdown=e=>{if(!src)return;stop();drag=point(e);view.setPointerCapture(e.pointerId)}
view.onpointermove=e=>{if(!drag)return;let [x,y]=point(e),[a,b]=drag;if(Math.abs(x-a)<.02||Math.abs(y-b)<.02)return;rect=[Math.min(x,a),Math.min(y,b),Math.abs(x-a),Math.abs(y-b)];valid=false;setStatus('枠未確定','idle');draw();note('枠を確定してください')}
view.onpointerup=view.onpointercancel=()=>drag=null
$('verify').onclick=()=>{
 if(!src||!profile)return note('動画または画像を選択してください')
 if(!$('scale').value||!$('scale').checkValidity())return note('UI倍率は40～300%です')
 valid=true;try{localStorage.setItem('cointei-'+social(),JSON.stringify({rect,scale:+$('scale').value,profile,aspect:profile[0]/profile[1]}))}catch{}
 setStatus('準備完了','ready');draw();note(profile.join(' × ')+'　枠を確定しました')
}
function frameData(){
 let [w,h]=size()
 if(w!==profile[0]||h!==profile[1]){load();throw Error('解像度変更。枠を再確認してください')}
 if(stream&&(stream.getVideoTracks()[0].muted||video.requestVideoFrameCallback&&performance.now()-liveAt>4000))throw Error('画面を取得できません')
 let [x,y,a,b]=rect.map((v,i)=>v*(i%2?h:w)),c=canvas(a,b),g=c.getContext('2d')
 g.drawImage(src,x,y,a,b,0,0,c.width,c.height)
 let data=g.getImageData(0,0,c.width,c.height).data,light=0
 for(let i=0;i<data.length;i+=64)if(data[i+1]>24)light++
 if(light<10)throw Error('画面消失。取得を停止しました')
 if(social()){
  let t=canvas(10,4),z=t.getContext('2d')
  z.drawImage(src,w*.162,h*.145,w*.047,h*.017,0,0,10,4)
  let d=z.getImageData(0,0,10,4).data,hits=0
  for(let j=0;j<d.length;j+=4)if(d[j+1]>215&&d[j+2]>220&&d[j+2]-d[j]>20)hits++
  if(hits<18)throw Error('ギルドタブを確認できないため停止しました')
 }
 return c
}
async function scan(first=false,trial=false){
 if(busy)return
 let g=generation;busy=true
 try{
  let c=frameData(),at=src===video&&!stream?video.currentTime.toFixed(2)+'秒':new Date().toISOString()
  let scale=profile[1]/1080*Number($('scale').value)/100
  let key=bubbles(c,social(),scale).map(a=>a.y+a.nameImage.toDataURL()+a.body.toDataURL()).join('|')
  if(!first&&!trial&&key===stamp)return
  note('読み取り中…')
  let rows=await recognize(c,social(),scale)
  if(g!==generation)return
  let fresh=trial?rows:first?[]:diff(old,rows)
  if(!trial){old=rows.map(({name,text,y})=>({name,text,y}));stamp=key}
  fresh.forEach(a=>event(a.name,a.text,'OCR',{...a,observedAt:at}))
  note((trial?'試し読み':first?'開始時のログを除外':'読み取り')+'　'+rows.length+'件 ／ 要確認に追加 '+fresh.length+'件')
  if(fresh.length)render()
 }catch(e){stop('読取停止　'+e.message)}finally{busy=false}
}
$('read').onclick=()=>{if(!valid||run||busy)return note('受付停止中に枠を確定してください');scan(false,true)}
$('start').onclick=async()=>{
 if(run){stop();return}
 if(busy)return note('読み取り完了をお待ちください')
 if(src&&!valid)return note('枠を確定してください')
 if(logs.length&&!confirm('今の名簿を引き継いで受付を再開しますか？ 新規の場合は名簿を消してください。'))return
 let g=++generation;run=true;setStatus(src?'受付中':'手入力受付中','running');$('start').textContent='受付終了'
 if(!src)return
 if(stream){liveAt=performance.now();await video.play()}
 await scan(true)
 if(g!==generation||src!==video)return
 if(stream){
  while(g===generation){await scan();await new Promise(r=>setTimeout(r,650))}
 }else{
  video.pause()
  while(g===generation&&video.currentTime<video.duration-.05){
   await new Promise(r=>{video.addEventListener('seeked',r,{once:true});video.currentTime=Math.min(video.duration-.02,video.currentTime+.6)})
   if(g===generation)await scan()
  }
  if(g===generation)stop('録画の最後まで確認しました')
 }
}
try{setMode(localStorage.getItem('cointei-mode')==='ocr',false)}catch{setMode(false,false)}
render();draw();note('動画・画像を選ぶか、ウィンドウ選択で画面を読み取れます。')
