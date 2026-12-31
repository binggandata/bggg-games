import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(new URL('./src/'+f,import.meta.url),'utf8')
const guests=['fox','rabbit','sloth','snake','cat']
guests.push(...guests.filter(name=>name!=='snake').map(name=>name+'-upset'))
const imgs=[...guests,'places','stations','props','street','hotpot','ingredients','dishesB','dishesC','teaBG','teaFood','teaTea','gfBG','gfLeaves','gfFood','gfClear','gfWare']
const packed=Object.fromEntries(imgs.map(k=>[k,'data:image/webp;base64,'+readFileSync(new URL('art/'+(guests.includes(k)?'redraw/':'')+k+'.webp',import.meta.url)).toString('base64')]))
const creator='data:image/jpeg;base64,'+readFileSync(new URL('art/author.jpg',import.meta.url)).toString('base64')
const bank=JSON.parse(readFileSync(new URL('voice/bank.json',import.meta.url),'utf8'))
// Ship only the original teaching voice. Preserve shared clips without assuming
// a particular storage order or including any alternate customer tracks.
const recorded={ids:[],clips:[]},indexById=new Map()
for(const group of bank.ids){
 const ids={}
 for(const [text,id] of Object.entries(group)){
  if(!bank.clips[id])throw new Error('Missing original voice '+text)
  if(!indexById.has(id))indexById.set(id,recorded.clips.push(bank.clips[id])-1)
  ids[text]=indexById.get(id)
 }
 recorded.ids.push(ids)
}
const syllables=JSON.parse(readFileSync(new URL('voice/teo-syllables.json',import.meta.url),'utf8'))
{
 const lines=JSON.parse(readFileSync(new URL('voice/lines.json',import.meta.url),'utf8'))
 for(const [lang,group] of lines.entries())for(const text of Object.keys(group)){
  if(!recorded.clips[recorded.ids[lang]?.[text]])throw new Error('Missing recording '+text)
 }
}
const html=read('layout.html').replace('/*STYLE*/',()=>['style.css','rack-hotpot.css','menu-extra.css','service.css','gongfu-lesson.css','praise.css'].map(read).join('\n')).replace('/*SCRIPT*/',()=>['const teoEdition=false,yueEdition=false,syllables='+JSON.stringify(syllables)+',atlas='+JSON.stringify(packed)+',creator='+JSON.stringify(creator)+',recorded='+JSON.stringify(recorded),...['paint','hotpot-art','cafe-art','dmv-art','locker-art','workshop','orders','lottery','market','practice','hotpot','yumcha','gongfu','yumcha-art','gongfu-art','state','ferry','reactions','teo','yumcha-words','gongfu-words','praise-words','lesson','rack','speech','drill','hints','rotation','praise','service','game'].map(k=>read(k+'.js'))].join('\n'))
const out=new URL('./',import.meta.url)
writeFileSync(new URL('index.html',out),html)
writeFileSync(new URL('潮汕话版.html',out),html.replace('const teoEdition=false','const teoEdition=true').replace('<title>爪城前台 · Pawport','<title>潮汕话 · 牛肉火锅店 · 爪城前台'))

writeFileSync(new URL('粤语版.html',out),html.replace('yueEdition=false','yueEdition=true').replace('<title>爪城前台 · Pawport','<title>粤语 · 早茶茶楼 · 爪城前台'))
