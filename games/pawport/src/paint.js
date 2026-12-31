// Character, head centre and crop width for round queue portraits.
const portraits=[
 ['sloth',.48,.42,.87],['rabbit',.5,.545,.73],['cat',.5,.408,.9],
 ['fox',.5,.44,.9],['snake',.51,.33,.82]
];
const art={};
let c;
const ink='#3c271c',gold='#fbb843';
function canvas(el,w){
 c=el.getContext('2d');const scale=w?el.width/w:1;
 c.setTransform(scale,0,0,scale,0,0);
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
}
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function round(x,y,w,h,r,col,edge,lw=1){
 c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
 if(edge){c.strokeStyle=edge;c.lineWidth=lw;c.stroke()}
}
function egg(x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=col;c.fill()}
function at(x,y,fn){c.save();c.translate(x,y);fn();c.restore()}
function lineColor(y,h,...cols){
 const g=c.createLinearGradient(0,y,0,y+h);
 cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g
}
function label(value,x,y,col,size,weight=750,align='center'){
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font=weight+' '+size+'px Arial,"PingFang SC",sans-serif';c.fillText(value,x,y)
}
function portrait(who,cx,bottom,w,h,mini=false,upset=false){
 const [name,x,y,crop]=portraits[who],im=(upset&&art[name+'-upset'])||art[name];
 if(mini){
  const side=im.width*crop;
  c.drawImage(im,im.width*x-side/2,im.height*y-side/2,side,side,cx-w/2,bottom-h,w,h);
  return
 }
 const scale=Math.min(w/im.width,h/im.height),iw=im.width*scale,ih=im.height*scale;
 c.save();c.shadowColor='#2f150849';c.shadowOffsetY=3;c.shadowBlur=12;
 c.drawImage(im,cx-iw/2,bottom-ih,iw,ih);c.restore()
}
function four(pic,s,x,y,w,h){
 if(s>=6){
  const im=s===8?(pic==='stations'?art.gfClear:art.gfBG):s===7?art.teaBG:art.hotpot,half=im.height/2;
  c.drawImage(im,0,(pic==='places'?0:half)+2,im.width,half-4,x,y,w,h);
  return
 }
 if(s>=4){s-=pic==='places'?4:2;pic='street'}
 const img=art[pic],a=img.width/2,b=img.height/2;
 c.drawImage(img,s%2*a+2,Math.floor(s/2)*b+2,a-4,b-4,x,y,w,h)
}
function panorama(el,s,t,who,ok,talk,angry,no){
 canvas(el,240);
 const h=el.height*240/el.width;
 const e=Math.max(h,120);
 c.save();c.filter='blur(2px)';four('places',s,0,-2,2*e,e+4);c.restore();
 box(0,0,240,h,lineColor(0,h,'#38200b21','#7f3c0c00','#46200075'));
 const widths=[101,96,104,98,104],heights=[1.02,.963,1.025,.98,.95];
 portrait(who,who===4?47:48,h+1,widths[who],h*heights[who],false,angry);
 if(ok||angry||talk){
  const x=who===3?14:12;
  if(angry){
   at(x+2,16,()=>{
    c.rotate(-.22);c.beginPath();
    for(let i=0;i<20;i++){
     const angle=i*Math.PI/10,r=i%2?10.1:13.6;
     c.lineTo(Math.cos(angle)*r,Math.sin(angle)*r*.91)
    }
    c.closePath();c.fillStyle=lineColor(-12,24,'#ff9152','#c52919');c.fill();
    c.lineWidth=1;c.strokeStyle='#fff0a8';c.stroke();label('!!',0,1,'#fff7cb',12,950)
   })
  }else{
   round(x-9,8,18,15,7,'#ffedb1','#fbc660',.5);
   label(ok?'♥':'♪',x,16,'#bf4e26',11)
  }
 }
}
function badge(el,who){
 canvas(el,44);c.clearRect(0,0,44,44);c.save();c.beginPath();c.arc(22,22,21.8,0,7);c.clip();
 box(0,0,44,44,lineColor(0,44,'#fae2a6','#dfa252'));
 portrait(who,22,44,44,44,true);c.restore()
}
function placePreview(el,s){
 canvas(el,112);
 if(s>=6){four(s===8?'preview':'stations',s,-1,-1,114,70);return}
 four('places',s,0,0,136,68);
 portrait([3,1,4,2,3,1,3][s],34,68,54,65)
}
function photo(el){
 canvas(el,18);c.clearRect(0,0,18,18);c.fillStyle='#422e22';c.fill(new Path2D('M1 6H5L10 2V16L5 12H1Z'));
 c.lineWidth=1.8;c.strokeStyle='#422e22';for(let x of [12,15]){c.beginPath();c.moveTo(x,x===12?6:4);c.quadraticCurveTo(x+3,9,x,x===12?12:14);c.stroke()}
}
async function loadArt(){
 await Promise.all(Object.entries(atlas).map(async([k,v])=>{const img=new Image();img.src=v;await img.decode();art[k]=img}))
}
