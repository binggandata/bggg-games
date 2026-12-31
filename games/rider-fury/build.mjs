import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=file=>readFileSync(file,'utf8')
await build({entryPoints:['src/main.js'],bundle:true,loader:{'.wav':'binary'},format:'iife',minify:true,legalComments:'inline',outfile:'game.js'})
const css=read('style.css')
  .replaceAll(/url\(assets\/(\w+\.webp)\)/g,(_,name)=>'url(data:image/webp;base64,'+readFileSync('assets/'+name).toString('base64')+')')
const one=read('index.html')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replaceAll(/src="assets\/(\w+\.(webp|jpg))"/g,(_,name,ext)=>
    'src="data:image/'+(ext==='jpg'?'jpeg':ext)+';base64,'+readFileSync('assets/'+name).toString('base64')+'"')
  .replace('<script defer src="game.js"></script>',()=>'<script>/* '+read('assets/three-LICENSE.txt')+' */\n'+read('game.js').replace(/<\/script/gi,'<\\/script')+'</script>')
writeFileSync('狂飙骑士.html',one)
