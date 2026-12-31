// Measure opaque pixels only. Original atlases are never rewritten.
import {chromium} from 'playwright-core'
import {readFileSync,writeFileSync} from 'node:fs'
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1200,height:1000}})
const sheets=[]
await p.setContent('<style>body{margin:0;background:#304250;display:grid;grid-template-columns:repeat(4,1fr)}canvas{width:300px;height:300px;outline:1px solid white}</style>')
for(let n=0;n<=18;n++){
 const src='data:image/webp;base64,'+readFileSync('assets/'+(n<16?'acts'+n:['relics','relics2','stances'][n-16])+'.webp').toString('base64')
 const rects=await p.evaluate(async ([src,n])=>{
   const img=new Image();img.src=src;await img.decode()
   const w=img.width,h=img.height
   const canvas=document.createElement('canvas')
   canvas.width=w;canvas.height=h
   const c=canvas.getContext('2d')
   c.drawImage(img,0,0)
   const d=c.getImageData(0,0,w,h).data
   const score=(len,k,s,e,hor)=>{
     if(k===0||k===4)return k*len/4
     let best=Infinity,split
     for(let i=Math.round((k-.26)*len/4);i<=(k+.26)*len/4;i++){
       let val=Math.abs(i-k*len/4)*.16
       for(let j=s;j<e;j++){
         const off=(hor?i*w+j:j*w+i)*4+3
         if(d[off]>75)val+=4
         if(d[off+(hor?w:1)*4]>75)val+=1
         if(d[off-(hor?w:1)*4]>75)val+=1
       }
       if(val<best){split=i;best=val}
     }
     return split
   }
   const out=[]
   for(let row=0;row<4;row++){
     const y0=score(h,row,0,w,true),y1=score(h,row+1,0,w,true)
     for(let col=0;col<4;col++){
       const x0=score(w,col,y0,y1,false),x1=score(w,col+1,y0,y1,false)
       const top=score(h,row,x0,x1,true),end=score(h,row+1,x0,x1,true)
       const X=new Int32Array(w),Y=new Int32Array(h)
       for(let y=top;y<end;y++)for(let x=x0;x<x1;x++)if(d[(y*w+x)*4+3]>84){X[x]++;Y[y]++}
       const l=Math.max(x0,X.findIndex(v=>v>2)-2),r=Math.min(x1,X.findLastIndex(v=>v>2)+3)
       const t=Math.max(top,Y.findIndex(v=>v>2)-2),b=Math.min(end,Y.findLastIndex(v=>v>2)+3)
       if(r<=l||b<=t)throw Error('empty frame '+n+'/'+row+'/'+col)
       out.push([l,t,r-l,b-t])
       c.strokeStyle='#6abac6';c.lineWidth=2;c.strokeRect(l,t,r-l,b-t)
     }
   }
   document.body.appendChild(canvas)
   return out
 },[src,n])
 sheets.push(rects)
}
if(process.argv[2])await p.screenshot({path:process.argv[2],fullPage:true})
writeFileSync('src/motionRects.js','// Measured by tests/atlas.mjs. Each entry is [left,top,width,height].\nexport const frames=[\n'+sheets.map(m=>JSON.stringify(m)).join(',\n')+'\n]\n')
}finally{await b.close()}

