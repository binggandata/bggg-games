import {Vector3} from 'three'
import {dist} from './data.js'

export const identifyDistance=12
const point=new Vector3(),direction=new Vector3()

// Combat visibility is the guard's view of the player, sampled before the
// guard moves. HUD contacts need this frame's camera (crouch, jump, ADS).
function exposed(g,b,height){
  point.set(b.x,height,b.z)
  direction.subVectors(point,g.cam.position)
  point.project(g.cam)
  if(!(Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<1))return false
  const d=direction.length()
  return g.phys.ray(g.cam.position,direction.normalize(),d)>=d-.02
}
export function cameraSight(g,b){
  return exposed(g,b,b.boss?2.1:1.31)||exposed(g,b,b.boss?3.02:1.63)
}

// Deliberately ignore the AI squad's exact spots, last hit and cached scan
// flags. A hacked guard is temporarily allied. Distillation snapshots are
// drawn separately at the sampled coordinates, never the current position.
export function mapContact(g,b){
  return b.hp>0&&(b.hacked||g.active(0)||dist(g.p,b)<=24&&cameraSight(g,b))
}
