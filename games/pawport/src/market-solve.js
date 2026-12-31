// Smoke-test helper. Leave the bell to the caller, as in the other scenes.
function solveMarket(j,move,tick){
 if(!j.revised){
  for(const k of j.a.slice(0,-1))move(k,0);
  move('press',0);tick(1.1);
  move('work',1)
 }
 move(j.a.at(-1),1);move('work',3)
}
