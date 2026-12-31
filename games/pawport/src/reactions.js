// The customer comments on the type of error without naming the correct item.
// Keep complete phrases so that the same button can replay them offline.
Object.assign(phrases,{
 wrongBeef:['¿No escuchas? ¡Esa no es la carne que pedí!',"Are you even listening? That's the wrong meat!",'你有冇聽呀？啲肉都錯晒！','nei5 jau5 mou5 teng1 aa3? di1 juk6 dou1 co3 saai3!','你没听见吗？肉都上错了！'],
 noSide:['¿Y mi guarnición? ¡Espabila!',"Hey, where's my side? Wake up!",'你搞乜呀？我啲配菜呢？','nei5 gaau2 mat1 aa3? ngo5 di1 pui3 coi3 ne1?','你搞什么？我的配菜呢？'],
 extraSide:['¡Yo no pedí esto!',"I didn't order this!",'我冇叫呢樣嘢！','ngo5 mou5 giu3 ni1 joeng6 je5!','我没点这道菜！'],
 wrongDip:['¡Otra salsa! ¿Me escuchas?','Wrong sauce! Are you listening?','連醬都搞錯！有冇聽呀？','lin4 zoeng3 dou1 gaau2 co3! jau5 mou5 teng1 aa3?','连酱都弄错了！你有在听吗？'],
 noDip:['¡Falta algo en la salsa!',"Something's missing from the sauce!",'碟醬仲爭一樣嘢！','dip6 zoeng3 zung6 zaang1 jat1 joeng6 je5!','蘸料还少了一样！'],
 fool:['¡Otra vez mal, cabeza de chorlito!','Wrong again, you knucklehead!','又錯？你個大懵！','jau6 co3? nei5 go3 daai6 mung2!','又错了！你个笨蛋！'],
 madFool:['¡Otra vez, pedazo de inútil!','You absolute idiot! Wrong again!','你個大蠢蛋！又搞錯！','nei5 go3 daai6 ceon2 daan2! jau6 gaau2 co3!','你个大笨蛋！又弄错了！'],
 sorry:['¡Perdón! ¡Lo arreglo enseguida!',"Sorry! I'll fix it!",'唔好意思，我即刻改！','m4 hou2 ji3 si1, ngo5 zik1 hak1 goi2!','不好意思，我马上改！'],
 fixed:['¡Ahora sí!','Now you got it!','今次啱喇！','gam1 ci3 ngaam1 laa3!','好，这次对了！'],
 wrongAgain:['¿Me escuchas? ¡Otra vez mal!','Are you listening? Wrong again!','有冇聽呀？又錯！','jau5 mou5 teng1 aa3? jau6 co3!','你有在听吗？又弄错了！'],
 wrongOrder:['¡Oye, eso no es lo que pedí!',"Hey, that's not what I asked for!",'喂！呢個唔啱喎！','wai3! ni1 go3 m4 ngaam1 wo3!','喂！这个不对！']
});
const complaintKeys=new Set(['wrongBeef','noSide','extraSide','wrongDip','noDip','fool','madFool','wrongOrder','wrongAgain']);
function rejectionKey(s,j,problem){
 if(s!==6)return j.errors>1?'wrongAgain':'wrongOrder';
 if(j.errors>1)return j.errors%2===0?'fool':'madFool';
 if(j.work.item!==j.a[0])return 'wrongBeef';
 const extra=j.work.parts.includes(problem);
 return hotpot.tabs[1].items.includes(problem)?(extra?'extraSide':'noSide'):(extra?'wrongDip':'noDip')
}
