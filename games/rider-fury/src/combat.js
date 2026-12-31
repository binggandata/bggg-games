// Swing timings in seconds. Simulation and the articulated rider share the same contact point.
export const KICK=8, FIST=9
export const moves={
  0:{label:'锁链',wind:.22,recover:.33,reach:3.55,depth:2.8,force:9,power:16},
  1:{label:'挥棒',wind:.135,recover:.225,reach:2.38,depth:1.7,force:10,power:15},
  2:{label:'电棍',wind:.16,recover:.27,reach:2.13,depth:1.5,force:6,power:13},
  3:{label:'重锤',wind:.31,recover:.43,reach:2.34,depth:1.6,force:22,power:28},
  8:{label:'侧踹',wind:.175,recover:.335,reach:1.93,depth:1.32,force:23,power:13,damage:23,cd:.66},
  9:{label:'直拳',wind:.085,recover:.19,reach:1.59,depth:1.16,force:6,power:9,damage:16,cd:.34}
}
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.s-a.s)
export const available=a=>!a.out&&!a.done&&!a.inv
export function reaches(a,b,w,side=0){
  const m=moves[w], x=b.x-a.x, z=b.s-a.s
  return Math.abs(a.y-b.y)<.95&&(!side||x*side>.18)&&Math.abs(z)<=m.depth&&Math.hypot(x,z*.87)<=m.reach
}
export function windUp(a,w,side,wind=moves[w].wind,aim=null){
  a.aim=aim?Math.max(-.67,Math.min(.67,(aim.s-a.s)/Math.max(1,Math.abs(aim.x-a.x)))):0
  a.swing=w;a.side=side;a.wind=wind;a.warn=wind
  a.attack=wind+moves[w].recover
}
export function phase(a){
  if(!a.attack||!moves[a.swing])return 0
  // 0 -> 1 (impact) -> 2 (settle)
  return a.warn?1-a.warn/a.wind:2-a.attack/moves[a.swing].recover
}
