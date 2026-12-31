import {seedCommander} from './deals.mjs'
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {world} from '../src/catalog.js'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const sizes=[[1088,788],[1366,768],[780,780],[390,844],[320,568],[844,390],
 [1280,720],[1440,900],[932,430],[412,915],[375,667],[768,1024]]
const typical=[[25],[26,32],[28,29,31],[27],[]]
// A rendering stress case, independent of how many copies exist in the deck.
const full=typical.map((_,i)=>[25+i%4,29+i%2,31+i%2,i%2?10:21,22,23])

// Bundle the fixture with the client in memory. No hooks in the shipped game.
function installFixture(){
 sound=voices=false
 chosen=5
 start()
 cut()
 sound=voices=true
 window.dealBoard=(sets,state)=>{
  const guard=state==='guard'
  Object.assign(game,{round:3,firstSeat:2,turn:guard?1:0,turnDraw:2,ap:2,bin:[0,2,6,9,1,0,7,1],
   recent:guard?{name:'幻觉',id:0,source:1,target:0}:null,
   pending:guard?{kind:'guard',source:1,target:0,loss:1,answers:[1,16]}:null})
  game.players.forEach((p,i)=>{
   const hero=world.heroes[[5,19,6,18,3][i]],lord=i===2,max=hero.hp+2*Number(lord)
   const ids=sets[i]
   Object.assign(p,hero,{lord,max,hp:max-[0,1,1,2,0][i],camp:[0,1,0,2,1][i],score:[2,1,3,1,0][i],
    armor:[0,1,0,1,0][i],hand:i?[0,1,2,3,4].slice(0,6-i):guard?[5,1,16,14,2]:[5,9,31,14,2],
    compute:ids.find(c=>c>=25&&c<=28)??null,storage:ids.find(c=>[29,30].includes(c))??null,
    link:ids.find(c=>[31,32].includes(c))??null,bow:ids.includes(10),sparse:ids.includes(21),
    sandbox:ids.includes(22),activation:ids.includes(23),computeUsed:i===1||i===3,linkUsed:i===2})
  })
  selection=state==='skill'?SKILL:state==='card'?0:null
  draw()
 }
}

function inspect({sets,state,names}){
 window.dealBoard(sets,state)
 const issues=[],boxes=[],geometry=[]
 const viewport={left:0,top:0,right:innerWidth,bottom:innerHeight}
 const visible=e=>!!e?.checkVisibility({visibilityProperty:true,opacityProperty:true})&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0
 const overflow=(r,b)=>Math.max(b.left-r.left,r.right-b.right,b.top-r.top,r.bottom-b.bottom)
 const overlap=(a,b)=>Math.min(Math.min(a.right,b.right)-Math.max(a.left,b.left),Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))
 function register(el,label,required=true,group=boxes,parent=viewport){
  if(!visible(el)){
   if(required)issues.push(label+' missing')
   return
  }
  const box=el.getBoundingClientRect()
  const spill=overflow(box,parent)
  if(spill>1)issues.push(label+' out of bounds by '+spill.toFixed(1)+'px')
  for(const other of group){
   const depth=overlap(box,other.box)
   if(depth>1)issues.push(label+' overlaps '+other.label+' by '+depth.toFixed(1)+'px')
  }
  group.push({label,box})
  return box
 }
 for(const [i,items] of sets.entries()){
  const fighter=document.querySelector('.fighter[data-id="'+i+'"]')
  if(!fighter){issues.push('seat '+i+' missing');continue}
  const one=s=>fighter.querySelector(s)
  const who=one('.fightertext strong')?.textContent+' '
  const frame=fighter.getBoundingClientRect()
  if(overflow(frame,viewport)>1)issues.push(who+'portrait offscreen')
  for(const c of ['.identity','.count','.seat','.fightertext strong','.buffs b']){
   const required=c==='.fightertext strong'||(i!==0&&c==='.identity')
   register(one(c),who+c,required,boxes,frame)
  }
  const hearts=fighter.querySelectorAll('.hearts i')
  if(hearts.length!==[4,4,6,5,4][i])issues.push(who+'wrong health count')
  for(const heart of hearts)register(heart,who+'HP',true,boxes,frame)
  for(const stat of fighter.querySelectorAll('.record span'))register(stat,who+'record',false,boxes,frame)
  const power=one(':scope > .power')
  if(!i){
   const rect=register(power,who+'skill',true,boxes,frame)
   if(rect){
    if(!power.matches('button[data-act="skill"]')||!power.textContent.includes('混合专家'))issues.push('wrong skill control')
    if(!power.getAttribute('aria-label')?.includes('混合专家'))issues.push('skill has no accessible label')
    geometry.push([rect.x,rect.y,rect.width,rect.height])
   }
  }else if(power||!one('.record span')?.textContent.trim())issues.push(who+'opponent skill missing')
  const rack=one(':scope > div.g-badge[role="group"][data-id="'+i+'"]')
  const bounds=register(rack,who+'equipment')
  if(!bounds)continue
  if(getComputedStyle(rack).position!=='absolute')issues.push(who+'rack must stay outside portrait layout')
  const gap=bounds.top-frame.bottom
  if(gap< -1||gap>Math.max(14,frame.height*.08))issues.push(who+'equipment gap '+gap.toFixed(1))
  if(Math.abs(bounds.left+bounds.width/2-frame.left-frame.width/2)>2)issues.push(who+'equipment off-center')
  const slots=[...rack.querySelectorAll('button.g-slot[data-act="gearSlot"]')]
  if(slots.length!==6)issues.push(who+'expected six equipment slots')
  if(rack.dataset.count!==String(items.length)||rack.querySelectorAll('.g-equipped').length!==items.length)issues.push(who+'wrong equipment count')
  const rackBoxes=[],rows=[]
  const slotTypes=[[25,26,27,28],[29,30],[31,32],[10,21],[22],[23]]
  for(const [slot,button] of slots.entries()){
   const id=items.find(id=>slotTypes[slot]?.includes(id))
   const label=who+'slot '+slot
   const box=register(button,label,true,rackBoxes,bounds)
   if(!box)continue
   geometry.push([box.x,box.y,box.width,box.height])
   if(button.dataset.slot!==String(slot)||button.dataset.id!==String(10*i+slot))issues.push(label+' wrong slot code')
   if(!button.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)))issues.push(label+' blocked hit area')
   if(!rows.length||Math.abs(box.top-rows.at(-1)[0].top)>1)rows.push([])
   const row=rows.at(-1)
   if(row.length&&box.left<row.at(-1).right-1)issues.push(label+' reversed order')
   row.push(box)
   const text=button.getAttribute('aria-label')||''
   if(!text.trim())issues.push(label+' missing accessible description')
   if(id===undefined){
    if(!button.matches('.g-vacant:not(.g-equipped):not([data-item])')||!visible(button.querySelector('svg')))issues.push(label+' missing vacancy icon')
   }else{
    if(!button.matches('.g-equipped:not(.g-vacant)')||button.dataset.item!==String(id))issues.push(label+' wrong equipment')
    if(!text.includes(names[id]))issues.push(label+' missing item name')
    if(!visible(button.querySelector('.spell')))issues.push(label+' missing thumbnail')
   }
   const spent=(i===1||i===3)&&id>=25&&id<=28||i===2&&id===31
   const mark=button.querySelector('.g-mark')
   if(button.classList.contains('g-spent')!==spent||visible(mark)!==spent)issues.push(label+' spent state')
   if(spent)register(mark,label+' used',true,[],box)
  }
  const layout=rows.map(row=>row.length).join(',')
  if(layout!=='6'&&!(i&&innerWidth<=720&&layout==='3,3'))issues.push(who+'unexpected slot layout '+layout)
 }
 for(const selector of ['.scorebar','.field .message','.actions .energy','.actions .end','.handfoot','.field .quote','.field .insight','.actions .dossier']){
  register(document.querySelector(selector),selector,!['.field .quote','.field .insight','.actions .dossier','.handfoot'].includes(selector))
 }
 const choices=document.querySelectorAll('.field .choices button')
 if(choices.length!==({idle:0,skill:2,card:1,guard:3})[state])issues.push('wrong number of choices: '+choices.length)
 choices.forEach((button,i)=>register(button,'choice '+i))
 const hand=document.querySelectorAll('.handcard')
 if(hand.length!==5)issues.push('expected five hand cards')
 // Fanned card borders can overlap. Check each against the other controls,
 // and check that adjacent hand titles remain legible.
 const titles=[]
 hand.forEach((card,i)=>{
  register(card,'card '+i,true,[...boxes])
  register(card.querySelector('strong'),'title '+i,true,titles,card.getBoundingClientRect())
 })
 return {issues:[...new Set(issues)],geometry}
}

const read=f=>readFileSync(f,'utf8')
// Keep packaged fonts and illustrations, but always test the current CSS and JS.
const css=[...read('build.mjs').matchAll(/bundle\('(src\/[^']+\.css)'\)/g)].map(m=>read(m[1])).join('\n')
assert.ok(css.includes('.g-badge'),'Missing equipment styles')
const html=read('dist/index.html').replace(/<script>[\s\S]+?<\/script>/,'')
 .replace(/<style>([\s\S]*?)<\/style>/,(_,old)=>{
  const assets=[...old.matchAll(/(?:@font-face|:root)\{[^}]*?data:[^}]+\}/g)].map(m=>m[0]).join('')
  assert.ok(assets.includes('--han-'),'Missing embedded portraits')
  return '<style>'+assets+css+'\n*{animation:none!important;transition:none!important}</style>'
 })
const contents=read('src/main.js')+'\n;('+installFixture.toString()+')()'
const code=(await build({stdin:{contents,resolveDir:process.cwd()+'/src'},bundle:true,write:false,format:'iife'})).outputFiles[0].text
mkdirSync('checks',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 for(const [width,height] of sizes){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:width===1088?2:1})
  page.on('pageerror',err=>errors.push(width+' '+err.message))
  await page.context().setOffline(true)
  await page.route('file://**/index.html',r=>r.fulfill({contentType:'text/html',body:html}))
  await page.goto(new URL('../dist/index.html',import.meta.url).href)
  await seedCommander(page)
  await page.addScriptTag({content:'const EPITHETS=[],SCORE={},VOICES={},LINES={},SOUND="";'+code})
  await page.evaluate(()=>document.fonts.ready)
  const reference=new Map()
  for(const [kind,sets] of Object.entries({typical,full})){
   const problems=new Map()
   for(const state of ['idle','skill','card','guard']){
    const {issues,geometry}=await page.evaluate(inspect,{sets,state,names:world.cards})
    if(kind==='typical')reference.set(state,geometry.flat())
    else {
     const before=reference.get(state),now=geometry.flat()
     if(before.length!==now.length||before.some((v,i)=>Math.abs(v-now[i])>1))issues.push('slot or skill moved after equipment change')
    }
    for(const issue of issues)if(!problems.has(issue))problems.set(issue,state)
    if(state==='idle')await page.screenshot({path:'checks/board-'+width+'-'+kind+'.jpg',type:'jpeg',quality:95})
   }
   for(const [issue,state] of problems)errors.push(width+' '+kind+' '+state+' '+issue)
  }
  await page.close()
 }
}finally{await browser.close()}
assert.equal(errors.length,0,errors.join('\n'))
console.log(`Five public equipment racks fit at ${sizes.length} viewport sizes across ${8*sizes.length} layouts. Saved ${2*sizes.length} board screenshots.`)
