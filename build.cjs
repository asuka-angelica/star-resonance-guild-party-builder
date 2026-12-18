const fs=require('fs'),read=f=>fs.readFileSync(f,'utf8'),bin=f=>fs.readFileSync('node_modules/'+f).toString('base64')
let assets={worker:bin('tesseract.js/dist/worker.min.js'),core:bin('tesseract.js-core/tesseract-core-lstm.wasm.js')}
for(let code of ['jpn','eng'])assets[code]=bin('@tesseract.js-data/'+code+'/4.0.0_best_int/'+code+'.traineddata.gz')
let notices=['tesseract.js/LICENSE.md','tesseract.js-core/LICENSE','tesseract.js/dist/tesseract.min.js.LICENSE.txt','tesseract.js/dist/worker.min.js.LICENSE.txt'].map(f=>read('node_modules/'+f)).join('\n')
fs.writeFileSync('Cointei.html',read('ui.html').replace('{{guide}}',read('はじめに.txt').split('【まず試す】')[1].trim().replace(/【(.+?)】/g,'<b>【$1】</b>'))+'\n<script>\n'+read('node_modules/tesseract.js/dist/tesseract.min.js')+'\nconst assets='+JSON.stringify(assets)+';\n'+['core.js','vision.js','app.js','capture.js'].map(read).join('\n')+'\n</script><details><summary>Licenses · Tesseract.js / Tesseract.js-core / tessdata</summary><pre>'+notices.replaceAll('<','&lt;')+'</pre></details>')

