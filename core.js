function parse(raw){
 let s=raw.normalize('NFKC').toUpperCase().replace(/\s/g,'')
 const result=(intent,roles='',pref='')=>({intent,roles,pref,normalizedText:s})
 if(/[?？]|募集|いない|@|足り|いますか|必要/.test(s))return result('募集・質問')
 if(/^(やっぱり?|今回は)?(辞退|抜けます|キャンセル)(します)?[!。]*$/.test(s))return result('辞退')
 let t=s.replace(/HEALER|ヒーラー|ヒラ/g,'H').replace(/TANK|タンク/g,'T').replace(/DPS|ディー|火力/g,'D').replace(/[!。〜~]+$/,'')
 if(/^(なんでも|何でも|どれでも)(OK|可|いけます)?$/.test(t))return result('参加','THD')
 let m=t.match(/^([THD])(無理|不可)[、,]([THD])なら(行ける|いける|行けます)$/)
 if(m&&m[1]!=m[3])return result('参加',m[3])
 m=t.match(/^([THD])優先[、,]([THD])も可$/)
 if(m)return result('参加',m[1]+m[2],m[1])
 if(/^(参加します|参加希望|参加|行きます)$/.test(t))return result('役割未定')
 t=t.replace(/^(やっぱり?|参加します[、,]?)/,'').replace(/(で参加します|で参加|希望|でお願いします|です|で行きます)$/,'')
 if(/^[THD]((OR|か|\/)[THD])*$/.test(t))return result('参加',[...new Set(t.match(/[THD]/g))].join(''))
 return result(/参加|希望|辞退|^[THD]($|[^A-Z])|ヒラ|なんでも/.test(s)?'要確認':'会話')
}
function update(list,name,p){
 if(!name||!['参加','辞退'].includes(p.intent))return
 let i=list.findIndex(a=>a.name===name)
 if(p.intent==='辞退'){if(i>=0)list.splice(i,1);return}
 if(i<0)list.push({name,roles:p.roles,pref:p.pref,lock:''})
 else Object.assign(list[i],{roles:p.roles,pref:p.pref})
}
// Minimum-cost integral flow. Reward the first support per party, each
// distinct support type, then up to three damage slots. Residual edges
// allow earlier choices to be revised as flexible applicants are placed.
function solve(list){
 const n=list.length,k=Math.floor(n/5),teams=Array.from({length:k},()=>[])
 let bad=list.filter((p,i)=>!p.name||!p.roles||p.lock&&!p.roles.includes(p.lock)||list.findIndex(q=>q.name===p.name)!==i)
 if(bad.length)return {error:'名前の重複・固定と候補の矛盾　'+bad.map(p=>p.name).join('、')}
 if(!k)return {teams,wait:list}
 const g=[],node=()=>g.push([])-1,S=node(),E=node()
 function edge(a,b,cap,cost){
  let x={b,cap,cost},y={b:a,cap:0,cost:-cost};x.rev=y;y.rev=x;g[a].push(x);g[b].push(y);return x
 }
 const b=n+1,priority=b*b,ideal=priority*b,total=ideal*b,spread=total*b
 const slots=teams.map(()=>{
  let end=node(),sup=node(),T=node(),H=node(),D=node()
  edge(end,E,5,0);edge(sup,end,1,-spread);edge(sup,end,1,0)
  for(let r of [T,H]){edge(r,sup,1,-total);edge(r,end,5,0)}
  edge(D,end,3,-ideal);edge(D,end,2,0)
  return {T,H,D}
 })
 let choices=[]
 list.forEach((p,i)=>{
  let x=node();edge(S,x,1,i)
  for(let r of p.lock||p.roles)slots.forEach((slot,j)=>{
   choices.push({p,r,j,e:edge(x,slot[r],1,p.pref===r?-priority:0)})
  })
 })
 for(let u=0;u<5*k;u++){
  let d=g.map(()=>Infinity),prev=[],queue=[S],queued=new Set(queue);d[S]=0
  for(let i=0;i<queue.length;i++){
   let a=queue[i];queued.delete(a)
   for(let e of g[a])if(e.cap&&d[e.b]>d[a]+e.cost){
    d[e.b]=d[a]+e.cost;prev[e.b]=e
    if(!queued.has(e.b)){queue.push(e.b);queued.add(e.b)}
   }
  }
  for(let x=E;x!==S;){let e=prev[x];e.cap--;e.rev.cap++;x=e.rev.b}
 }
 let used=new Set()
 for(let {p,r,j,e} of choices)if(!e.cap){teams[j].push({...p,r});used.add(p)}
 return {teams,wait:list.filter(p=>!used.has(p))}
}
function diff(old,now){
 const key=a=>a.name+'\n'+a.text
 let m=Math.min(old.length,now.length)
 while(m&&!old.slice(-m).every((a,i)=>key(a)===key(now[i])))m--
 return now.slice(m).map(a=>({...a,uncertain:!!old.length&&!m}))
}
if(typeof module!=='undefined')module.exports={parse,solve,update,diff}
