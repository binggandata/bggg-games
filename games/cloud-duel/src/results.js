import {colors,face} from './lobby.js'

const repeat=(count,draw)=>Array.from({length:count},(_,i)=>draw(i)).join('')
const icon=paths=>`<svg aria-hidden="true" viewBox="0 0 32 32">${paths}</svg>`
const location=icon('<path d="M2 25 13 5l7 13 4-7 6 14ZM9 13l4 2 3-3M16 25l5-9"/>')
const clock=icon('<circle cx="16" cy="16" r="12"/><path d="M16 8v9l5 3"/>')
const replayIcon=icon('<path d="M5 13a11 11 0 1 1 1 11M5 5v8h8"/>')
const backIcon=icon('<path d="M13 6 3 16l10 10M4 16h25"/>')
const sword=`<svg class="blade" viewBox="0 0 246 26" aria-hidden="true">
 <path d="M0 13 43 10 177 10 186 13 177 16 43 16Z" fill="currentColor" opacity=".45"/>
 <path d="M1 13H230M180 3l11 10-11 10 17-10Z"/>
 <path d="M193 4l8 9-8 9 15-9ZM207 13l7-4 10 4-10 4ZM222 13l12-6 12 6-12 6Z" fill="currentColor" stroke="none"/>
</svg>`

// Gilded compass engraved around the edge of the winner's portrait.
function halo(){
 return `<svg class="honor-ring" aria-hidden="true" viewBox="-400 -400 800 800">
   <circle r="379" opacity=".8"/><circle r="371" stroke-width="2.5"/><circle r="364" stroke-dasharray="1 5"/>
   <circle r="327"/><circle r="322" stroke-width="1.5"/>
   ${repeat(8,i=>`<g transform="rotate(${i*45})">
     <path d="M0 -397 12 -371 0 -341 -12 -371Z M0 -388 6 -371 0 -353 -6 -371Z" fill="currentColor" fill-rule="evenodd"/>
     <path d="M0 -340 5 -328 0 -310 -5 -328Z" fill="currentColor"/>
     <g transform="rotate(22.5)" stroke-width="3.7" stroke-linecap="butt">
      ${repeat(3,j=>`<path transform="translate(0 ${-(335+j*9)})" d="${(i>>j)&1?'M-19 0H19':'M-19 0H-3M3 0H19'}"/>`)}
     </g>
     ${repeat(2,n=>`<g transform="scale(${n?-1:1} 1)">${repeat(9,j=>`<path transform="rotate(${4+j*1.75})" d="M0 -360V-${j%4?352:338}"/>`)}</g>`)}
   </g>`)}
 </svg>`
}

function light(){
 // Fixed positions keep the layout deterministic. Only the small glints move.
 const sparks=repeat(40,i=>{
   const x=(i*359)%710,y=(i*137)%790
   if(x>190&&x<525&&y<505)return ''
   return `<i style="left:${x}px;top:${y+66}px;--r:${2+i%5}px;--delay:-${(i*.73).toFixed(2)}s"></i>`
 })
 return `<svg class="gold-stream" viewBox="0 0 850 450" aria-hidden="true">
  <defs>
    <linearGradient id="flow" x2="1" y2=".25"><stop stop-color="#de9637"/><stop offset=".23" stop-color="#fff1bd"/><stop offset=".45" stop-color="#ffb33d"/><stop offset=".7" stop-color="#ffecac"/><stop offset="1" stop-color="#fa9323" stop-opacity="0"/></linearGradient>
  </defs>
  <g stroke="url(#flow)" stroke-width="1.4">
   <path d="M-30 389 Q45 276 257 283T760 67 Q624 251 259 289T-30 389Z" opacity=".54" fill="url(#flow)" stroke="none"/>
   <path d="M-10 375 Q82 280 292 284 T794 33"/>
   <path d="M-30 383 C211 231 418 406 802 18" opacity=".6"/>
   <path d="M-40 406 C111 252 435 425 855 0" stroke-dasharray="4 5" opacity=".6"/>
   <path d="M-48 243 Q216 376 465 266 T858 140"/>
   <path d="M-40 215 Q188 383 467 270 T894 118" opacity=".4"/>
   <path d="M-55 190 Q156 380 479 261 T862 121" stroke-dasharray="1 4" stroke-width="2"/>
  </g>
 </svg><div class="embers" aria-hidden="true">${sparks}</div>`
}

function insignia(rank){
 const leaf=`<g stroke="none" fill="currentColor">
  <path d="M40 57C16 53 10 37 13 19C9 37 14 55 40 57"/>
  <path d="M13 28Q9 17 18 10Q19 18 13 28M13 36Q4 31 5 20Q12 25 13 36M13 37Q12 26 22 23Q20 32 13 37M17 45Q7 43 3 33Q12 36 17 45M18 45Q14 36 23 32Q23 39 18 45M25 52Q13 53 9 45Q18 46 25 52M26 52Q19 44 25 39Q29 46 26 52M35 56Q26 63 18 56L35 56Z"/>
 </g>`
 return `<span class="insignia">${rank<=3?`<svg aria-hidden="true" viewBox="0 0 84 66">${leaf}<g transform="translate(84 0)scale(-1 1)">${leaf}</g></svg>`:''}<b>${rank}</b></span>`
}

const seat=(slot,tag)=>`<span class="seat-id" style="--seat:${colors[slot]}">${tag(slot)}</span>`
function scoreRow(row,order,roster,tag){
 const {slot,rank,damage,hits,kos,stocks}=row
 const hero=roster[slot]
 return `<tr data-rank="${rank}" data-slot="${slot}" style="--order:${order}">
   <td>${insignia(rank)}</td>
   <th scope="row"><div class="result-person">
    <span class="face" style="${face(hero)}"></span>
    <span class="result-id"><strong>${hero.name}</strong>${seat(slot,tag)}</span>
   </div></th>
   <td>${hits}</td><td>${kos}</td><td class="inflicted">${Math.round(damage)}<small>%</small></td>
   <td><div class="gems" aria-label="剩余 ${stocks} 命">${repeat(2,i=>`<i class="${i<stocks?'lit':''}"></i>`)}<span>${stocks}</span></div></td>
 </tr>`
}

export function displayResults(root,{standings,roster,tag,arena,durationMs,suddenDeath,replay,back}){
 const {slot}=standings[0],champion=roster[slot]
 const seconds=Math.round(durationMs/1000)
 const timer=[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
 const count=standings.length
 root.dataset.players=count
 root.style.setProperty('--battlefield','var(--'+arena.id+')')
 root.innerHTML=`
   <div class="result-landscape"></div>
   <div class="champion">
     <div class="winner-art face" style="${face(champion)}"></div>
     <div class="patina"></div>
     ${halo()}${light()}
     <div class="laureate"><strong>魁首</strong><span aria-hidden="true">云巅</span></div>
     <div class="winner-sign">
       <div class="victor-name">${champion.name}</div>
       <div class="school-line">${seat(slot,tag)}${champion.school}<i></i>${champion.realm}</div>
     </div>
   </div>
   <div class="report">
     <h1 id="report-title">${sword}<span>斗法战报</span>${sword}</h1>
     <div class="match-facts">
       <span>${location}${arena.name}</span><i></i><span>${count} 人混战${suddenDeath?' · 决胜局':''}</span><i></i><span>${clock}${timer}</span>
     </div>
     <table class="scores" aria-label="斗法排名及战绩">
       <thead><tr><th>名次</th><th>修士</th><th>命中</th><th>击飞</th><th>造成伤害</th><th>余命</th></tr></thead>
       <tbody>${standings.map((r,i)=>scoreRow(r,i,roster,tag)).join('')}</tbody>
     </table>
     <div class="report-actions">
       <button id="return-lobby" aria-label="返回选人" aria-keyshortcuts="Escape">${backIcon}返回选人<kbd>Esc</kbd></button>
       <button id="rematch" class="action" aria-label="再来一局" aria-keyshortcuts="R">${replayIcon}再来一局<kbd>R</kbd></button>
     </div>
   </div>`
 root.querySelector('#rematch').onclick=replay
 root.querySelector('#return-lobby').onclick=back
 root.hidden=false
 root.querySelector('#rematch').focus({preventScroll:true})
}
