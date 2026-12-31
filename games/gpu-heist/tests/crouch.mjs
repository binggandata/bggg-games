export function checkCrouch(){
  const {g}=window.testGame
  const {agent,lab,squadSize}=g
  const assert=(ok,message)=>{if(!ok)throw Error('Crouch: '+message)}
  try{
    g.reset(agent,lab,1)
    const input={keys:new Set(),stick:{x:0,y:0},crouch:true,aim:false,fire:false,touch:false}
    const drive=()=>{for(let i=0;i<15;i++)g.move(1/60,input)}
    const p=g.p,y=g.cam.position.y
    drive()
    assert(p.crouch>.99&&g.cam.position.y<y-.49,'lower camera')
    const bolt=(height)=>{
      const pos=g.cam.position.clone().set(p.x,height,p.z-1.8)
      g.fx.bolt(pos,pos.clone().set(0,0,1),'#ff774f',22,9,3,g.bots[0])
      g.fx.tick(.12,g)
    }
    bolt(1.63)
    assert(p.hp===p.max,'head exposed over cover while crouched')
    bolt(1.08)
    assert(p.hp===p.max-18&&g.lastWound?.head,'crouched head hit')
    input.keys=new Set(['KeyD','ShiftLeft'])
    drive()
    assert(p.x>.25&&p.x<.75&&p.sprint<.05,'crouch speed and sprint')
    input.keys.clear();input.crouch=false
    drive()
    assert(p.crouch<.01&&Math.abs(g.cam.position.y-y)<.02,'stand up')
    bolt(1.63)
    assert(p.hp===p.max-36,'standing head hit')
    return 'Crouch movement, camera, sprint and projectile head height OK'
  }finally{g.reset(agent,lab,squadSize)}
}
