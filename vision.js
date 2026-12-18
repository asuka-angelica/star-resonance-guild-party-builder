let engine
const cache=new Map()
async function worker(){
 if(engine)return engine
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 const workerPath=URL.createObjectURL(new Blob(['self.addEventListener("message",e=>{if(e.data.action==="initialize")e.data.payload.langs="jpn+eng"});',bytes(assets.core),'\n;\n',bytes(assets.worker)],{type:'text/javascript'}))
 engine=await Tesseract.createWorker(['jpn','eng'].map(code=>({code,data:bytes(assets[code])})),1,{workerPath,workerBlobURL:false,cacheMethod:'none'})
 await engine.setParameters({tessedit_pageseg_mode:'6'})
 return engine
}
function canvas(w,h){
 let c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c
}
function bubbles(c,social,scale){
 let {width:w,height:h}=c,ctx=c.getContext('2d'),d=ctx.getImageData(0,0,w,h).data
 const grey=i=>d[i]>=205&&d[i]<=248&&Math.max(Math.abs(d[i]-d[i+1]),Math.abs(d[i]-d[i+2]))<8
 let bands=[],last
 for(let y=0;y<h;y++){
  let count=0,l=w,r=0
  for(let x=0;x<w;x++)if(grey(4*(w*y+x))){count++;l=Math.min(l,x);r=x}
  if(count<26*scale)continue
  if(!last||y-last.y2>Math.max(2,3*scale))bands.push(last={y,rows:[]})
  last.y2=y;last.rows.push([l,r])
 }
 let result=[]
 for(let {y,y2,rows} of bands){
  let height=y2-y+1
  if(height<37*scale||height>200*scale)continue
  let median=a=>a.sort((a,b)=>a-b)[a.length>>1]
  let x=median(rows.map(r=>r[0])),right=median(rows.map(r=>r[1]))
  if(right-x< 50*scale)continue
  let green=0,gx=x
  for(let j=y;j<=y2;j++)for(let i=x;i<=right;i++){
   let k=4*(w*j+i)
   if(d[k+1]-d[k]>26&&d[k+1]-d[k+2]>18&&d[k+1]>158&&i<x+85*scale){green++;gx=Math.max(gx,i)}
  }
  if(!social&&green<10*scale*scale)continue
  const part=(left,top,bottom)=>{
   let width=right-left-2,hh=bottom-top
   if(width<=0||hh<=0)return canvas(10,10)
   let a=canvas(width*3/scale+24,hh*3/scale+24),g=a.getContext('2d')
   g.fillStyle='white';g.fillRect(0,0,a.width,a.height);g.imageSmoothingQuality='high'
   g.drawImage(c,left,top,width,hh,12,12,a.width-24,a.height-24)
   let im=g.getImageData(0,0,a.width,a.height),p=im.data
   for(let i=0;i<p.length;i+=4)p[i]=p[i+1]=p[i+2]=(p[i+1]-60)*1.7
   g.putImageData(im,0,0);return a
  }
  let color=0,star=0
  for(let j=y;j<y2;j++)for(let i=x;i<right;i++){
   let k=4*(w*j+i)
   if(Math.abs(d[k]-d[k+2])>42){
    if(j>y+25*scale)color++
    else if(i>x+42*scale&&i<x+68*scale)star++
   }
  }
  if(social&&color>300*scale*scale)continue
  const cut=y+Math.round(25*scale)
  let body=part(x+3,cut,y2-1)
  if(!social){
   let g=body.getContext('2d');g.fillStyle='white';g.fillRect(0,0,12+(gx-x-2)*3/scale,68)
  }
  let sample=canvas(right-x+1,height);sample.getContext('2d').drawImage(c,-x,-y)
  result.push({y,sample,nameImage:part(x+Math.round((social?(star>10?69:41):26)*scale),y+1,cut),body,clipped:y<2||y2>=h-2||x<1||right>=w-1})
 }
 return result
}
async function recognize(c,social,scale){
 let rows=bubbles(c,social,scale),out=[]
 if(!rows.length)return out
 let o=await worker()
 for(let row of rows){
  async function read(image){
   let id=image.toDataURL()
   if(!cache.has(id)){
    let {text,confidence}=(await o.recognize(image)).data
    if(cache.size>=64)cache.delete(cache.keys().next().value)
    cache.set(id,{text,confidence})
   }
   return cache.get(id)
  }
  let a=await read(row.nameImage),b=await read(row.body)
  out.push({sample:row.sample.toDataURL(),name:a.text.replace(/\s/g,''),text:b.text.trim().replace(/\n/g,' '),confidence:Math.min(a.confidence,b.confidence),clipped:row.clipped,y:row.y})
 }
 return out
}


