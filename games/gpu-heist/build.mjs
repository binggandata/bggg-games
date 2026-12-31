import {build} from 'esbuild'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const qa=process.argv.includes('--qa')
const speech={}
for(const file of readdirSync('assets/voice').sort()){
  if(!/^\d+-(greet|death)\.mp3$/.test(file))continue
  speech[file.slice(0,-4)]='data:audio/mpeg;base64,'+readFileSync('assets/voice/'+file).toString('base64')
}
const {outputFiles:[bundle]}=await build({entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,loader:{'.svg':'text','.png':'dataurl','.pcm':'binary'},define:{__SPEECH__:JSON.stringify(speech),__QA__:JSON.stringify(qa)},legalComments:'inline',target:'es2021'})
const licenses=['ironhold','three'].map(x=>read('vendor/'+x+'-LICENSE.txt')).join('\n')
const style=(read('src/ui.css')+read('src/board.css')+read('src/radio.css')+read('src/gallery.css')+read('src/guide.css')+read('src/lobby.css')).replace('COVER_IMAGE','data:image/webp;base64,'+readFileSync('assets/cover.webp').toString('base64'))
const result=read('src/shell.html').replace('CREATOR_IMAGE',readFileSync('assets/creator.jpg').toString('base64')).replace('/*STYLE*/',()=>style).replace('/*SCRIPT*/',()=>bundle.text).replace('<!--CREDITS-->',()=>'<!--\n'+licenses+'\n-->')
writeFileSync(qa?'tests/qa.html':'index.html',result)
console.log('Built offline game',Math.round(Buffer.byteLength(result)/1024)+' KB')

