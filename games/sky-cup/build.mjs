import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const read=name=>readFileSync(name,'utf8')
const compiled=await build({entryPoints:['src/main.js'],format:'iife',bundle:true,write:false,minify:true})
writeFileSync('index.html',read('src/game.html').replace('./creator.jpg','data:image/jpeg;base64,'+readFileSync('src/creator.jpg').toString('base64')).replace('/* GAME */',()=> '/* '+read('node_modules/three/LICENSE')+' */\n'+compiled.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')))
