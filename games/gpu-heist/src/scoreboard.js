import {glitchedPortrait} from './avatars.js'

// Convert each altered face to an image URL once for the DOM roster.
const altered=new WeakMap()
const field=(tag,cls,label)=>{
  const n=document.createElement(tag)
  n.className=cls
  if(label!=null)n.textContent=label
  return n
}

function bodyRow(g,u,portraits){
  const row=document.createElement('div'),pic=portraits[u.name].cloneNode()
  const hp=document.createElement('small')
  const waiting=u.respawnAt>g.t&&!u.disconnected?Math.ceil(u.respawnAt-g.t)+'秒':'离线'
  hp.textContent=u.hp>0?Math.ceil(u.hp)+' HP':waiting
  hp.dataset.health=Math.ceil(u.hp)
  if(u.hp<=0)row.style.opacity='.42'
  if(u.hacked&&u.hp){
    row.style.background='#62ffdc20'
    row.style.color='#8fffea'
  }
  if(!g.lab){
    row.append(pic,u.name+(u===g.p?'  (你)':u.hacked?' · 策反':''))
    if(u.ally&&u.hp){
      const job=document.createElement('span')
      job.className='assignment'
      job.textContent=g.staging?u.role:u.task
      row.append(job)
    }
    row.append(hp)
    return row
  }

  if(u.glitched&&u.hp){
    const img=portraits[u.name]
    if(!altered.has(img))altered.set(img,glitchedPortrait(u.name,img).toDataURL())
    pic.src=altered.get(img)
  }
  const me=u===g.p
  const role=me?'你':u.ally?(g.staging?u.role:u.task):'守卫'
  const state=!u.hp?'':u.hacked?'已策反':u.training?'训练中':u.glitched?'失智':u.link?'蒸馏中':''
  row.className='statRow'+(me?' playerRow':'')
  if(u.stacks)row.dataset.shift=u.stacks>0?'gain':'loss'
  const id=field('span','actorName',u.name)
  const status=field('span','assignment',role)
  if(state){
    row.dataset.state=state
    if(role===state||role===state.slice(0,2))status.textContent=''
    else status.append(' · ')
    status.append(field('b','condition',state))
  }
  const identity=field('span','identity')
  identity.append(id,status)
  hp.textContent=u.hp>0?Math.ceil(u.hp):waiting
  hp.style.setProperty('--health',100*Math.max(0,u.hp)/u.max+'%')
  row.append(pic,identity,hp)
  for(const stat of ['power','speed','mind']){
    const value=field('span','rating',u.stats[stat])
    row.append(value)
  }
  return row
}

export function drawRoster(g,container,portraits){
  const rows=document.createDocumentFragment()
  const security=g.bots.filter(b=>b.security)
  for(const [i,list] of [[0,[g.p,...g.allies]],[1,g.bots.filter(b=>!b.boss&&!b.security)]]){
    const col=document.createElement('div')
    const heading=document.createElement('h3')
    heading.textContent=(i?'敌方主力':'我方小队')+'  ·  '+list.filter(b=>b.hp>0).length+' / '+list.length
    if(i)heading.append(field('span','securityCount','安保 '+security.filter(b=>b.hp).length+' / '+security.length))
    col.append(heading)
    if(g.lab){
      const labels=field('div','statRow columnNames')
      for(const text of ['特工 / 状态','HP','算力','带宽','推理'])labels.append(field('span','',text))
      col.append(labels)
    }
    for(const u of list)col.append(bodyRow(g,u,portraits))
    rows.append(col)
  }
  container.replaceChildren(rows)
  const bar=document.getElementById('security')
  const cells=security.map(b=>{
    const item=field('span',null,b.name.slice(2))
    item.className=!b.hp?'lost':b.hacked?'turned':b.glitched?'dazed':''
    item.style.setProperty('--hp',100*b.hp/b.max+'%')
    item.setAttribute('aria-label',b.name+' 剩余生命 '+Math.ceil(b.hp))
    return item
  })
  bar.replaceChildren(field('b','securityLabel','安保'),...cells)
}
