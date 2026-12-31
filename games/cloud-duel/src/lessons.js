import {getFighterDefinition} from './sbf/roster'

// These checks run on the same fixed ticks as combat, never on DOM key events.
export function lessons(h){
 const [spell,dash,rise,ward]=h.arts.map(a=>a.label)
 const active=move=>({events})=>events.some(e=>e.type==='attack-active'&&e.move===move)
 const hit=type=>({events})=>events.some(e=>e.type==='hit'&&e.source===type)
 return [
  {id:'move',title:'左右移动',keys:'left / right',goal:'按住任一方向，移动一小段',tip:'你是青色 1P。把对手打出场外两次就能赢。',hint:'按住方向不松手，直到走出几步。',
   check:({me})=>Math.abs(me.position.x+213)>85},
  {id:'jump',title:'二段跳',keys:'jump · jump',goal:'起跳后，在空中再跳一次',tip:'松开再按第二次。留一次跳跃，掉下平台时可以自救。',hint:'落地再试。第一跳后稍等一下，再按一次跳跃。',
   check:({events})=>events.some(e=>e.type==='jump'&&e.sound==='double-jump')},
  {id:'drop',title:'穿过浮台',keys:'down',goal:'站在上层浮台，按下穿到主台',tip:'主台是实心的。看准脚下亮线，找好落点。',hint:'松开其他按键，再单按下方向。位置不对可点重练。',
   check:({me,controls,history})=>{
     if(controls.pressed.has('down')&&me.position.y>160)history.drop=true
     return history.drop&&me.grounded&&me.position.y<=me.size.height/2+1
   }},
  {id:'jab',title:'近身攻击',keys:'attack',goal:'靠近陪练，出手命中一次',tip:'头像旁是受击百分比。数字越高，越容易被击飞。',hint:'面对陪练，靠近后松开方向键再打。也可以重练归位。',
   check:hit('melee')},
  {id:'bolt',title:'远攻 · '+spell,keys:'special',goal:'松开方向，用法宝击中陪练',tip:'站在同一高度，面朝对手。远处也能累积受击百分比。',hint:'只按法宝键，等法宝飞到对面。若已错位，点重练。',
   check:hit('projectile')},
  {id:'dash',title:'突进 · '+dash,keys:'right + special',goal:'按住向右，再按法宝',tip:'突进可以追击。靠近边缘时，注意别冲出场外。',hint:'先按住右方向不松，再按法宝。不要同时按跳跃。',
   check:active('side-special')},
  {id:'ward',title:'绝技 · '+ward,keys:'down + special',goal:'按住下方向，再按法宝',tip:h.style,hint:'站稳后按住下方向，不要松开，再按一次法宝。',
   check:active('down-special')},
  {id:'guard',title:'护盾防御',keys:'shield',goal:'站稳后按住护盾半秒',tip:'护盾会消耗头像下的护盾条。松开后会逐渐恢复。',hint:'松开方向键，站在地面上持续按住护盾。',
   check:({me,history})=>(history.guard=me.state==='shield'?(history.guard||0)+1:0)>=27},
  {id:'throw',title:'抓取与投掷',keys:'grab · right',goal:'贴身抓住陪练，再向右投出',tip:'抓取可以破防。抓住后按方向决定投向，也可等自动投出。',hint:'点重练回到近处。先不按方向，单按抓取。',
   check:({events})=>events.some(e=>e.type==='throw')},
  {id:'rise',title:'回场 · '+rise,keys:'right + rise',goal:'向右升空，落回主台',tip:'向右和回场一起按，继续向右飞。贴住边缘时按跳跃。',hint:'在左下方按右和回场，保持向右。点重练可以再试。',
   check:({events,me,history})=>{
     if(active('up-special')({events}))history.rose=true
     return history.rose&&me.grounded&&me.position.y>=me.size.height/2-1
   }}
 ]
}

export function practiceSpawns(id,arena,heroes){
 let x=-213,y=0,other=213
 if(id==='jab'||id==='throw'||id==='ward'){x=-35;other=35}
 if(id==='bolt'){x=-143;other=143}
 if(id==='dash'){x=-100;other=100}
 if(id==='drop'){
   const p=arena.tiles.filter(([,top])=>top>0).sort((a,b)=>a[1]-b[1])[0]
   x=p[0];y=p[1];other=x<0?230:-270
 }
 if(id==='rise'){
   const [center,top,width]=arena.tiles.find(([cx,cy])=>cx<0&&cy<0)
   x=center+width/2-68;y=top
 }
 return heroes.map((h,i)=>({x:i?other:x,y:(i?0:y)+getFighterDefinition(h.id).size.height/2}))
}
