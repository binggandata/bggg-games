import logo from '../vendor/nvidia.svg'
const eye=new Path2D(logo.match(/ d="([^"]+)"/)[1]);
export function drawEye(ctx,x,y,w,h,color='#76b900'){
  ctx.save(); ctx.translate(x,y); ctx.scale(w/24,h/15.874); ctx.translate(0,-4.063);ctx.fillStyle=color;ctx.fill(eye);ctx.restore();
}
