function listenCharacters(data,k){
  const chars=Array.from(data[5]).filter(s=>/\p{Script=Han}/u.test(s));
  const sounds=data[6].match(/[^\s,，。！？]+[1-8]/gu)||[];
  const box=make('div','characters');
  chars.forEach((char,i)=>{
   const phon=sounds[i],card=make('button','syllable','<b>'+char+'</b><span>'+phon+'</span>');
   card.setAttribute('aria-label','听单字 '+char+' '+phon);
   card.onclick=()=>{
    if(k)seen.add(k);
    $('sheet').querySelectorAll('.syllable.chosen').forEach(b=>b.classList.remove('chosen'));
    card.classList.add('chosen');talk(char,.91,null,syllables[phon])
   };
   box.append(card)
  });
  return box
}
// Listen to a line in context, then compare individual dictionary tones.
// A modal freezes the queue and any food cooking on the counter.
function syllableLesson(){
 if(lang!==3||blind||priceOpen()||!job())return;
 const line=keys().slice();
 menu('拆字听 · 潮汕话');
 add('点汉字听单字，点短语听连读。潮拼数字 1～8 标单字本调，连读时声调可能会变。','sub');
 const top=make('div','row');$('sheet').append(top);
 top.append(option('听整句',()=>replay(),'main'),option('慢听整句',()=>replay(.68)));
 function group(data,k){
  const row=make('section','wordCard'),head=make('button','phraseSound');
  head.innerHTML='<b>▶　'+data[5]+'</b><span>'+(data[4]===data[5]?'听读':data[4])+'</span>';
  head.onclick=()=>{if(k)seen.add(k);talk(data[5])};
  row.append(head);
  const box=listenCharacters(data,k);
  row.append(box);$('sheet').append(row)
 }
 if(response?.length===1&&response[0]===job().answer)group(qa[area]);
 for(const k of words(line,3))if(phrases[k])group(phrases[k],k);
 option('返回前台',dismiss,'main');
 add('单字由 jky 录制，整句和短语由 TeoRead TTS 合成。','sub')
}
function voiceCredits(){
 menu('潮汕话 · 语音来源');
 add('短语和整句由 TeoRead TTS 合成。使用日常口语模式，调整了音量、首尾留白和编码。','quote');
 add('潮读 TeoRead TTS by Joshua · www.askbible.me · God is love<br><a href="https://huggingface.co/Joshlabsapp/TeoRead-TTS" target="_blank" rel="noopener">https://huggingface.co/Joshlabsapp/TeoRead-TTS</a>','sub');
 add('此版合成语音限非商业使用。宗教用途仅限基督教会。学习和日常使用请保留署名。','sub');
 add('单字录音来自 <a href="https://github.com/teochew-works/teochew-dictionary/blob/main/data/phonology/audio/chaozhou.yaml" target="_blank" rel="noopener">Teochew Dictionary Project</a>，录音者 jky，采用 <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>。已裁短首尾静音、调节音量、转为 MP3。','sub');
 add('注音参考 <a href="https://github.com/p1an-lin-jung/teochew-g2p" target="_blank" rel="noopener">pyPengIm</a> 的潮州府城音。词典本调与实际连读有差别，合成语音可能有误读。','sub');
 option('返回语言设置',languages,'main')
}

// The picture menus share item playback, pagination and the three listening rounds.
const menuNames={6:'图解菜单',7:'图解餐牌',8:'图解茶单'};
const foodNotes={
 diaolong:'牛背上的长条肉，边缘带白油。',
 chiren:'上肩胛肉，肉纹里夹着细小油花。',
 wuhuazhi:'后腿牛腱芯，筋纹像花瓣。',
 beefBall:'牛肉捶成肉浆，再挤成丸子。',
 snowBeef:'细白油花散在红肉里，像雪花。',
 leanBeef:'瘦肉较多，红色肉片上少见白纹。',
 sanhuazhi:'前腿牛腱，筋纹比五花趾少。',
 tendonBall:'肉丸里掺了牛筋粒，咬着有嚼劲。',
 tongue:'牛舌切成椭圆薄片，肉色粉红。',
 tripe:'牛胃的一部分，薄薄一层像书页。',
 chibing:'肩胛上的肉，中间有一道细筋。',
 brisket:'牛胸前的脂肪，色泽偏黄，口感脆。',
 riceNoodles:'米浆蒸成薄片再切条，宽而扁。',
 lettuce:'叶子翠绿，边缘像波浪。',
 daikon:'潮汕话里的「白菜头」就是白萝卜。',
 tofu:'切成方块，米白色，表面有小孔。',
 babyCabbage:'小棵的白菜，叶尖嫩黄，菜梗白。',
 enoki:'细细长长的一簇，顶着小圆帽。',
 corn:'一截截玉米棒，黄澄澄的籽排成行。',
 beanRoll:'炸过的豆皮卷，泡进汤里会变软。',
 taro:'切成块，白色的肉里有紫色细纹。',
 lotus:'莲藕横着切，圆片上有一圈小孔。',
 yam:'也叫山药，削皮切片后雪白细滑。',
 vermicelli:'细细的淀粉条，煮后半透明。',
 shacha:'红褐色的沙茶酱，用来蘸牛肉。',
 puning:'金黄色的豆酱，还能看见一颗颗黄豆。',
 garlic:'蒜头剁成细末，通常加在蘸料里。',
 chili:'红辣椒切成小圈，里面有浅色的籽。',
 soySauce:'深褐色的调味汁，带着豆香。',
 fishSauce:'小鱼发酵制成，颜色像琥珀。',
 celery:'芹菜梗切成淡绿色的小粒，爽脆。',
 cilantro:'也叫芫荽，叶片像一把把小扇子。',
 chiliOil:'红亮的油里能看到碎辣椒。',
 vinegar:'颜色深，闻起来有一股酸香。',
 scallion:'小葱切成细圈，有绿有白。',
 sesame:'一粒粒小白籽，撒在蘸料上。',
 ycPuer:'红罐里的深色茶叶，茶汤红浓。',ycTie:'绿罐里卷成小粒的乌龙茶，带花香。',
 ycShou:'叶片舒展，银白的芽和叶子相间。',ycJu:'金黄色的小菊花，冲开后花瓣舒展。',
 ycMix:'菊花和普洱一起泡，简称菊普。',ycWater:'蓝罐里的条形乌龙茶，茶汤橙黄。',
 ycJas:'这里说的香片，就是茉莉花茶。',ycLong:'嫩绿色的扁茶叶，像一片片小竹叶。',
 ycHar:'澄皮半透明，能看见里面的虾。',ycSiu:'金黄的薄皮，顶部露出肉馅。',
 ycFeet:'豉汁蒸鸡爪，酱汁红亮。',ycPork:'小块排骨上点着黑豆豉。',
 ycBun:'松软的白包子，里面是蜜汁叉烧。',ycRice:'荷叶包着糯米和鸡肉。',
 ycCustard:'掰开黄包子，咸蛋黄馅会流出来。',ycRoll:'薄米皮裹鲜虾，在这里按份点。',
 ycTurnip:'白萝卜切丝做成糕，切片煎香。',ycTart:'酥皮托着一汪金黄色蛋馅。',
 ycSpring:'薄皮包馅，卷成长条炸至金黄。',ycPuff:'层层酥皮包着叉烧馅，面上有芝麻。',
 ycBall:'圆滚滚的炸糯米球，裹满白芝麻。',ycTaro:'外层炸成蜂巢状，里面是芋泥和肉馅。',
 ycGold:'马蹄就是荸荠，糕里有爽脆的小粒。',ycDumpling:'月牙形的饺子，底部煎得焦香。',
 gfHouse:'也写作凤凰单枞。没指定香型时选这罐。',gfDuck:'凤凰单丛的一种，罐上有只小黄鸭。',
 gfHoney:'茶香里带着蜜甜和兰花香。',gfGarden:'黄枝香也写作黄栀香，香似栀子花。',
 gfOrchid:'清幽的兰花香。留意开头的「芝」。',gfOsman:'香气像桂花，名字里有个「桂」。',
 gfMagnolia:'取玉兰花的香气命名，和蜜兰香比着听。',gfAlmond:'茶香让人想起杏仁，留意「仁」的读音。',
 gfLao:'「朥」指猪油。酥皮裹着豆沙馅。',gfFuru:'小圆饼里拌了腐乳，咸甜带香。',
 gfMung:'掰开饼皮，里面是细软的绿豆馅。',gfCloud:'米糕切成薄片，层层叠起来像云片。',
 gfSugar:'花生仁外裹一层雪白的糖衣。',gfPeanut:'花生用糖浆粘成一片，再切块。',
 gfBergamot:'佛手柑做的深色蜜饯，酸甜回甘。',gfOlive:'甘草腌制的橄榄，潮汕话里叫「榄」。',
 gfRed:'桃形的粉红粿，表面压着花纹。',gfChive:'薄皮包住切碎的韭菜，透出绿色。',
 gfSalt:'小小的米粿，中间凹处盛着菜脯粒。',gfRat:'鼠壳草揉进粿皮，颜色灰绿。',
 gfPeach:'用薯粉做皮，蒸熟后能看见馅。',gfChai:'「菜头」就是白萝卜，做成粿再切片。',
 gfPng:'糯米和糖蒸成的甜粿，软糯黏口。',gfTaro:'米浆拌入芋头，切开能看到芋粒。'
};
function foodMenu(tab=0){
 const tea=area===7,gf=area===8,shop=practice[area];
 menu((area===6?'牛肉火锅':shop.area[0])+' · '+menuNames[area]);
 const intro=add('','sub foodIntro');
 const notes=[
  '凤凰单丛也写作凤凰单枞，常按香型命名。听听「蜜兰香」和「芝兰香」。',
  '喝茶时搭配的糕饼、糖果和蜜饯，潮汕人叫「茶配」。',
  '从粿皮和馅料认粿品。点同款两份，就往茶盘摆两次。'
 ];
 const tabs=make('div','foodTabs');$('sheet').append(tabs);
 const pages=shop.tabs.map(()=>0);
 const buttons=shop.tabs.map(({title},i)=>option(title,()=>{tab=i;draw()},'foodTab'));
 function arrow(dir){
  const back=dir<0,label=back?'上一页':'下一页';
  const b=make('button','foodTurn','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
  b.id=back?'foodPrev':'foodNext';b.setAttribute('aria-label',label);b.title=label;
  b.onclick=()=>{
   const focused=document.activeElement===b;
   pages[tab]+=dir;draw();
   if(focused&&b.disabled)buttons[tab].focus()
  };
  return b
 }
 const prev=arrow(-1),next=arrow(1),info=make('span');
 info.id='foodPage';info.setAttribute('role','status');info.setAttribute('aria-atomic','true');
 tabs.append(...buttons,prev,info,next);
 const details=make('div','foodList');$('sheet').append(details);
 function draw(){
  stopVoice();
  const tip=gf?notes[tab]:tea?'点茶用「壶」，点蒸点多用「笼」，肠粉和煎焗点心按「份」算。':'主菜旁是涮煮时间，范围内的整数都算对。查菜单时，涮锅和排队会暂停。';
  intro.textContent='点图片听'+langs[lang]+'。'+tip;
  const {items}=shop.tabs[tab],page=pages[tab],start=page*hotpotPageSize,total=Math.ceil(items.length/hotpotPageSize);
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',i===tab));
  prev.disabled=page===0;next.disabled=page===total-1;
  info.textContent=(page+1)+'/'+total;
  details.replaceChildren();
  for(const k of items.slice(start,start+hotpotPageSize)){
   const d=phrases[k],name=localized(d,lang),time=hotpot.timing[k];
   const text='<b>'+labels[k]+'</b>'+(labels[k]===name?'':'　'+name)+(annotated()?'<i class="jy">'+pronunciation(d,lang)+'</i>':'');
   const tag=time?hotpot.range(k):tea?phrases[teaMeasure(k)][4]:!gf?'':tab?'一份':k==='gfHouse'?'店选':'一壶';
   const badge=tag?'<span class="dishTime">'+tag+'</span>':'';
   const b=make('button','dish','<canvas></canvas><span>'+text+'<small>'+foodNotes[k]+'</small></span><strong><span aria-hidden="true">▶</span>'+badge+'</strong>');
   supply(b.firstChild,k);details.append(b);
   b.onclick=()=>{
    seen.add(k);talk(name);
    details.querySelector('.current')?.classList.remove('current');b.classList.add('current')
   }
  }
 }
 draw();
 const actions=make('div','foodActions');$('sheet').append(actions);
 const extra=gf?option('分茶图解',()=>gongfuGuide(tab)):tea?option('练量词',teaLesson):option('时间问答',()=>askCookingTime(null));
 actions.append(option(tea||gf?'听音找茶点':'听音找菜 · 3 题',foodQuiz,'main'),extra,option('返回前台',dismiss))
}
// This tray belongs to the lesson. Practising or replaying never touches an order.
function gongfuGuide(tab=0){
 if(!Number.isInteger(tab))tab=0;
 menu('工夫茶馆 · 分茶图解');
 add('把壶嘴放低，轮流给三只杯子斟茶，让茶汤浓淡均匀。游戏简化为两轮巡茶、一轮点茶。','sub');
 const board=make('div','gfDemo','<canvas width="900" height="366" aria-hidden="true"></canvas><div class="gfPhases"><span>一巡</span><span>二巡</span><span>点茶</span></div>');
 $('sheet').append(board);
 const captions=[
  '低斟 · 壶嘴靠近杯沿，一次只倒一点。',
  '一巡 · 沿着三只杯子依次斟茶。',
  '二巡 · 再走一轮，俗称「关公巡城」。',
  '点茶 · 最后几滴分到各杯，俗称「韩信点兵」。'
 ];
 const status=add('','gfStatus');status.setAttribute('role','status');
 const labels=['试一试 · 第一轮巡茶','再巡一轮','点茶 · 分匀最后几滴','再演示一次'];
 const play=option('',advance,'main');play.id='pourDemo';
 add('回到前台，把泡好的茶移到右侧茶盘，按住分茶，松手暂停。轻点三次也可以。分好再摆茶点。','sub');
 const actions=make('div','row');$('sheet').append(actions);
 actions.append(option('图解茶单',()=>foodMenu(tab)),option('返回前台',dismiss));
 let stage=0;
 function paint(t){
  canvas(board.firstChild,300);c.clearRect(0,0,300,122);c.save();
  const x=[58,150,242],last=stage===2,level=(stage+t)/3;
  c.strokeStyle='#ffda91bc';c.lineWidth=1.6;c.setLineDash([3,4]);
  c.beginPath();c.moveTo(58,22);c.quadraticCurveTo(150,3,242,22);c.stroke();c.setLineDash([]);
  for(const px of x){
   egg(px,101,35,7,'#38130760');
   drawTeaCup(px,72,73,level);
   egg(px,px===150?12.5:22,3,3,'#ffe7b6')
  }
  if(t>0&&t<1){
   const u=stage===1?1-t:t,px=last?x[Math.floor(t*3)]:58+184*u;
   const py=last?15+38*(t*3%1):22-38*u*(1-u);
   c.strokeStyle='#ffb035';c.lineWidth=3.5;c.lineCap='round';
   c.beginPath();c.moveTo(px,py);c.lineTo(px,last?py+3:56);c.stroke();
   egg(px,py,4,4,'#ffe084')
  }
  c.restore()
 }
 function settle(){
  paint(0);
  Array.from(board.lastChild.children).forEach((b,i)=>b.classList.toggle('filled',i<stage));
  status.textContent=stage+' / 3　'+captions[stage];
  play.textContent=labels[stage];play.disabled=false
 }
 function advance(){
  if(stage===3){stage=0;settle();return}
  const start=performance.now();play.disabled=true;
  function frame(now){
   if(!board.isConnected||!inDialog())return;
   const t=reduced?1:Math.min(1,Math.max(0,(now-start)/820));
   if(t===1){stage++;settle();return}
   paint(t);requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
 }
 settle()
}
function foodQuiz(){
 let right=0;
 function roundAt(i){
  menu((area===6?'听音找菜':'听音找茶点')+' · '+(i+1)+' / 3');
  // Sample four different options within this category without disturbing rack order.
  const pool=practice[area].tabs[i].items.slice();
  const options=Array.from({length:4},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  const correct=Math.floor(Math.random()*options.length);
  const k=options[correct],d=phrases[k],play=()=>talk(localized(d,lang));
  const prompt=add('听一听，客人说的是哪一道？','quote');
  const actions=make('div','row');$('sheet').append(actions);
  actions.append(option('重听',play),option('慢听',()=>talk(localized(d,lang),.68)));
  const choices=make('div','foodGrid');$('sheet').append(choices);
  const again=option('下一题',()=>i<2?roundAt(i+1):foodMenu(),'main');
  again.hidden=true;
  let shown=false;
  for(const item of options){
   const b=make('button','foodPick','<canvas></canvas><b>'+labels[item]+'</b>');
   supply(b.firstChild,item);choices.append(b);
   b.onclick=()=>{
    if(shown){talk(localized(phrases[item],lang));return}
    shown=true;
    if(item===k)right++;
    else{errors.add(k);b.classList.add('wrong')}
    choices.children[correct].classList.add('right');
    prompt.textContent=(item===k?'听对了！':'听到的是'+labels[k]+'。')+' '+localized(d,lang)+(annotated()?'　'+pronunciation(d,lang):'');
    if(i===2)again.textContent='答对 '+right+' / 3　·　返回'+menuNames[area];
    again.hidden=false;play()
   }
  }
  add('选完可再点图片，比较四种读法。错词会收入值班手册。','sub');
  option('返回前台',dismiss);play()
 }
 roundAt(0)
}

// The learner hears a complete order and fills in only the requested measure on the tea ticket.
const teaMeasure=k=>tabFor(7,k)===0?'ycPot':tabFor(7,k)===1&&k!=='ycRoll'?'ycBasket1':'ycPlate1';
function teaLesson(){
 const pick=list=>list[Math.floor(Math.random()*list.length)];
 const rounds=[pick([0,1,3,9,10,11,12,13,14,15,16]),pick([2,4,6,17,18,19]),pick([5,8,20])];
 let right=0;
 function nextRound(i){
  const order=yumcha.request(rounds[i]),item=i===2?order.a[1]:i===1?order.a.at(-1):pick(order.a);
  const key=order.keys[order.keys.indexOf(item)-1],d=phrases[key];
  const who=(job().who+i)%names.length,play=(rate=.91)=>talk(phraseText(order.keys,lang),rate);
  menu('填点心纸 · '+(i+1)+' / 3');
  add('听'+names[who]+'点单，选出图中这款茶点的数量和量词。','sub');
  const card=make('button','teaTicket','<canvas></canvas><span>＿＿ '+labels[item]+'</span><small>▶ 重听整单</small>');
  supply(card.firstChild,item);card.onclick=()=>play();$('sheet').append(card);
  const status=add('留意「壶」「笼」和「份」。','quote');
  status.setAttribute('role','status');
  const buttons=make('div','measureGrid');$('sheet').append(buttons);
  let done=false;
  for(const m of ['ycPot','ycBasket1','ycBasket2','ycPlate1']){
   const choice=make('button','choice',phrases[m][4]);choice.dataset.measure=m;buttons.append(choice);
   choice.onclick=()=>{
    if(done){talk(localized(phrases[m],lang));return}
    done=true;
    if(m===key)right++;else{errors.add(key);choice.classList.add('incorrect')}
    buttons.children[['ycPot','ycBasket1','ycBasket2','ycPlate1'].indexOf(key)].classList.add('main');
    card.querySelector('span').textContent=d[4]+labels[item];
    status.innerHTML=(m===key?'听对了！':'再听一次。')+localized(d,lang)+(annotated()?'<i class="jy">'+pronunciation(d,lang)+'</i>':'')+'<small>点其他选项可以对比读音。</small>';
    next.hidden=false;next.focus({preventScroll:true});talk(localized(d,lang))
   }
  }
  const actions=make('div','row');$('sheet').append(actions);
  actions.append(option('慢听整单',()=>play(.7)),option('返回餐牌',()=>foodMenu()));
  const next=option(i===2?'看成绩':'下一题',()=>{
   if(i<2){nextRound(i+1);return}
   menu('点心纸 · 完成');
   add('首次听对 '+right+' / 3 题','note');
   add(right===3?'数量和量词都填对了，开茶上点心！':'失误的量词已收进值班手册，随时可以点读。','quote');
   option('再填一张',teaLesson);option('返回茶楼',dismiss,'main')
  },'main');
  next.hidden=true;play()
 }
 nextRound(0)
}
