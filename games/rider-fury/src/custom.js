import {group,Parts,plane,paint} from './model.js'
const dark=0x111423,metal=0xb7c4d6,steel=0x535e6f
export function print(text,color='white'){
  return paint(480,104,(c,w,h)=>{
    c.fillStyle=color;c.font='italic 1000 90px "PingFang SC", "Microsoft YaHei", sans-serif';c.textAlign='center'
    c.fillText(text,w*.48,h*.82,w*.93)
  })
}
export function scooter(frame,p,wheels,spec){
  const suit=spec.uniform?spec.skin.suit:spec.color,trim=spec.uniform?spec.skin.accent:spec.trim
  const decal=print(spec.uniform?spec.skin.name:'极速送达',spec.uniform?spec.skin.ink:'#101727')
  wheels.forEach((w,i)=>{w.scale.set(.77,.744,.744);w.position.set(0,.254,i?.646:-.654)})
  p.box(dark,0,.242,.013,.443,.147,1.19)
  p.box(suit,0,.203,-.083,.456,.108,.935)
  p.hull(suit,[[-.85,.715,.87,.152],[-.72,.513,.946,.243],[-.53,.234,.86,.254],[-.36,.233,.608,.232],[-.28,.188,.305,.176]])
  p.hull(dark,[[-.536,.779,.931,.185],[-.446,.278,.868,.23],[-.298,.233,.34,.202]])
  p.hull(suit,[[.025,.226,.67,.175],[.127,.224,.742,.217],[.398,.309,.786,.24],[.58,.538,.774,.216],[.815,.612,.768,.169]])
  p.hull(dark,[[.012,.686,.783,.165],[.18,.688,.86,.221],[.59,.712,.89,.208],[.79,.743,.878,.182]])
  p.box(dark,0,.831,.859,.536,.069,.572)
  p.box(0xff1c1e,0,.709,.824,.32,.101,.066)
  p.box(0xff9757,0,.711,.863,.213,.052,.035)
  p.box(dark,0,.56,.882,.133,.206,.055)
  p.box(metal,0,.531,.92,.236,.133,.025)
  p.tube(steel,[0,.8,-.574],[0,1.12,-.457],.051)
  p.tube(dark,[-.436,1.114,-.466],[.436,1.114,-.466],.04)
  p.ell(suit,0,1.115,-.536,.246,.144,.154)
  p.ell(dark,0,1.118,-.624,.176,.114,.096)
  p.ell(0xfffee6,0,1.124,-.667,.158,.091,.071)
  p.ell(suit,0,.493,-.672,.121,.076,.322)
  p.box(dark,0,1.129,.842,.687,.547,.646)
  p.box(suit,0,1.137,.841,.705,.467,.661)
  p.box(dark,0,1.349,.841,.732,.066,.684)
  p.box(suit,0,1.407,.841,.724,.065,.696)
  p.box(trim,0,.972,.841,.713,.051,.675)
  p.box(0xeff2d9,0,.979,.841,.713,.019,.682)
  plane(frame,decal,.565,.119,0,1.154,1.179)
  for(const s of [-1,1]){
    p.tube(steel,[.109*s,.253,-.657],[.109*s,.648,-.565],.031)
    p.tube(dark,[.104*s,.252,.643],[.11*s,.274,.178],.051)
    p.tube(metal,[.146*s,.246,.641],[.17*s,.661,.504],.022)
    p.tube(dark,[.324*s,1.125,-.477],[.432*s,1.354,-.513],.013)
    p.ell(dark,.442*s,1.379,-.519,.095,.063,.039,0,.32*s,.15*s)
    p.ell(metal,.442*s,1.379,-.494,.081,.052,.028,0,.32*s,.15*s)
    p.box(dark,s*.326,1.141,.841,.036,.437,.684)
    p.box(dark,s*.354,1.145,.644,.018,.442,.028)
    plane(frame,decal,.438,.102,.361*s,1.154,.852,0,s*Math.PI/2)
  }
  p.build(frame)
}
// The helmet follows the uniform independently of the vehicle.
export function costume(upper,spec){
  const {skin,uniform}=spec
  const head=group(upper),p=new Parts()
  head.position.set(0,.63,-.495)
  const shell=skin.suit
  p.ell(shell,0,.011,0,.212,.217,.228,0,0,0,20)
  p.ell(dark,0,.002,-.106,.22,.168,.171,0,0,0,20)
  p.ell(0x285071,0,.033,-.178,.182,.085,.104)
  if(uniform===1){
    for(const s of [-1,1]){
      p.ell(0xffce10,.119*s,.224,0,.045,.143,.055,0,0,-.25*s)
      p.ell(0xffe674,.122*s,.237,.016,.031,.102,.053,0,0,-.25*s)
    }
  }else if(uniform===2){
    for(const s of [-1,1])for(const j of [0,1])
      p.box(0xffffff,s*.189,.047-.067*j,.039*j,.031,.114,.039,-.68)
  }else if(uniform===3){
    p.tube(0xffffff,[0,-.113,0],[0,-.083,0],.195,.202,20)
  }
  p.build(head)
}
