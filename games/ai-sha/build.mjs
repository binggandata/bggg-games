import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {build} from 'esbuild'
const bundle=async entry=> (await build({entryPoints:[entry],bundle:true,minify:true,write:false,format:'iife',target:['safari16','chrome105']})).outputFiles[0].text
const voices=Object.fromEntries(readdirSync('voices').filter(f=>/^\d+-(enter|skill|death)\.mp3$/.test(f)).map(f=>[f.slice(0,-4),readFileSync('voices/'+f).toString('base64')]))
const lines=readdirSync('voices').includes('lines.json')?JSON.parse(readFileSync('voices/lines.json','utf8')):{}
console.log(Object.keys(voices).length,'voice lines')
const epithets=JSON.parse(readFileSync('voices/cast.json','utf8')).map((v,i)=>{
 if(v.id!==i||!v.role)throw new Error('请按角色编号填写称号 '+i)
 return v.role
})
const files=readdirSync('assets')
const resources=files.filter(f=>!f.endsWith('mp3')).map(f=>{
 const type=f.endsWith('.webp')?'image/webp':f.endsWith('jpg')?'image/jpeg':'font/woff2'
 const url='data:'+type+';base64,'+readFileSync('assets/'+f).toString('base64')
 return f.endsWith('.woff2')?'@font-face{font-family:Ma;src:url("'+url+'")}':':root{--'+f.split('.')[0]+':url("'+url+'")}'
}).join('')
const notices=['card-deck','MaShanZheng'].map(f=>readFileSync('LICENSE-'+f+'.txt','utf8')).join('\n')
const html=`<!doctype html><html lang="zh-CN">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<meta name="theme-color" content="#070f26"><title>AI杀 · 点将台</title>
<style>${resources}${await bundle('src/style.css')}${await bundle('src/arena.css')}${await bundle('src/fx.css')}${await bundle('src/cards.css')}${await bundle('src/gear.css')}${await bundle('src/result.css')}${await bundle('src/lan.css')}${await bundle('src/guide.css')}</style></head>
<body><div id="sky"></div><div id="sparks"></div><main id="app"></main><dialog id="popup"></dialog><div role="status" id="toast"></div>
<div id="caption" aria-live="polite"></div>
<script>const EPITHETS=${JSON.stringify(epithets).replaceAll('<','\\u003c')},SCORE=${JSON.stringify(Object.fromEntries(['court','march'].map(k=>[k,readFileSync('assets/'+k+'.mp3').toString('base64')])) )},VOICES=${JSON.stringify(voices)},LINES=${JSON.stringify(lines).replaceAll('<','\\u003c')};const SOUND="${readFileSync("assets/effects.mp3").toString("base64")}";${(await bundle('src/main.js')).replaceAll('</script','<\\/script')}</script>
<!--\n${notices.replaceAll('--','==')}\n--></body></html>`
mkdirSync('dist',{recursive:true})
writeFileSync('dist/index.html',html)
console.log('Offline HTML', (Buffer.byteLength(html)/1048576).toFixed(2),'MiB')
