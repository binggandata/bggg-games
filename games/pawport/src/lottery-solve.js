// Injected into the smoke test. The game itself only includes lottery.js.
function solveLottery(j,move,tick){
 const digits=j.a.slice(0,-2);
 if(j.work.item&&j.work.where!==0)move('work',0);
 const current=j.work.parts.slice(0,-2);
 let keep=0;
 while(keep<current.length&&current[keep]===digits[keep])keep++;
 for(let i=current.length;i>keep;i--)move('press',0);
 for(const k of digits.slice(keep))move(k,0);
 move('work',1);
 for(const k of j.a.slice(-2))if(!j.work.parts.includes(k))move(k,1);
 move('press',1);tick(1.2);
 move('work',3)
}
