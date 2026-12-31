import {cards,world} from './catalog.js'

// Generative-media skills use the same finite deck as normal draw and play.
// A copy takes an existing card via supply(), including its depletion rule.
export function resolveExtra(g,p,q,option){
 const fx=(info,kind='magic')=>Object.assign(g.recent,{info,kind})
 function gain(id,verb){
  g.supply(p,id)
  return g.privateText([p],verb+world.cards[p.hand.at(-1)],'获得 1 张牌')
 }
 switch(p.effect){
  case 'sameface':{
   const copied=gain(p.hand[option],'复制')
   g.draw(p)
   fx(copied+' · 摸 1 张')
   break
  }
  case 'retouch':{
   const cleansed=[q.overfit?'过拟合':'',q.muted?'插话':''].filter(Boolean)
   if(q.overfit)g.detach(q,'overfit')
   q.muted=false
   g.draw(q,2)
   fx((cleansed.length?'解除'+cleansed.join('、')+' · ':'')+'摸 2 张','defend')
   break
  }
  case 'style':{
   const mode=cards[q.last]?.mode
   if(mode){
    const derived=gain({文:0,图:12,音:1}[mode],'参考「'+mode+'」获得')
    g.draw(p)
    fx(derived+' · 摸 1 张')
   }else{
    g.draw(p,2)
    fx('暂无参考 · 摸 2 张')
   }
   break
  }
  case 'fusion':
   p.boost=true
   g.ap++
   fx('下次攻击 +1 · 算力 +1')
   break
  case 'camera':{
   const gained=gain(cards[q.last]?.kind==='攻击'?5:0,'复现')
   g.draw(p)
   fx(gained+' · 摸 1 张')
   break
  }
  case 'soundtrack':{
   g.supply(p,1)
   g.supply(p,7)
   fx(g.privateText([p],p.hand.slice(-2).map(id=>world.cards[id]).join(' + '),'获得 2 张牌'))
   break
  }
  case 'extend':
   g.ap++
   fx(gain(p.previous,'续写')+' · 算力 +1')
   break
  case 'motion':{
   const discard=q.hand.length>0
   if(discard)g.remove(q,Math.floor(Math.random()*q.hand.length))
   q.muted=true
   fx('下次攻击 −1'+(discard?' · 手牌 −1':''))
   break
  }
  default:return false
 }
 return true
}
