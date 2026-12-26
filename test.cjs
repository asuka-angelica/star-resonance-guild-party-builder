const assert=require('node:assert/strict'),{parse,solve,update,diff}=require('./core')
for(let [r,words] of Object.entries({D:['DPS','Ｄ','ディー','火力'],T:['タンク','tank','T'],H:['ヒラ','H','ヒーラー','HEALER','D無理、Hなら行ける'],DH:['DorH','D or H','DかH','D優先、Hも可'],THD:['何でも','どれでも','なんでも']}))for(let w of words)assert.equal(parse(w).roles,r,w)
assert.equal(parse('D優先、Hも可').pref,'D')
for(let s of ['T募集','Tいない？','ヒラ＠1','D無理','参加します','THIRD','DPSできない'])assert.equal(parse(s).roles,'')
let a=[]
for(let [i,s] of ['D or H','D','D','D','T','T','H','D','D','D'].entries())update(a,'A'+i,parse(s))
let res=solve(a);assert.deepEqual(res,solve(a))
for(let team of res.teams)assert.equal(team.map(p=>p.r).sort().join(''),'DDDHT')
assert.equal(new Set(res.teams.flat().map(p=>p.name)).size,10)
a[0].lock='T';assert.ok(solve(a).error);a[0].lock='H'
update(a,'A0',parse('参加します'));assert.equal(a[0].roles,'DH')
update(a,'A0',parse('やっぱ辞退'));assert.equal(solve(a).wait.length,4)
assert.equal(solve(a.slice(0,4)).teams.length,0)
const party=s=>solve([...s].map((roles,i)=>({roles,name:String(i)})))
assert.equal(party('HDDDD').teams[0].filter(p=>p.r==='D').length,4)
assert.ok(party('THDDDDDDDD').teams.every(t=>t.some(p=>p.r!=='D')))
let X={name:'甲',text:'D'},Y={name:'乙',text:'H'},Z={name:'丙',text:'T'}
assert.equal(diff([X,Y],[X,Y]).length,0)
assert.equal(diff([X,Y],[Y,X]).length,1)
assert.equal(diff([X,Y],[Y,Y]).length,1)
assert.ok(diff([X],[Z])[0].uncertain)
for(let i=1;i<=50;i++){
 let input=Array.from({length:i},(_,j)=>({name:String(j),roles:['THD','D','DH','T','H'][(j*7+i)%5]}))
 let {teams,wait}=solve(input)
 assert.equal(teams.length,Math.floor(i/5));assert.equal(wait.length,i%5)
 assert.ok(teams.every(t=>t.length===5&&t.every(p=>p.roles.includes(p.r))))
 assert.equal(new Set(teams.flat().concat(wait).map(p=>p.name)).size,i)
}
console.log('OK: parsing, updates, PT allocation 1–50, locks, scroll and resend')
