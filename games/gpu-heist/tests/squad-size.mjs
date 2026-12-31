import assert from 'node:assert/strict'

export async function checkSquadSize(page){
  const size=page.locator('#squadSize')
  const match=page.locator('#matchup')
  const start=async()=>{
    await page.click('#start')
    await page.waitForSelector('#world')
  }
  const back=async()=>{
    await page.evaluate(()=>testGame.pause())
    await page.click('#menu')
  }
  assert.equal(await size.inputValue(),'3')
  assert.equal(await size.locator('option').count(),10)
  assert.equal(await match.innerText(),'3 V 26')
  await start()
  assert.deepEqual(await page.evaluate(()=>{
    const {g}=testGame
    return [g.team.length,g.allies.map(u=>u.name),g.allies.map(u=>u.role),g.units.length,g.bots.length]
  }),[3,['豆包','文心'],['先锋','救护'],29,26])
  await page.keyboard.down('Tab')
  await page.waitForSelector('#lineups .rating')
  assert.equal(await page.locator('#lineups img').count(),13)
  assert.equal(await page.locator('#lineups .rating').count(),39)
  assert.match(await page.locator('#lineups h3').first().innerText(),/3 \/ 3/)
  await page.keyboard.up('Tab')
  await back()
  await page.click('#fewer')
  await page.click('#fewer')
  assert.equal(await size.inputValue(),'1')
  assert.ok(await page.locator('#fewer').isDisabled())
  assert.equal(await match.innerText(),'1 V 26')
  await start()
  assert.ok(await page.locator('#order').isHidden())
  await page.keyboard.press('q')
  assert.deepEqual(await page.evaluate(()=>{
    const {g,input}=testGame
    g.cast()
    g.tick(1/60,input)
    g.shoot(false)
    return [g.team.length,g.order,g.allies.length,g.p.ammo[0],g.active(0)]
  }),[1,0,0,29,true])
  await page.evaluate(()=>testGame.g.hurt(500))
  await page.waitForFunction(()=>testGame.mode==='lose')
  await page.click('#resume')
  assert.deepEqual(await page.evaluate(()=>[testGame.g.team.length,testGame.g.p.hp]),[1,100])
  await back()
  assert.equal(await size.inputValue(),'1')
  await page.click('#more')
  await page.click('#classic')
  assert.equal(await size.inputValue(),'2')
  await start()
  assert.ok(await page.locator('#order').isVisible())
  assert.deepEqual(await page.evaluate(()=>[testGame.g.lab,testGame.g.team.length,testGame.g.allies[0].role]),[false,2,'先锋'])
  await back()
  await page.click('#lab')
  await size.selectOption('10')
  assert.ok(await page.locator('#more').isDisabled())
  assert.equal(await match.innerText(),'10 V 26')
  console.log('Squad size, solo, retry, mode switch and scoreboard OK')
}

// Exercise the full roster down to a lone player, including removal of
// previously active 3D models and stale targets. Restore the original match.
export function checkCombinations(){
  const {g,input}=testGame
  const {agent,lab,squadSize}=g
  try{
    for(let n=10;n>=1;n--){
      g.reset(agent,lab,n)
      const check=(ok,why)=>{if(!ok)throw Error(agent.name+' × '+n+' — '+why)}
      check(g.team.length===n&&g.team[0]===g.p&&g.allies.length===n-1,'membership')
      check(g.units.length===26+n&&g.bots.length===26,'opponents')
      check(new Set(g.team.map(u=>u.name)).size===n,'unique heroes')
      check(new Set(g.team.map(u=>u.x+','+u.z)).size===n,'distinct spawns')
      for(const [name,model] of g.teammates){
        check(model.root.visible===g.allies.some(a=>a.name===name),'visibility '+name)
      }
      const medics=g.allies.filter(a=>a.role==='救护')
      check(medics.length===Number(n>=3),'medic count')
      if(n>=3)check(medics[0].name===(agent.name==='文心'?'百川':'文心'),'medic')
      if(n>=2)check(g.allies.some(a=>a.role==='先锋'),'scout')
      g.cast()
      g.tick(1/60,input)
    }
  }finally{g.reset(agent,lab,squadSize)}
}
