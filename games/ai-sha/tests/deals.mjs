// A normal five-seat deal with the commander at the bottom, an unblocked
// adjacent attack and two image cards. Keep the production turn rules intact.
export function seedCommander(page){
 return page.evaluate(()=>{
  let seed=17
  Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 })
}
