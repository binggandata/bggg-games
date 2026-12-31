import {readFileSync as read,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {build} from 'esbuild'
const bundle=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',target:'es2020',write:false,minify:true})
const data={}
for (const file of readdirSync('assets').filter(f=>f.endsWith('.jpg')||f.endsWith('.webp')||f.endsWith('.woff2')||f.endsWith('.mp3'))){
 const [key,ext]=file.split('.')
 data[key]='data:'+(ext==='jpg'?'image/jpeg':ext==='mp3'?'audio/mpeg':ext==='webp'?'image/webp':'font/woff2')+';base64,'+read('assets/'+file).toString('base64')
}
const license=['Super-Bash-Folds','MaShanZheng'].map(key=>read('LICENSE-'+key+'.txt','utf8')).join('\n')
const html=read('src/layout.html','utf8')
 .replace('/*STYLE*/',()=>read('src/style.css','utf8').replace('FONTURL',data.ma)+'\n'+read('src/results.css','utf8')+'\n'+read('src/duel.css','utf8'))
 .replace('/*LICENSE*/',()=>license)
 .replace('/*CODE*/',()=>{delete data.ma;return 'const MEDIA='+JSON.stringify(data)+';'+bundle.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')})
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
if(process.argv.includes('--zip')) execFileSync('zip',['-j','-q','云巅斗法-TokenDance.zip','dist/index.html'])
console.log('dist/index.html   '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
await import('./guide.mjs')
