// Regression checks for stealth, held interactions and pointer lock fallback.
export function skillsAndMap(){
  const {g}=window.testGame
  const a=g.agent
  if(a.name!=='Kimi')throw Error('Select Kimi for this scenario')
  const V=g.cam.position.constructor
  const check=(ok,msg)=>{if(!ok)throw Error(msg)}
  const input={keys:new Set(),stick:{x:0,y:0},touch:false,fire:false,aim:false,take:false}
  const step=(frames=1)=>{while(frames-->0)g.tick(1/60,input)}
  g.reset(a)
  const p=g.p,b=g.bots[0],mate=g.allies[0]
  // A mid-volley cloak must break both the current target and the burst,
  // including a round that has already left the muzzle.
  b.target=p;b.aggro=5;b.burst=2
  const bolt=()=>g.fx.bolt(new V(0,1,22),new V(0,0,1),'#ff774f',16,10,5,b)
  bolt();g.cast()
  check(!b.target&&!b.burst&&!b.aggro,'enemy retained lock on cast')
  const hp=p.hp
  step(14)
  check(p.hp===hp&&!g.damage,'pre-cast projectile damaged Kimi')
  g.hurt(85)
  check(p.hp===hp,'damage fallback missed cloak')
  // The round should pass through the player, not get absorbed as if by a shield.
  mate.x=0;mate.z=25.4
  const before=mate.hp
  bolt()
  for(let i=0;i<16;i++)g.fx.tick(1/60,g)
  check(p.hp===hp&&mate.hp<before,'crossfire did not pass through Kimi')
  input.fire=true;step(14);input.fire=false
  check(p.ammo[0]<30&&g.active(2),'firing broke stealth')
  step(451)
  check(g.active(2)&&g.bots.every(e=>e.target!==p)&&p.hp===hp,'cloak ended before 8 seconds')
  step()
  check(!g.active(2),'cloak did not expire')
  g.hurt(9)
  check(p.hp===hp-9,'Kimi still immune after skill')
  g.cast()
  check(!g.active(2),'cooldown bypassed')
  g.reset(a)
  for(const u of g.allies){u.hp=0;u.model.root.visible=false}
  const shooter=g.bots[0]
  Object.assign(shooter,{x:0,z:18,cd:0,aggro:4})
  step()
  check(shooter.target===g.p,'no initial target')
  g.cast()
  step(450)
  check(!shooter.target&&g.p.hp===g.p.max,'aim or damage while invisible')
  step(55)
  check(shooter.target===g.p,'enemy did not reacquire after expiry')
  g.reset(a)
  const A=g.cards[0],B=g.cards[1],C=g.cards[2]
  const stand=o=>Object.assign(g.p,{x:o.x,z:o.z+1.5})
  check(g.trail.length>1&&Math.abs(B.x-A.x)>100,'expanded route not initialized')
  input.keys.add('KeyE')
  stand(B);step(125)
  check(g.count===0&&!B.auth.done,'was able to skip terminal')
  stand(C);step(125)
  check(!C.taken,'boss gate bypass')
  stand(B.auth);step()
  check(!g.count&&B.auth.done&&!A.auth.done,'terminal is not side specific')
  // Test uninterrupted terminal timing by using the player's stealth
  // window in both guarded storage rooms. No changes to combat or HP.
  g.cast()
  stand(B);step(65)
  check(g.progress>.5&&!g.count,'read progress missing')
  input.keys.clear();step()
  check(g.progress===0&&!g.count,'release should reset timer')
  input.keys.add('KeyE')
  step(80)
  g.p.z+=4;step()
  check(!g.progress&&!g.count,'left the area but kept reading')
  stand(B);step(119)
  check(!g.count,'early pickup')
  step()
  check(g.count===1&&B.taken&&!g.boss&&g.p.bombs===3,'B-first pickup failed')
  input.keys.clear();input.touch=true
  stand(A.auth);step()
  stand(A);step(120)
  check(A.taken&&g.count===2&&g.boss?.hp>0&&g.p.bombs===3,'touch read or boss failed')
  stand(C);step(121)
  check(!C.taken,'live boss allowed C pickup')
  g.reset(a)
  check(!A.auth.done&&!B.auth.done&&!g.count&&!g.progress&&!g.p.active,'stale round state')
  return 'cloak, projectile passthrough, expiry, both terminal gates, hold cancellation, B-first & touch OK'
}

export async function pointerCheck(page){
  const coords=()=>page.evaluate(()=>[testGame.g.p.yaw,testGame.g.p.pitch])
  await page.mouse.move(410,306)
  const before=await coords()
  await page.mouse.move(535,377,{steps:4})
  const after=await coords()
  if(Math.abs(before[0]-after[0]-.2875)>.003||Math.abs(before[1]-after[1]-.1633)>.003)throw Error('mouse moved without turning camera')
  await page.mouse.click(535,377)
  await page.waitForFunction(()=>testGame.g.p.ammo[0]===29)
  console.log('No pointer lock: free look and single shot OK')
}
