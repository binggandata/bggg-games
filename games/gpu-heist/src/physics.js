// The 180 x 108 m HQ keeps its origin and 30 cm navigation cells.
const CEILING = 8, EPS = 1e-7;
const GUARD = .42, STEP = .3, MID_X = 300, MID_Z = 180;
const WIDTH = MID_X*2+1, DEPTH = MID_Z*2+1, SIZE = WIDTH * DEPTH;
const gridX = i => (i % WIDTH - MID_X) * STEP;
const gridZ = i => (Math.floor(i / WIDTH) - MID_Z) * STEP;
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

// Flat bounding volume hierarchy for the static map. A missed node jumps
// past both children, without allocating a traversal stack on every shot.
function indexBoxes(boxes) {
  const tree=[];
  function add(list) {
    if (list.length===1) {
      tree.push({...list[0],skip:0});
      return;
    }
    const bounds={...list[0],skip:0};
    tree.push(bounds);
    for (const b of list) {
      bounds.left=Math.min(bounds.left,b.left); bounds.right=Math.max(bounds.right,b.right);
      bounds.near=Math.min(bounds.near,b.near); bounds.far=Math.max(bounds.far,b.far);
      bounds.bottom=Math.min(bounds.bottom,b.bottom); bounds.top=Math.max(bounds.top,b.top);
    }
    const wide=bounds.right-bounds.left>bounds.far-bounds.near;
    list.sort(wide ? (a,b)=>a.left+a.right-b.left-b.right : (a,b)=>a.near+a.far-b.near-b.far);
    const mid=list.length>>1;
    add(list.slice(0,mid));
    add(list.slice(mid));
    bounds.skip=tree.length;
  }
  if (boxes.length) add(boxes.slice());
  return tree;
}

export function createPhysics(boxes) {
  const solids = boxes.map(({x,z,w,d,h,y=0}) => ({
    left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2, bottom:y, top:y+h
  }));
  const guardBlocks = solids.filter(b => b.bottom < 1.8 && b.top > 0);
  const tree=indexBoxes(solids), nearby=[];
  function gather(left,right,near,far) {
    nearby.length=0;
    for (let i=0;i<tree.length;) {
      const b=tree[i++];
      if (right<b.left || left>b.right || far<b.near || near>b.far) i=b.skip||i;
      else if (!b.skip) nearby.push(b);
    }
  }

  // Sweep a vertical cylinder one axis at a time. At rounded corners, only
  // the part of the circle actually overlapping the other axis can collide.
  function move(obj, dx, dz, radius, y=0, h=1.8) {
    if (!dx && !dz) return;
    let {x,z} = obj;
    gather(Math.min(x,x+dx)-radius,Math.max(x,x+dx)+radius,
           Math.min(z,z+dz)-radius,Math.max(z,z+dz)+radius);
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx),Math.abs(dz)) / Math.max(.1,radius*.5)));
    dx /= steps;
    dz /= steps;
    for (let i=0; i<steps; i++) {
      let nx=x+dx, nz=z+dz;
      for (const b of nearby) {
        if (b.top<=y+.001 || b.bottom>=y+h) continue;
        if (Math.max(nx,x)+radius<b.left || Math.min(nx,x)-radius>b.right) continue;
        const q = Math.max(0,b.near-z,z-b.far);
        if (q>=radius) continue;
        const r = Math.sqrt(radius*radius-q*q);
        if (dx>0 && x<=b.left-r+EPS) nx=Math.min(nx,b.left-r);
        if (dx<0 && x>=b.right+r-EPS) nx=Math.max(nx,b.right+r);
      }
      x=nx;
      for (const b of nearby) {
        if (b.top<=y+.001 || b.bottom>=y+h) continue;
        if (Math.max(nz,z)+radius<b.near || Math.min(nz,z)-radius>b.far) continue;
        const q = Math.max(0,b.left-x,x-b.right);
        if (q>=radius) continue;
        const r = Math.sqrt(radius*radius-q*q);
        if (dz>0 && z<=b.near-r+EPS) nz=Math.min(nz,b.near-r);
        if (dz<0 && z>=b.far+r-EPS) nz=Math.max(nz,b.far+r);
      }
      z=nz;
    }
    obj.x=x;
    obj.z=z;
  }

  // During MiniMax's return to full size, gently push out of cover if
  // the expanding capsule touches a corner. No collision changes for others.
  function expand(p,radius,height) {
    for(let pass=0;pass<3;pass++){
      let pushed=false
      gather(p.x-radius,p.x+radius,p.z-radius,p.z+radius);
      for(const b of nearby){
        if(b.top<=p.y+.001||b.bottom>=p.y+height)continue
        const dx=p.x-clamp(p.x,b.left,b.right),dz=p.z-clamp(p.z,b.near,b.far)
        const d2=dx*dx+dz*dz
        if(d2>=radius*radius||d2<EPS)continue
        const step=(radius+.0001)/Math.sqrt(d2)-1
        p.x+=dx*step;p.z+=dz*step
        pushed=true
      }
      if(!pushed)break
    }
  }

  // Do not let releasing crouch force a head through an overhang.
  function fits({x,z,y},radius,height){
    gather(x-radius,x+radius,z-radius,z+radius)
    for(const b of nearby){
      if(b.top<=y+.001||b.bottom>=y+height)continue
      const dx=Math.max(0,b.left-x,x-b.right),dz=Math.max(0,b.near-z,z-b.far)
      if(dx*dx+dz*dz<radius*radius-.00001)return false
    }
    return true
  }
  function floor({x,z}, radius, y) {
    let best=0;
    gather(x-radius,x+radius,z-radius,z+radius);
    for (const b of nearby) {
      if (b.top>y+.001 || b.top<=best) continue;
      const dx=Math.max(0,b.left-x,x-b.right), dz=Math.max(0,b.near-z,z-b.far);
      if (dx*dx+dz*dz<radius*radius) best=b.top;
    }
    return best;
  }

  // Intersect each box as three slabs. Handle parallel rays explicitly to
  // keep exact hits on a face or edge well-defined.
  function ray({x,y,z}, dir, max=220) {
    let best=max;
    if (dir.y) {
      const plane=((dir.y>0?CEILING:0)-y)/dir.y;
      if (plane>=0) best=Math.min(best,plane);
    }
    for (let i=0;i<tree.length;) {
      const b=tree[i], child=i+1;
      i=b.skip||child;
      let lo=0, hi=best;
      if (!dir.x) {
        if (x<b.left || x>b.right) continue;
      } else {
        const a=(b.left-x)/dir.x, c=(b.right-x)/dir.x;
        lo=Math.max(lo,Math.min(a,c)); hi=Math.min(hi,Math.max(a,c));
        if (hi<lo) continue;
      }
      if (!dir.z) {
        if (z<b.near || z>b.far) continue;
      } else {
        const a=(b.near-z)/dir.z, c=(b.far-z)/dir.z;
        lo=Math.max(lo,Math.min(a,c)); hi=Math.min(hi,Math.max(a,c));
        if (hi<lo) continue;
      }
      if (!dir.y) {
        if (y<b.bottom || y>b.top) continue;
      } else {
        const a=(b.bottom-y)/dir.y, c=(b.top-y)/dir.y;
        lo=Math.max(lo,Math.min(a,c)); hi=Math.min(hi,Math.max(a,c));
      }
      if (lo<=hi) {
        if (b.skip) i=child;
        else best=lo;
      }
    }
    return best;
  }

  // Rasterize the static map once. Reserve a small margin for corner turns.
  const open = new Uint8Array(SIZE);
  const border=Math.ceil(GUARD/STEP);
  for(let z=border;z<DEPTH-border;z++)open.fill(1,z*WIDTH+border,(z+1)*WIDTH-border);
  const margin=GUARD+.045;
  for (const b of guardBlocks) {
    const left=clamp(Math.ceil((b.left-margin)/STEP)+MID_X,0,WIDTH);
    const right=clamp(Math.floor((b.right+margin)/STEP)+MID_X+1,0,WIDTH);
    const near=clamp(Math.ceil((b.near-margin)/STEP)+MID_Z,0,DEPTH);
    const far=clamp(Math.floor((b.far+margin)/STEP)+MID_Z+1,0,DEPTH);
    for (let z=near;z<far;z++) open.fill(0,z*WIDTH+left,z*WIDTH+right);
  }
  const offsets=[1,-1,WIDTH,-WIDTH,WIDTH+1,WIDTH-1,1-WIDTH,-WIDTH-1];
  const edges=new Uint8Array(SIZE);
  for (let i=0;i<SIZE;i++) {
    if (!open[i]) continue;
    // The closed outside rows keep the eight neighbour reads in bounds.
    // Both side cells must be open for a diagonal.
    const e=open[i+1],w=open[i-1],s=open[i+WIDTH],n=open[i-WIDTH];
    edges[i]=e|(w<<1)|(s<<2)|(n<<3)|((s&e&open[i+WIDTH+1])<<4)|
      ((s&w&open[i+WIDTH-1])<<5)|((n&e&open[i-WIDTH+1])<<6)|((n&w&open[i-WIDTH-1])<<7);
  }
  // 601 × 361 cells require parent and queue indices wider than 16 bits.
  const next = new Int32Array(SIZE).fill(-1);
  const scratch = new Int32Array(SIZE);
  const queue = new Int32Array(SIZE);
  function nearest(x,z,links) {
    const cx=clamp(Math.round(x/STEP)+MID_X,0,WIDTH-1);
    const cz=clamp(Math.round(z/STEP)+MID_Z,0,DEPTH-1);
    let best=-1, cost=Infinity;
    // A jumping player can stand on a box. In that case pursue its edge.
    for (let r=0;r<Math.max(WIDTH,DEPTH);r++) {
      for (let j=Math.max(0,cz-r); j<=Math.min(DEPTH-1,cz+r); j++) {
        // Visit just the perimeter when the nearest connected cell lies far away.
        const stride=Math.abs(j-cz)===r?1:r*2;
        for (let k=cx-r; k<=cx+r; k+=stride) {
          if (k<0||k>=WIDTH) continue;
          const i=j*WIDTH+k;
          if (!open[i] || (links && links[i]<0)) continue;
          const d=(gridX(i)-x)**2+(gridZ(i)-z)**2;
          if (d<cost) { cost=d; best=i; }
        }
      }
      if (best!==-1) break;
    }
    return best;
  }

  // Reuse the queue only during a synchronous search. The player and squad
  // retain separate parent tables so local queries never change the radar.
  function search(root,links,stop=-1) {
    links.fill(-1);
    queue[0]=root;
    links[root]=root;
    if (root===stop) return;
    let count=1;
    for (let head=0;head<count;head++) {
      const i=queue[head];
      for (let mask=edges[i];mask;mask&=mask-1) {
        const k=31-Math.clz32(mask&-mask);
        const n=i+offsets[k];
        if (links[n]!==-1) continue;
        links[n]=i;
        if (n===stop) return;
        queue[count++]=n;
      }
    }
  }

  let destination=-1, tx=0, tz=0;
  function flow(target) {
    tx=target.x; tz=target.z;
    const root=nearest(tx,tz);
    if (root===destination) return;
    destination=root;
    if (root>=0) search(root,next);
  }

  // Segment against the map expanded by the guard radius. This lets the
  // guard aim a few cells ahead without clipping a corner on the inside.
  function clear(x,z,ex,ez) {
    const dx=ex-x, dz=ez-z, r=GUARD-.00001;
    const left=Math.min(x,ex)-r,right=Math.max(x,ex)+r;
    const near=Math.min(z,ez)-r,far=Math.max(z,ez)+r;
    for (let i=0;i<tree.length;) {
      const b=tree[i], child=i+1;
      i=b.skip||child;
      if (b.bottom>=1.8 || b.top<=0 || right<b.left || left>b.right ||
          far<b.near || near>b.far) continue;
      if (dx && dz) {
        const a=(b.left-r-x)/dx,c=(b.right+r-x)/dx;
        const d=(b.near-r-z)/dz,f=(b.far+r-z)/dz;
        if (Math.max(0,Math.min(a,c),Math.min(d,f))>Math.min(1,Math.max(a,c),Math.max(d,f))) continue;
      }
      if (!b.skip) return false;
      i=child;
    }
    return true;
  }
  function walkable(x,z) {
    return Math.abs(x)<=MID_X*STEP-GUARD && Math.abs(z)<=MID_Z*STEP-GUARD && clear(x,z,x,z);
  }
  function direction(x,z) {
    const len=Math.hypot(x,z);
    return len>EPS ? {x:x/len,z:z/len} : {x:0,z:0};
  }
  function steer({x,z}) {
    if (destination<0) return {x:0,z:0};
    if (clear(x,z,tx,tz)) return direction(tx-x,tz-z);
    const i=nearest(x,z,next);
    if (i<0) return {x:0,z:0};
    let goal=i;
    for (let n=0;n<6 && goal!==destination;n++) {
      const candidate=next[goal];
      if (!clear(x,z,gridX(candidate),gridZ(candidate))) break;
      goal=candidate;
    }
    return direction(gridX(goal)-x,gridZ(goal)-z);
  }

  // Collapse straight runs in either table, retaining only necessary turns.
  function trace(x,z,cell,links,root,ex,ez) {
    const points=[{x,z}];
    while (cell!==root) {
      if (clear(x,z,ex,ez)) break;
      let end=links[cell];
      while (end!==root && clear(x,z,gridX(links[end]),gridZ(links[end]))) end=links[end];
      cell=end;
      x=gridX(cell);
      z=gridZ(cell);
      points.push({x,z});
    }
    if (x!==ex || z!==ez) points.push({x:ex,z:ez});
    return points;
  }
  // Radar route: include both the objective and the player's current position.
  function route(from) {
    if (destination<0) return [];
    const cell=nearest(from.x,from.z,next);
    if (cell<0) return [];
    let {x,z}=from;
    if (floor(from,.35,1.8)>0 || guardBlocks.some(b=>
      x>=b.left && x<=b.right && z>=b.near && z<=b.far
    )) {
      x=gridX(cell);
      z=gridZ(cell);
    }
    return trace(x,z,cell,next,destination,tx,tz);
  }
  // Squad path: start the search at the unit and stop as soon as the goal
  // is reached. If it lies in a different component, snap to this one.
  function path(from,to) {
    let {x,z}=to;
    if (Math.abs(x)<=MID_X*STEP-GUARD && Math.abs(z)<=MID_Z*STEP-GUARD &&
        clear(from.x,from.z,x,z)) return [{x,z}];
    const start=nearest(from.x,from.z);
    if (start<0) return [];
    let goal=nearest(x,z);
    search(start,scratch,goal);
    if (scratch[goal]<0) goal=nearest(x,z,scratch);
    if (!walkable(x,z) || !clear(x,z,gridX(goal),gridZ(goal))) {
      x=gridX(goal);
      z=gridZ(goal);
    }
    const result=trace(x,z,goal,scratch,start,from.x,from.z);
    result.pop();
    return result.reverse();
  }
  return {move,expand,fits,ray,flow,steer,floor,route,clear,walkable,path};
}
