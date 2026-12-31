// Project the seat at pitch corners, sidelines and both goals. Inject only
// in this test build, so the standalone game has no debug API.
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
const source=readFileSync("src/main.js","utf8")+`
import {widthAt,LIMIT} from './match.js'
window.cameraCheck=()=>{
 let worst=[0],checks=0
 for(const z of [-LIMIT,-103,-70,0,70,103,LIMIT])for(const x of [-widthAt(z),0,widthAt(z)])for(const y of [5,15,30])for(const a of [0,1]){
  game.player.p.set(x,y,z)
  game.phase=a?'attack':'defend'
  for(let i=0;i<72;i++){
   game.heading=Math.PI*i/36
   follow(.1,true)
   const subject=game.player.p.clone().project(cam)
   const offset=Math.max(Math.abs(subject.x),Math.abs(subject.y))
   if(!Number.isFinite(offset)||Math.abs(subject.z)>=1)throw Error("Rider outside camera depth")
   if(offset>worst[0]) worst=[offset,x,y,z,a,i*5,subject.x,subject.y]
   checks++
  }
 }
 return {checks,worst}
}
`
const js=(await build({stdin:{contents:source,resolveDir:process.cwd()+'/src'},bundle:true,write:false})).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:920,height:518}})
 const url=pathToFileURL(process.cwd()+'/index.html').href
 const body=readFileSync('src/game.html','utf8').replace('/* GAME */',()=>js.replace(/<\/script/gi,'<\\/script'))
 await p.route(url,route=>route.fulfill({contentType:'text/html; charset=UTF-8',body}))
 await p.goto(url)
 const {checks,worst}=await p.evaluate(()=>window.cameraCheck())
 assert.ok(worst[0]<.8,JSON.stringify(worst))
 console.log(checks,'camera angles and positions OK. Maximum normalized seat offset',worst[0].toFixed(3))
}finally{await browser.close()}
