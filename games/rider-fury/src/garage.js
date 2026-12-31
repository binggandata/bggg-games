import {bikes} from './race.js'
import {icon} from './icons.js'
import {skins,cssColor,dress} from './outfit.js'
const names={bike:'车辆',skin:'皮肤'}
export const garageMarkup=`<div class="garage-grid"><div class="bikeview"><canvas></canvas><div class="small">${icon('spin')} 拖动旋转</div></div>
<div class="garage-list"><div class="tabs">${Object.entries(names).map(([id,l])=>`<button data-tab="${id}">${l}</button>`).join('')}</div><div class="garage-options"></div></div></div><div id="fitted"></div>`
export class Loadout{
  constructor({bike,skin}){
    this.draft={bike,skin};this.tab='bike'
  }
  get spec(){return dress(bikes[this.draft.bike],this.draft.skin)}
  showTab(tab){
    this.tab=tab
    for(const el of document.querySelectorAll('[data-tab]'))el.classList.toggle('current',el.dataset.tab===tab)
    const options=document.querySelector('.garage-options')
    options.className='garage-options list-'+tab
    if(tab==='bike')options.innerHTML=bikes.map((b,i)=>`<button class="bikechoice" data-choice="${i}" style="--paint:${cssColor(b.color)}"><strong>${b.electric?'EV':b.no}</strong><span>${b.name} ${b.electric?'':b.type}<small>${b.label}</small></span></button>`).join('')+'<div class="stats"></div>'
    if(tab==='skin')options.innerHTML=skins.map((s,i)=>`<button class="suit" data-choice="${i}" style="--paint:${cssColor(s.suit)};--trim:${cssColor(s.accent)}">
      <svg viewBox="0 0 80 76" aria-hidden="true"><path fill="var(--paint)" stroke="#080f1c" stroke-width="3" d="M28 6Q40 17 52 6L65 11 78 50 65 56 56 33 58 69H22L24 33 15 56 2 50 15 11Z"/>
      <path d="m16 11 11-4 12 12L25 21l-7 13-8-3zm48 0L53 7 41 19l14 2 7 13 8-3zM22 54h36v12H22z" fill="var(--trim)"/>
      <path d="M23 49h34" stroke="#fff" stroke-width="3"/><text font-size="11" x="40" y="37" text-anchor="middle" font-weight="1000" fill="${s.ink}">${['53','MT','闪购','JD'][i]}</text></svg>
      <span>${s.name}<small>${s.note}</small></span></button>`).join('')
    return this.draft[tab]
  }
  update(i,garage){
    const {tab,draft}=this
    if(draft[tab]!==i){
      draft[tab]=i
      garage?.select(this.spec)
    }
    const b=this.spec,stats=document.querySelector('.stats')
    if(stats)stats.innerHTML=[['极速',Math.round(b.top*3.6),280,' km/h'],['加速',b.accel,28,''],['操控',b.steer,13,''],['耐久',b.hp,150,'']].map(([s,v,m,u])=>`<div class="stat">${s}<b>${v}${u}</b></div><div class="meter"><i style="width:${v/m*100}%"></i></div>`).join('')
    document.querySelector('#fitted').innerHTML=`${icon("bike")} <strong>${b.name} ${b.type}</strong> <em>/</em> ${b.skin.name}`
    document.querySelector('.garage-note').textContent=b.electric?'电驱快起步，氮气恢复更快':'车辆性能为游戏设定'
  }
}

