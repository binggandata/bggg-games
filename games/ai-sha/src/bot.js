import {SKILL} from './engine.js'
import {cards} from './catalog.js'
const weights=[7,9,6,3,4,8,5,2,4,7,3,5,6, 6,7,4,10,5,7,4,6,4,6,6,6, 5,6,4,5,5,6,5,5]

function gearValue(g,p,id){
 const hand=p.hand
 switch(id){
  case 25:return hand.some(t=>cards[t].kind==='谋略')?9:5
  case 26:return hand.some(t=>t===5||t===13)?9:5
  case 27:return hand.length<=3?7:4
  case 28:return hand.some(t=>t===6||t===7||t===17)?8:4
  case 29:return hand.length>g.handLimit(p)?8:4
  case 30:return hand.length<=4?9:5
  case 31:return p.ready<=g.round?9:4
  case 32:return hand.some(t=>t===1||t===12||t===16)?8:5
  default:return 0
 }
}

// Unknown seats can include an ally. Price in that risk before choosing a volley.
function volleyValue(g,p){
 let value=0
 for(const q of g.group(13)){
  const shown=g.insight.get(q.i)||[]
  const priority=p.camp===1&&q.lord?4:0
  const risk=shown.includes(16)?4:shown.includes(1)?2:0
  value+=priority+(g.knows(p,q)?5.2:3.2)+Number(q.hp===1)*2-q.armor*1.6-risk
 }
 return value
}

// Only use public state, card counts, past hits, and the acting player's private scan results.
export function chooseMove(g){
 const p=g.active, hand=p.hand
 const unknown=g.living.some(r=>!g.knows(p,r))
 const loaded=hand.some(c=>c===0||c===5)
 let best=0,action=null
 for(const index of [SKILL,...hand.keys()]){
  if(g.reason(index))continue
  const id=index===SKILL?p.effect:hand[index]
  for(const q of g.targets(index)){
   const known=g.knows(p,q)
   const friend=known&&q.camp===p.camp
   const roleBias=g.openTeams?0:p.camp===1&&q.lord?6.1:p.camp===2&&known&&!p.marked.includes(q.camp)?2:p.camp===0&&g.lord.hits.includes(q.i)?1.7:0
   const threat=roleBias+Number(known)*1.2+Number(p.hits.includes(q.i))*.4+q.score*.12+Math.random()*2.4
   const weak=q.max-q.hp
   const revealed=g.insight.get(q.i)||[]
   let value=0
   switch(id){
    case 'sameface':case 'soundtrack':case 'extend':value=14;break
    case 'fusion':value=loaded?23:14;break
    case 'retouch':
     if(friend)value=14+Number(q.overfit)*5+Number(q.muted)*4+Number(q.hand.length<=2)
     break
    case 'style':if(!friend)value=14+Number(cards[q.last]?.mode===(loaded?'图':'文'))*3;break
    case 'camera':if(!friend)value=14+Number(cards[q.last]?.kind==='攻击')*4;break
    case 'motion':if(!friend)value=14+Number(q.hand.length>0)*2+Number(!q.muted)*3+threat*.2;break
    case 'seek':case 'enrich':value=unknown?(known?0:24):(friend?0:14);break
    case 7:value=unknown?(known?0:22):(friend?0:12);break
    case 'interrupt':if(!friend)value=17+Number(!known)*3+Math.min(q.hand.length,2);break
    case 'retrieve':case 'protect':case 'mix':case 'memory':case 'agent':value=18;break
    case 'echo':value=14+weights[q.last??1];break
    case 'operate':if(!friend)value=16+threat+q.armor;break
    case 'sculpt':value=q.armor?6:18;break
    case 'listen':if(!friend)value=16+q.hand.length;break
    case 'clinic':if(friend)value=(q.hp<=2?23:10)+weak+Number(q.lord);break
    case 'share':
     if(friend)value=p===q?(loaded?15:19):17+(q.hand.length<=2?3:0)
     break
    case 'complete':value=loaded&&!hand.includes(1)&&![0,5].includes(p.previous)?4:18;break
    case 'swift':case 'compact':case 'paint':value=18;break
    case 'cite':
     if(!friend)value=17+Number(!known)*3+(g.sealUntil(q)?4:0)+threat*.25
     break
    case 'twin':case 6:value=loaded?16:4;break
    case 10:
     if(!p.sparse||!g.openTeams&&g.living.some(r=>g.distance(p,r)>1&&g.knows(p,r)&&p.camp!==r.camp))value=15
     break
    case 13:value=volleyValue(g,p);break
    case 14:{
     const team=g.group(14)
     value=team.reduce((v,r)=>v+(r.armor<2?3:1.2)+Number(r.hp<=2)*1.5,0)
     break
    }
    case 15:
     if(!friend)value=2.5+threat+(q.activation?5:q.compute||q.link||q.storage?4:q.sparse||q.sandbox?3:q.bow?2:0)
     break
    case 17:value=17;break
    case 18:value=30;break
    case 19:if(!friend)value=4+threat+Number(q.cache);break
    case 20:if(friend)value=14+Number(p===q)+Number(q.overfit)*2+Number(g.order(q)>g.order(p));break
    case 21:if(!p.bow||g.openTeams||g.living.some(r=>g.distance(p,r)===1&&r.armor))value=16;break
    case 22:value=17;break
    case 23:value=p.ready<=g.round?26:p.ready<=g.maxRounds?3:0;break
    case 24:if(!friend)value=4.5+threat+(q.hand.length===1?1:0);break
    case 25:case 26:case 27:case 28:case 29:case 30:case 31:case 32:{
     const slot=cards[id].slot,old=p[slot]
     const worth=gearValue(g,p,id)
     if(!old||(!p[slot+'Used']&&worth>gearValue(g,p,old)))value=24+worth
     break
    }
    case 9:if(!friend)value=5.1+threat+(loaded?1.8:0)-(revealed.includes(12)?3:0);break
    case 11:if(!friend)value=3.8+threat+(revealed.includes(1)?3:0);break
    case 0:case 5:
     if(!friend)value=6+threat+weak*.2-Math.max(0,q.armor-Number(id===0&&p.sparse))*1.3+Number(id===5)*1.4+(q.hand.length?0:1)+Number(q.hp===1)*.9-(revealed.includes(16)?3:revealed.includes(1)?1.5:0)
     break
    case 2:
     if(friend)value=(q.lord?7:3.4)+weak*1.5+(p===q?.7:0)+(q.hp<=1?3:0)
     break
    case 3:value=hand.length<=3?7.6:(!loaded?5.7:2);break
    case 4:if(!friend)value=3.3+threat;break
    case 8:if(friend)value=(q.lord?6:3.1)+weak*.8+Number(p===q)-q.armor;break
   }
   if(value&&[4,9,11,15,19,24].includes(id)&&q.sandbox)value*=.45
   if(value>best){best=value;action=[index,q.i]}
  }
 }
 return action
}
export function autoMove(g){
 if(g.over)return false
 if(g.pending){
  const q=g.players[g.pending.target],p=g.players[g.pending.source]
  if(g.pending.kind==='guard'&&g.pending.answers.includes(1)&&(p.lost>=2||g.knows(q,p)&&p.camp===q.camp))return g.react(true,q.hand.indexOf(1))
  const saver=g.players[g.pending.seat??0]
  return g.react(g.pending.kind!=="save"||q===saver||(g.knows(saver,q)&&saver.camp===q.camp))
 }
 const move=chooseMove(g)
 const h=g.active.hand
 if(move){
  const options=move[0]===SKILL?g.options():[]
  const value=o=>o.reduce((sum,id)=>sum+(id===2&&g.active.hp<=2?11:weights[id])-(h.includes(id)?1.1:0),0)
  const reverse=['protect','sculpt'].includes(g.active.effect)?-1:1
  const k=options.map((o,i)=>[value(o)*reverse,i]).sort((a,b)=>b[0]-a[0])[0]?.[1]||0
  return g.play(...move,k)
 }
 return g.end([...h.keys()].sort((a,b)=>weights[h[a]]-weights[h[b]]).slice(0,Math.max(0,h.length-g.limit)))
}
