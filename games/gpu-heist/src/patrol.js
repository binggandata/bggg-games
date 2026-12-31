import {dist} from './data.js'

// Eight security assignments on each side. The first five watch the
// transfer yard and the card store, the last three patrol the outer ring.
const positions=[
  [65,-16,0],[72,-21,1],[84,-16,2],[77,-29,0],
  [83,-39,3],[39,-38,1],[30,36,0],[70,25,2]
]
export const securityPosts=[-1,1].flatMap(s=>positions.map(([x,z,k])=>[s*x,z,k]))
export function patrol(g,b){
  if(g.staging||g.amnesiaUntil>g.t||b.stun||b.aggro||b.hacked||b.glitched||b.recall||b.link)return
  const s=Math.sign(b.startX),i=b.securityIndex%8,wing=s<0?0:1
  const taken=g.cards[wing].taken
  // A card theft draws the local freight team out towards the return
  // route. They walk it from their posts and can be intercepted en route.
  const deploy=i===6&&taken?1:i===7&&g.cards[wing].auth.done?2:0
  let state=b.patrol
  if(!state||state.deploy!==deploy||state.map!==g.phys){
    const goal=deploy===1?{x:s*12,z:19}:deploy===2?{x:s*64,z:3}:
      {x:b.startX,z:b.startZ}
    b.patrol=state={goal,deploy,map:g.phys,path:[],side:1,next:deploy?0:g.t+(b.i%6)*.35}
  }
  const path=state.path
  while(path.length&&dist(b,path[0])<.18)path.shift()
  if(!path.length&&g.t>=state.next){
    const {goal}=state
    const d=dist(goal,b)
    const to=d>6?goal:{x:goal.x+(i%2?3:0)*state.side,z:goal.z+(i%2?0:3)*state.side}
    state.side*=-1
    state.next=g.t+4.3+(b.i%4)*.54
    state.path=g.phys.path(b,to)
  }
  return state.path[0]
}
