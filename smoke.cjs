const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'msedge'}),p=await b.newPage({viewport:{width:1360,height:900}})
 try{
 p.setDefaultTimeout(10000)
 p.on('pageerror',e=>console.error(e.message))
 await p.context().setOffline(true)
 await p.goto('file:///'+process.cwd().replaceAll('\\','/')+'/Cointei.html')
 await p.click('#demo');await p.waitForFunction(()=>$('status').textContent.includes('終了'))
 assert.equal(await p.locator('.team').count(),2)
 await p.screenshot({path:'preview.png',fullPage:true})
 await p.fill('#review input:nth-child(2)','T');await p.click('[data-accept]')
 assert.equal(await p.locator('#roster .entry').count(),12)
 p.on('dialog',d=>d.accept());await p.click('#reset')
 const img=await p.evaluate(()=>{
 let c=canvas(1920,1080),g=c.getContext('2d')
 g.fillStyle='#142e47';g.fillRect(0,0,1920,1080)
 for(let [i,t] of ['D','H','T','D or H'].entries()){
 let y=i*59+700;g.fillStyle='#e2e2e2';g.fillRect(60,y,210,51);g.font='16px Arial, sans-serif';g.fillStyle='#333';g.fillText('Aki'+i,87,y+19);g.fillStyle='#53cf67';g.fillText('[ギルド]',66,y+43);g.fillStyle='#151515';g.fillText(t,134,y+43)
 }
 return c.toDataURL().split(',')[1]
 })
 require('fs').writeFileSync('sample.png',Buffer.from(img,'base64'))
 await p.setInputFiles('#file','sample.png');await p.waitForFunction(()=>profile)
 await p.click('#verify');await p.click('#read');await p.waitForFunction(()=>!busy)
 console.log(await p.locator('#note').textContent(),await p.evaluate(()=>logs.map(e=>e.roles)))
 assert.equal(await p.locator('#review img').count(),4)
 await p.click('[data-accept="0"]');assert.equal(await p.locator('#roster .entry').count(),1)
 console.log('PASS offline UI, OCR, review, demo')
 }finally{await b.close()}
})()
