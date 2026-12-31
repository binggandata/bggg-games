/*!
 * Based on Operation Ironhold (weapon view models).
 * Adapted for 显卡大劫案 with independently lit hardware, glove insignia,
 * grouped geometry, new poses, animation, decals and interface sounds.
MIT License

Copyright (c) 2026 StarKnightt

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

 */
import {createSound} from './sound.js'
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI;
const rand = (lo,hi) => lo + Math.random()*(hi-lo);
const clamp = (v,lo=0,hi=1) => Math.min(hi,Math.max(lo,v));
function cvs(w,h=w) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  return [c,c.getContext('2d')];
}
function finishTex(c) {
  const tex=new THREE.CanvasTexture(c);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}
function grain(ctx,s,n) {
  const p=ctx.getImageData(0,0,s,s);
  for(let i=0;i<p.data.length;i+=4){
    const k=rand(-n,n);
    for(let j=0;j<3;j++) p.data[i+j]+=k;
  }
  ctx.putImageData(p,0,0);
}

function glow(star=false) {
  const [c,x]=cvs(128);
  const g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'#fff');
  g.addColorStop(.21,star?'#fff9bf':'#ffffff77');
  g.addColorStop(1,star?'#ff740000':'#ffffff00');
  x.fillStyle=g;
  if(star){
    x.beginPath();
    for(let i=0;i<24;i++){
      const a=PI*i/12, r=i%2?rand(9,20):rand(37,64);
      x.lineTo(64+r*Math.sin(a),64+r*Math.cos(a));
    }
    x.fill();
  }else x.fillRect(0,0,128,128);
  return finishTex(c);
}
const TEX={glow:glow()};

function makeWearTex(base, dark, light, speckle){
  const S=256, [c,x]=cvs(S);
  x.fillStyle=base; x.fillRect(0,0,S,S);
  /* broad mottling so large flats aren't one value */
  for (let i=0;i<90;i++){
    const cx=rand(0,S), cy=rand(0,S), r=rand(10,54);
    const g=x.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0, Math.random()<0.5?dark:light);
    g.addColorStop(1,'rgba(0,0,0,0)');
    x.globalAlpha=rand(0.05,0.16); x.fillStyle=g;
    x.beginPath(); x.arc(cx,cy,r,0,7); x.fill();
  }
  /* micro scratches, mostly along the long axis of a machined part */
  x.globalAlpha=1;
  for (let i=0;i<220;i++){
    const x0=rand(0,S), y0=rand(0,S), len=rand(6,70);
    x.strokeStyle = Math.random()<0.55 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)';
    x.lineWidth = Math.random()<0.85 ? 1 : 2;
    x.beginPath(); x.moveTo(x0,y0);
    x.lineTo(x0+len, y0+rand(-2.5,2.5)); x.stroke();
  }
  /* edge-wear speckle: bare metal coming through the coating */
  if (speckle){
    for (let i=0;i<170;i++){
      x.fillStyle = 'rgba(255,255,255,'+rand(0.18,0.46).toFixed(2)+')';
      x.fillRect(rand(0,S), rand(0,S), rand(1,3), rand(1,2));
    }
  }
  grain(x,S,11);
  return finishTex(c,[1,1]);
}
/* Kept near white on purpose: this is a detail map that modulates the material
   colour, not the albedo itself. A mid-grey base would darken every tint by
   more than half. */
const TEX_GUNMETAL = makeWearTex('#e2e2e0','#a6a6a4','#ffffff', true);
const TEX_POLYMER  = makeWearTex('#e0dfdc','#a3a29e','#ffffff', false);

/* Ripstop for the sleeves. A flat colour on a smooth cylinder is what makes an
   arm read as a plastic tube instead of a limb, so this leans on a visible weave
   plus soft blotching to break the silhouette up under any light. */
const TEX_SLEEVE = (()=>{
  const S=256, [c,x]=cvs(S);
  x.fillStyle='#dedbd4'; x.fillRect(0,0,S,S);
  for (let i=0;i<70;i++){
    const cx=rand(0,S), cy=rand(0,S), r=rand(14,52);
    const g=x.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0, Math.random()<0.5?'#9d9a92':'#ffffff');
    g.addColorStop(1,'rgba(0,0,0,0)');
    x.globalAlpha=rand(0.06,0.20); x.fillStyle=g;
    x.beginPath(); x.arc(cx,cy,r,0,7); x.fill();
  }
  x.globalAlpha=1;
  x.strokeStyle='rgba(0,0,0,0.055)'; x.lineWidth=1;
  for (let i=0;i<S;i+=6){
    x.beginPath(); x.moveTo(i,0); x.lineTo(i,S); x.stroke();
    x.beginPath(); x.moveTo(0,i); x.lineTo(S,i); x.stroke();
  }
  x.strokeStyle='rgba(255,255,255,0.05)';
  for (let i=3;i<S;i+=6){
    x.beginPath(); x.moveTo(i,0); x.lineTo(i,S); x.stroke();
  }
  grain(x,S,9);
  return finishTex(c,[1,1]);
})();

/* Same story as the soldier camo: primitive UVs run 0..1 regardless of size, so
   a shared map stretches wildly between a barrel and a stock. Run over the
   finished model once and rescale by actual dimensions instead of touching a
   hundred construction call sites. */
const GUN_PER_M = 5.5;
function texelize(root, perM){
  root.traverse(o=>{
    const g = o.isMesh && o.material && o.material.map ? o.geometry : null;
    if (!g || !g.attributes.uv || g.userData.uvScaled) return;
    g.userData.uvScaled = true;
    const uv = g.attributes.uv;
    g.computeBoundingBox();
    const s = g.boundingBox.getSize(new THREE.Vector3());
    if (uv.count === 24){                       // BoxGeometry: px nx py ny pz nz
      const face = [[s.z,s.y],[s.z,s.y],[s.x,s.z],[s.x,s.z],[s.x,s.y],[s.x,s.y]];
      for (let f=0; f<6; f++){
        const su = face[f][0]*perM, sv = face[f][1]*perM;
        for (let i=f*4; i<f*4+4; i++) uv.setXY(i, uv.getX(i)*su, uv.getY(i)*sv);
      }
    } else {                                    // cylinders, spheres, cones
      const k = Math.max(s.x,s.y,s.z)*perM;
      for (let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*k, uv.getY(i)*k);
    }
    uv.needsUpdate = true;
  });
}

const GUNMETAL = new THREE.MeshStandardMaterial({map:TEX_GUNMETAL, color:0x40444b, metalness:.22, roughness:.46});
const POLYMER  = new THREE.MeshStandardMaterial({map:TEX_POLYMER,  color:0x242830, metalness:.05, roughness:.76});
const POLYTAN  = new THREE.MeshStandardMaterial({map:TEX_POLYMER,  color:0x59616a, metalness:.05, roughness:.78});
const STEEL    = new THREE.MeshStandardMaterial({map:TEX_GUNMETAL, color:0xb9c6d3, metalness:.28, roughness:.32});
const GLOVE    = new THREE.MeshStandardMaterial({map:TEX_POLYMER,  color:0x383a3f, metalness:.04, roughness:.88});
const GLOVEPAD = new THREE.MeshStandardMaterial({color:0x171a20, metalness:.10, roughness:.60});
const CRIMSON = new THREE.MeshStandardMaterial({color:0xe20b20,emissive:0xb3000f,emissiveIntensity:.55,roughness:.29,metalness:.20});
const PATCH = new THREE.MeshStandardMaterial({roughness:.72,metalness:.1,emissiveIntensity:.25});
const SLEEVE   = new THREE.MeshStandardMaterial({map:TEX_SLEEVE, color:0x424c58, metalness:.02, roughness:.92});
const SLEEVE_D = new THREE.MeshStandardMaterial({map:TEX_SLEEVE, color:0x363b42, metalness:.02, roughness:.94});
const ACCENT_R = new THREE.MeshStandardMaterial({color:0xff2a1a, emissive:0xff2a1a, emissiveIntensity:1.4, roughness:.5});
/* Actual glass. This used to be an opaque disc, which put a dark plate across
   the sight line at exactly the moment you aimed at something — the target sat
   behind its own optic. Tinted and mostly clear reads like a coated lens, keeps
   enough cast for the dot to sit against, and lets you see what you are
   shooting. depthWrite off so it blends with the world instead of masking it. */
const OPTIC_GLASS = new THREE.MeshStandardMaterial({color:0x3d6274, metalness:.42, roughness:.10,
                                                    emissive:0x0b1a22, emissiveIntensity:.30,
                                                    transparent:true, opacity:0.20, depthWrite:false});
/* optic bodies are open tubes, so their inner wall has to render too */
const TUBE_MAT = new THREE.MeshStandardMaterial({color:0x282c34, metalness:.18, roughness:.55,
                                                 side:THREE.DoubleSide});
function part(parent, geo, mat, x,y,z, rx,ry,rz, sx,sy,sz){
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x||0,y||0,z||0);
  m.rotation.set(rx||0,ry||0,rz||0);
  if (sx!==undefined) m.scale.set(sx, sy===undefined?sx:sy, sz===undefined?sx:sz);
  parent.add(m);
  return m;
}
const B = (w,h,d)=>new THREE.BoxGeometry(w,h,d);
const CYL = (r1,r2,h,s)=>new THREE.CylinderGeometry(r1,r2,h,s||10);
const CYLZ = (r1,r2,h,s)=>{ const g=CYL(r1,r2,h,s); g.rotateX(PI/2); return g; };
/** open-ended tube along Z — used for optics you have to see through */
const TUBEZ = (r,h,s)=>{ const g=new THREE.CylinderGeometry(r,r,h,s||16,1,true); g.rotateX(PI/2); return g; };

/** tactical glove — palm, fingers wrapped, thumb */
function makeHand(flip){
  const g = new THREE.Group();
  const s = flip?-1:1;
  part(g, B(0.072,0.048,0.10), GLOVE, 0,0,0);
  part(g, B(0.074,0.024,0.052), GLOVEPAD, 0,0.014,-0.012);
  /* fingers curl forward+down around the grip */
  for (let i=0;i<4;i++){
    const fg = new THREE.Group();
    fg.position.set(s*(0.026 - i*0.0175), -0.016, 0.046);
    fg.rotation.x = -1.15 - i*0.06;
    g.add(fg);
    part(fg, B(0.016,0.014,0.044), GLOVE, 0,0,0.020);
    const tip = new THREE.Group(); tip.position.set(0,0,0.042); tip.rotation.x=-0.95; fg.add(tip);
    part(tip, B(0.016,0.013,0.034), GLOVE, 0,0,0.016);
  }
  /* thumb */
  const th = new THREE.Group();
  th.position.set(s*-0.032,0.004,0.024); th.rotation.set(-0.5,s*0.55,0);
  g.add(th);
  part(th, B(0.019,0.018,0.050), GLOVE, 0,0,0.024);
  /* wrist, then a forearm raked steeply down/back. It runs long on purpose:
     an arm that stops in mid-air makes the whole weapon read as a floating
     prop, so this one leaves the bottom of the frame instead of ending. */
  part(g, CYLZ(0.030,0.034,0.046,10), GLOVEPAD, 0,0,-0.052);
  const fore = new THREE.Group();
  fore.rotation.set(flip?.56:.72, flip?-.78:.49, s*.16);
  part(fore, CYLZ(.044,.044,.02,12), PATCH, 0,0,.053);
  part(fore, CYLZ(.046,.046,.01,12), GLOVEPAD, 0,0,.068);
  part(fore, CYLZ(.049,.049,.042,12), GLOVEPAD, 0,0,.155);
  part(fore, CYLZ(.050,.050,.008,12), PATCH, 0,0,.165);
  part(g, B(.060,.005,.009), PATCH, 0,.026,-.022);
  g.add(fore);
  part(fore, CYLZ(0.040,0.040,0.022,12), GLOVEPAD, 0,0,0.026);      // glove cuff
  part(fore, CYLZ(0.038,0.049,0.20,12), SLEEVE,   0,0,0.14);        // forearm
  part(fore, CYLZ(0.049,0.056,0.30,12), SLEEVE_D, 0,0,0.38);        // upper sleeve, into frame edge
  /* elbow pad reads as kit rather than skin at the frame edge */
  part(fore, B(0.084,0.030,0.10), GLOVEPAD, 0,-0.030,0.30);
  return g;
}

function buildRifle(){
  const G = new THREE.Group();
  /* upper receiver */
  part(G, B(0.076,0.088,0.30), GUNMETAL, 0,0,-0.05);
  part(G, B(0.060,0.028,0.34), GUNMETAL, 0,0.052,-0.06);           // flat top
  /* picatinny teeth */
  for (let i=0;i<14;i++) part(G, B(0.052,0.010,0.010), POLYMER, 0,0.070,-0.20+i*0.024);
  /* lower receiver + mag well */
  part(G, B(0.056,0.072,0.13), POLYMER, 0,-0.062,-0.06);
  const mag = new THREE.Group(); mag.position.set(0,-0.135,-0.045); mag.rotation.x=0.18; G.add(mag);
  part(mag, B(0.048,0.150,0.082), POLYTAN, 0,0,0);
  part(mag, B(0.052,0.016,0.086), POLYMER, 0,-0.080,0);
  /* handguard with vents */
  part(G, B(0.070,0.074,0.26), POLYMER, 0,-0.004,-0.30);
  for (let i=0;i<5;i++){
    part(G, B(0.074,0.016,0.020), GUNMETAL, 0,-0.024,-0.40+i*0.045);
  }
  part(G, B(0.050,0.014,0.24), POLYMER, 0,0.048,-0.30);
  /* barrel + flash hider */
  part(G, CYLZ(0.0165,0.0165,0.34,10), STEEL, 0,0.006,-0.50);
  part(G, CYLZ(0.024,0.021,0.062,10), GUNMETAL, 0,0.006,-0.685);
  for (let i=0;i<3;i++) part(G, B(0.052,0.006,0.018), GUNMETAL, 0,0.006,-0.672+i*0.02);
  part(G, CYLZ(0.020,0.020,0.014,10), POLYMER, 0,0.006,-0.716);   // bore
  /* gas block + front sight */
  part(G, B(0.040,0.052,0.05), GUNMETAL, 0,0.020,-0.44);
  part(G, B(0.014,0.052,0.012), GUNMETAL, 0,0.062,-0.44);
  /* red-dot optic — the tube is open so the dot is visible down the sight line */
  const opt = new THREE.Group(); opt.position.set(0,0.100,-0.10); G.add(opt);
  part(opt, B(0.034,0.024,0.090), POLYMER, 0,-0.008,0);             // mount, under the tube
  part(opt, TUBEZ(0.0235,0.115,18), TUBE_MAT, 0,0.018,0);
  part(opt, TUBEZ(0.0265,0.010,18), TUBE_MAT, 0,0.018,-0.058);
  part(opt, TUBEZ(0.0265,0.010,18), TUBE_MAT, 0,0.018,0.058);
  part(opt, CYLZ(0.0210,0.0210,0.003,18), OPTIC_GLASS, 0,0.018,-0.048);
  part(opt, B(0.017,0.012,0.026), POLYMER, 0,0.046,0.012);          // elevation turret
  /* emitter plus an additive bloom the post pass can catch — a plain sphere
     just reads as a red speck instead of a lit reticle floating on the glass */
  /* Sized against clear glass. It was drawn to carry over an opaque dark lens;
     now that you can see through the sight, anything that big is a red smear
     sitting on whatever you are aiming at. */
  const dot = part(opt, new THREE.SphereGeometry(0.00165,8,6), ACCENT_R, 0,0.018,-0.040);
  const dotGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map:TEX.glow, color:0xff3320, transparent:true, blending:THREE.AdditiveBlending,
    depthWrite:false, opacity:0.80 }));
  dotGlow.scale.set(0.015,0.015,1);
  dotGlow.position.set(0,0.018,-0.0385);
  opt.add(dotGlow);
  /* charging handle + ejection port + brass deflector */
  part(G, B(0.030,0.014,0.05), GUNMETAL, 0,0.038,0.10);
  part(G, B(0.010,0.030,0.075), GUNMETAL, 0.040,0.014,-0.045);
  part(G, B(0.016,0.034,0.030), GUNMETAL, 0.042,0.030,0.030);
  /* forward assist */
  part(G, CYLZ(0.011,0.011,0.03,8), GUNMETAL, -0.042,0.008,0.077);
  /* pistol grip */
  const grip = new THREE.Group(); grip.position.set(0,-0.086,0.048); grip.rotation.x=-0.30; G.add(grip);
  part(grip, B(0.048,0.125,0.062), POLYMER, 0,-0.055,0);
  part(grip, B(0.050,0.030,0.066), GLOVEPAD, 0,-0.108,0);
  /* trigger + guard */
  part(G, B(0.014,0.030,0.010), STEEL, 0,-0.052,-0.015);
  part(G, B(0.048,0.010,0.056), POLYMER, 0,-0.072,-0.020);
  part(G, B(0.048,0.036,0.010), POLYMER, 0,-0.056,-0.046);
  /* stock */
  part(G, CYLZ(0.021,0.021,0.14,10), GUNMETAL, 0,-0.006,0.18);
  const st = new THREE.Group(); st.position.set(0,-0.010,0.235); G.add(st);
  part(st, B(0.062,0.088,0.13), POLYMER, 0,0,0);
  part(st, B(0.066,0.104,0.024), GLOVEPAD, 0,-0.006,0.072);
  part(st, B(0.048,0.030,0.10), POLYMER, 0,0.052,-0.01);
  /* sling swivel */
  part(G, B(0.008,0.026,0.008), STEEL, 0.036,-0.036,0.16);

  const muzzle = new THREE.Object3D(); muzzle.position.set(0,0.006,-0.73); G.add(muzzle);
  const eject  = new THREE.Object3D(); eject.position.set(0.055,0.02,-0.03); G.add(eject);

  const hands = new THREE.Group(); G.add(hands);
  const rh = makeHand(false); rh.position.set(0.008,-0.140,0.075); rh.rotation.set(0.30,0,0.10); hands.add(rh);
  const lh = makeHand(true);  lh.position.set(-0.010,-0.072,-0.315); lh.rotation.set(0.05,0.0,-0.18);
  hands.add(lh);

  return { group:G, muzzle, eject, dot, dotGlow, hands, mag, lh,
           basePos:new THREE.Vector3(.214,-.224,-.798), baseRot:new THREE.Vector3(.040,.176,.075),
           adsPos:new THREE.Vector3(0,-.118,-.490) };
}

function buildShotgun(){
  const G = new THREE.Group();
  /* receiver */
  part(G, B(0.082,0.098,0.26), GUNMETAL, 0,0,-0.02);
  part(G, B(0.086,0.017,0.20), POLYMER, 0,0.050,-0.03);
  part(G, B(0.014,0.040,0.075), GUNMETAL, 0.044,0.006,-0.03);      // ejection port
  /* barrel + heat shield */
  part(G, CYLZ(0.0235,0.0235,0.60,12), GUNMETAL, 0,0.020,-0.44);
  for (let i=0;i<7;i++) part(G, B(0.056,0.010,0.014), STEEL, 0,0.050,-0.30-i*0.055);
  part(G, B(0.010,0.016,0.30), STEEL, 0.030,0.038,-0.42);
  part(G, B(0.010,0.016,0.30), STEEL, -0.030,0.038,-0.42);
  part(G, CYLZ(0.028,0.026,0.05,12), GUNMETAL, 0,0.020,-0.735);
  part(G, CYLZ(0.021,0.021,0.012,12), POLYMER, 0,0.020,-0.756);
  /* front bead, raised on a post so the sight line clears the heat shield */
  part(G, B(0.008,0.020,0.010), STEEL, 0,0.052,-0.72);
  part(G, new THREE.SphereGeometry(0.0040,8,6), ACCENT_R, 0,0.065,-0.72);
  /* tube magazine */
  part(G, CYLZ(0.0195,0.0195,0.52,10), GUNMETAL, 0,-0.030,-0.40);
  part(G, CYLZ(0.022,0.022,0.03,10), STEEL, 0,-0.030,-0.665);
  part(G, B(0.012,0.030,0.014), STEEL, 0,-0.052,-0.34);
  /* pump forend (animated) */
  const forend = new THREE.Group(); forend.position.set(0,-0.014,-0.34); G.add(forend);
  part(forend, B(0.078,0.070,0.185), POLYMER, 0,0,0);
  for (let i=0;i<6;i++) part(forend, B(0.082,0.011,0.013), GLOVEPAD, 0,-0.016,-0.070+i*0.028);
  part(forend, B(0.070,0.020,0.19), POLYMER, 0,0.034,0);
  /* stock */
  const st = new THREE.Group(); st.position.set(0,-0.028,0.19); st.rotation.x=0.10; G.add(st);
  part(st, B(0.066,0.10,0.20), POLYMER, 0,-0.008,0.06);
  part(st, B(0.070,0.118,0.026), GLOVEPAD, 0,-0.020,0.164);
  part(st, B(0.050,0.025,0.125), POLYMER, 0,0.049,0.03);
  /* grip area */
  const grip = new THREE.Group(); grip.position.set(0,-0.062,0.075); grip.rotation.x=-0.38; G.add(grip);
  part(grip, B(0.050,0.115,0.062), POLYMER, 0,-0.052,0);
  part(G, B(0.014,0.028,0.010), STEEL, 0,-0.048,-0.012);
  part(G, B(0.046,0.010,0.056), GUNMETAL, 0,-0.068,-0.016);
  /* shell carrier hint */
  part(G, B(0.052,0.014,0.08), GLOVEPAD, 0,-0.052,-0.06);

  const muzzle = new THREE.Object3D(); muzzle.position.set(0,0.020,-0.77); G.add(muzzle);
  const eject  = new THREE.Object3D(); eject.position.set(0.06,0.01,-0.02); G.add(eject);

  const hands = new THREE.Group(); G.add(hands);
  const rh = makeHand(false); rh.position.set(0.006,-0.118,0.100); rh.rotation.set(0.38,0,0.10); hands.add(rh);
  const lh = makeHand(true);  lh.rotation.set(0.06,0,-0.15);
  forend.add(lh); lh.position.set(-0.006,-0.064,-0.005);   // rides the pump

  return { group:G, muzzle, eject, forend, hands, lh, stock:st,
           basePos:new THREE.Vector3(.222,-.212,-.806), baseRot:new THREE.Vector3(.041,.184,.071),
           adsPos:new THREE.Vector3(0,-.065,-.670) };                                 // front bead
}

function buildPistol(){
  const G = new THREE.Group();
  /* slide */
  const slide = new THREE.Group(); G.add(slide);
  part(slide, B(0.046,0.054,0.215), GUNMETAL, 0,0.012,-0.055);
  part(slide, B(0.048,0.014,0.215), POLYMER, 0,0.036,-0.055);
  for (let i=0;i<7;i++) part(slide, B(0.049,0.030,0.004), GLOVEPAD, 0,0.010,-0.002+i*0.007);
  part(slide, B(0.009,0.013,0.010), STEEL, 0,0.045,-0.150);        // front post
  part(slide, B(0.006,0.008,0.011), ACCENT_R, 0,0.047,-0.150);     // front bead
  /* rear sight is split so the notch actually shows the target */
  part(slide, B(0.010,0.013,0.012), STEEL, -0.010,0.045,0.036);
  part(slide, B(0.010,0.013,0.012), STEEL,  0.010,0.045,0.036);
  part(slide, B(0.005,0.006,0.013), ACCENT_R, -0.011,0.046,0.036);
  part(slide, B(0.005,0.006,0.013), ACCENT_R,  0.011,0.046,0.036);
  part(slide, B(0.014,0.030,0.062), GUNMETAL, 0.026,0.014,-0.030); // ejection port
  part(slide, CYLZ(0.0135,0.0135,0.03,10), STEEL, 0,0.008,-0.160);
  part(slide, CYLZ(0.010,0.010,0.012,10), POLYMER, 0,0.008,-0.170);
  /* frame */
  part(G, B(0.040,0.032,0.185), POLYMER, 0,-0.024,-0.045);
  part(G, B(0.044,0.012,0.10), POLYMER, 0,-0.040,-0.100);          // accessory rail
  for (let i=0;i<3;i++) part(G, B(0.046,0.014,0.010), GLOVEPAD, 0,-0.040,-0.070-i*0.024);
  /* grip + magwell */
  const grip = new THREE.Group(); grip.position.set(0,-0.040,0.030); grip.rotation.x=-0.28; G.add(grip);
  part(grip, B(0.042,0.135,0.058), POLYMER, 0,-0.066,0);
  for (let i=0;i<5;i++) part(grip, B(0.044,0.009,0.062), GLOVEPAD, 0,-0.028-i*0.021,0);
  part(grip, B(0.046,0.014,0.062), GUNMETAL, 0,-0.136,0);
  /* trigger guard */
  part(G, B(0.040,0.009,0.052), POLYMER, 0,-0.056,-0.018);
  part(G, B(0.040,0.030,0.009), POLYMER, 0,-0.043,-0.041);
  part(G, B(0.011,0.026,0.009), STEEL, 0,-0.038,-0.014);
  /* hammer / beavertail */
  part(G, B(0.020,0.020,0.026), GUNMETAL, 0,0.006,0.062);
  part(G, B(0.034,0.010,0.040), POLYMER, 0,-0.010,0.058);

  const muzzle = new THREE.Object3D(); muzzle.position.set(0,0.008,-0.185); G.add(muzzle);
  const eject  = new THREE.Object3D(); eject.position.set(0.04,0.02,-0.03); G.add(eject);

  const hands = new THREE.Group(); G.add(hands);
  const rh = makeHand(false); rh.position.set(0.010,-0.108,0.052); rh.rotation.set(0.28,0,0.12); hands.add(rh);
  const lh = makeHand(true);  lh.position.set(-0.040,-0.072,0.008); lh.rotation.set(0.34,0.22,-0.30);
  hands.add(lh);

  return { group:G, muzzle, eject, slide, hands, lh,
           basePos:new THREE.Vector3(.120,-.105,-.431), baseRot:new THREE.Vector3(.037,.214,.067),
           adsPos:new THREE.Vector3(0,-.047,-.388) };                                // front post
}

const CERAMIC=new THREE.MeshStandardMaterial({color:0xf5f6f8,roughness:.32,metalness:.12});
const GOLD=new THREE.MeshStandardMaterial({color:0xffbc54,metalness:.44,roughness:.33,emissive:0x673508,emissiveIntensity:.62});

// Eight curved petals reflected around the vertical centre.
function petals(c,x,y,w,h){
  c.save();
  c.translate(x+w/2,y); c.scale(w/200,h/140);
  const grad=c.createLinearGradient(0,0,0,140);
  grad.addColorStop(0,'#ff2433'); grad.addColorStop(.55,'#e1061a');grad.addColorStop(1,'#ab0015');
  c.fillStyle=grad;
  for(let i=0;i<2;i++){
    for(const path of [
      'M 4 128 Q -2 37 10 0 C 43 13 43 42 32 67 Q 22 93 4 128',
      'M 10 129 Q 40 64 41 21 C 82 46 72 77 10 129',
      'M 15 132 Q 66 91 78 55 C 115 96 80 112 15 132',
      'M 19 137 Q 77 122 100 109 Q 92 148 19 137'
    ])c.fill(new Path2D(path));
    c.scale(-1,1);
  }
  c.restore();
}

function plate(chip){
  const [canvas,c]=cvs(768,chip?576:192);
  const silver=c.createLinearGradient(0,0,768,172);
  silver.addColorStop(0,'#bec7cf'); silver.addColorStop(.32,'#f8fafb');
  silver.addColorStop(.78,'#e6ebef');silver.addColorStop(1,'#a3aab3');
  c.fillStyle=silver;c.fillRect(0,0,canvas.width,canvas.height);
  c.textBaseline='middle';
  c.fillStyle='#15191d';
  if(chip){
    petals(c,29,34,238,193);
    c.font='900 119px Arial,sans-serif'; c.fillText('HUAWEI',292,150,445);
    c.fillStyle='#c30019';c.fillRect(0,260,768,316);
    c.fillStyle='#fff';c.font='900 169px "PingFang SC","Microsoft YaHei",Arial,sans-serif';
    c.fillText('昇腾',16,420,223);
    c.font='900 202px Arial,sans-serif'; c.fillText('950DT',269,430,478);
  }else{
    petals(c,18,22,187,142);
    c.font='900 154px Arial,sans-serif'; c.fillText('HUAWEI',225,111,515);
  }
  return new THREE.MeshBasicMaterial({map:finishTex(canvas)});
}
const nameplate=plate(false), chipFace=plate(true);

// The readout is on the heat spreader. Recessed pins and capacitors sit on
// the carrier board, so the silhouette and highlights follow the gun's pose.
function ascendModule(g,slot){
  const carrier=new THREE.Group();
  const [y,z,pitch,scale]=[
    [.066,.172,.17,.92],
    [.039,.184,.13,.92],
    [.014,.075,1.28,.61]
  ][slot];
  g.add(carrier);
  carrier.position.set(0,y,z);
  carrier.rotation.x=pitch;
  carrier.scale.setScalar(scale);
  if(slot===2)carrier.scale.z*=.73;
  part(carrier,B(.094,.023,.111),POLYMER,0,-.013,0);
  part(carrier,B(.105,.010,.117),STEEL,0,-.004,0);
  part(carrier,B(.103,.004,.115),CRIMSON,0,.001,0);
  part(carrier,B(.102,.003,.113),GLOVEPAD,0,.004,0);
  for(const side of [-1,1]){
    for(let i=-5;i<=5;i++){
      part(carrier,B(.010,.002,.004),GOLD,side*.045,.006,i*.008);
      part(carrier,B(.004,.004,.008),GOLD,i*.0077,.006,side*.050);
    }
    for(const edge of [-1,1]){
      part(carrier,CYL(.0034,.0034,.004,8),STEEL,side*.046,.006,edge*.050);
      part(carrier,B(.004,.001,.0014),GLOVEPAD,side*.046,.008,edge*.050,0,PI/4);
    }
    part(carrier,B(.003,.008,.088),CERAMIC,side*.052,-.005,0);
    for(let i=-3;i<=3;i++){
      part(carrier,B(.003,.009,.006),GUNMETAL,side*.047,-.014,i*.012);
    }
  }
  part(carrier,B(.081,.007,.094),STEEL,0,.008,0);
  part(carrier,B(.078,.003,.090),CERAMIC,0,.012,0);
  part(carrier,new THREE.PlaneGeometry(.076,.088),chipFace,0,.014,0,-PI/2);
}

// Apply flat decals after texturing so the lettering never repeats.
function trim(vm,slot) {
  const g=vm.slide || vm.group;
  const [x,y,z,len,h]=[
    [-.039,.001,-.085,.206,.047],
    [-.042,.004,-.031,.205,.052],
    [-.024,.010,-.081,.140,.032]
  ][slot];
  part(g,new THREE.PlaneGeometry(len,h),nameplate,x,y,z,0,-PI/2);
  ascendModule(g,slot);
  const top=slot===2?.044:slot===1?.060:.067;
  if(slot===0) {
    for(const end of [-.158,-.042]){
      part(g,new THREE.TorusGeometry(.028,.004,6,18),STEEL,0,.118,end);
      part(g,new THREE.TorusGeometry(.024,.0018,6,18),CRIMSON,0,.118,end+.002);
    }
    for(let i=0;i<5;i++){
      part(g,B(.074,.010,.029),GLOVEPAD,0,.013,-.391+i*.039);
    }
    part(g,B(.072,.010,.224),CRIMSON,0,.028,-.314);
    part(g,B(.058,.009,.24),CERAMIC,0,.051,-.30);
    part(g,B(.083,.006,.282),STEEL,0,-.030,-.047);
    part(g,B(.064,.012,.281),CERAMIC,0,.059,-.045);
    part(g,B(.064,.005,.284),CRIMSON,0,.049,-.045);
    part(g,CYLZ(.019,.019,.019,10),CRIMSON,0,.006,-.591);
    part(g,CYLZ(.024,.024,.023,10),CRIMSON,0,-.006,.143);
    part(g,B(.066,.015,.130),CRIMSON,0,.018,.235);

    part(g,B(.049,.004,.009),CRIMSON,0,.059,.177);
    part(g,B(.063,.008,.116),STEEL,0,.034,.235);
    part(vm.mag,B(.050,.022,.083),CRIMSON,0,-.046,0);
    part(g,B(.080,.011,.027),CRIMSON,0,.037,.085);
  } else if(slot===1) {
    part(g,CYLZ(.026,.026,.02,12),CRIMSON,0,.02,-.679);
    part(g,B(.090,.008,.199),CRIMSON,0,.048,-.03);
    part(g,B(.091,.008,.202),CERAMIC,0,.055,-.03);
    part(g,B(.085,.008,.210),STEEL,0,-.030,-.03);

    part(vm.forend,B(.084,.013,.187),CRIMSON,0,.005,0);
    for(let i=0;i<4;i++) part(g,B(.083,.003,.016),STEEL,0,top,-.106+i*.025);
    for(const side of [-1,1]){
      part(g,B(.014,.02,.023),POLYMER,side*.024,.066,.053);
      part(g,B(.005,.005,.024),CRIMSON,side*.024,.068,.053);
    }
  } else {
    part(g,B(.050,.005,.213),CRIMSON,0,.029,-.055);
    part(g,B(.051,.010,.212),CERAMIC,0,.037,-.055);
    for(let j=0;j<3;j++)part(g,B(.029,.002,.006),j===2?CRIMSON:GUNMETAL,0,.044,-.02+j*.014);
    part(g,B(.050,.008,.02),CRIMSON,0,.007,-.152);
    for(let i=0;i<5;i++)part(g,B(.035,.002,.007),GUNMETAL,0,top,-.101+i*.019);
  }
  for(let i=0;i<3;i++) {
    part(g,B(.003,h*.82,len*.035),CRIMSON,x,y,z+len*(.56+.075*i),.42);
  }
}

// Bake all rigid meshes belonging to a joint in joint space.
function batch(vm){
  const joints=[vm.group,vm.mag,vm.lh,vm.forend,vm.slide].filter(Boolean);
  vm.group.updateMatrixWorld(true);
  for(const joint of joints){
    const toLocal=joint.matrixWorld.clone().invert();
    const byMaterial=new Map();
    function gather(node){
      if(node!==joint && joints.includes(node))return;
      if(node.isMesh){
        const m=node.material;
        if(!byMaterial.has(m)) byMaterial.set(m,[]);
        byMaterial.get(m).push(node);
      }
      for(const c of node.children)gather(c);
    }
    gather(joint);
    for(const [m,list] of byMaterial){
      if(list.length<2)continue;
      const geo=mergeGeometries(list.map(n=>n.geometry.applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(toLocal,n.matrixWorld)
      )));
      for(const n of list){ n.removeFromParent(); n.geometry.dispose(); }
      joint.add(new THREE.Mesh(geo,m));
    }
  }
}

// Keep the animation in weapon coordinates. The slide and pump can move
// through a light band without moving the reticle or changing the camera.
const finishVertex = `
  uniform mat4 weaponInverse;
  varying vec3 weaponPos, weaponNormal, eyeVector;
`;
const finishFragment = `
  varying vec3 weaponPos, weaponNormal, eyeVector;
  uniform vec4 ability;
  uniform vec3 accent;
  uniform float partType;
  float stripe(float phase,float spread) {
    return 1.-smoothstep(0.,spread,abs(fract(phase)-.5));
  }
  vec3 coat(vec3 base,inout float opacity) {
    float mode=ability.x, time=ability.y, fade=ability.z;
    if (fade<=0.) return base;
    vec3 p=weaponPos;
    float facing=abs(dot(normalize(weaponNormal),normalize(eyeVector)));
    float rim=pow(clamp(1.-facing,0.,1.),2.);
    float conductor=partType==1.?1.:0.;
    float fabric=partType==2.?1.:0.;
    float label=partType==3.?1.:0.;
    // Leave the sight picture clear and keep the lettering legible.
    float offAxis=length(eyeVector.xy)/max(.01,eyeVector.z);
    fade*=1.-ability.w*(1.-smoothstep(.055,.165,offAxis)*.72);
    vec3 lit=base;
    if (mode==2.) {
      // A cool reflective coating. Alpha-to-coverage reveals the scene
      // through the whole silhouette, without sorting the internal parts.
      float shine=stripe(p.y*2.9+p.z*1.5-time*.57,.13);
      float lum=dot(base,vec3(.28,.6,.12));
      vec3 blue=mix(vec3(.13,.38,.78),vec3(.43,.24,.93),.5+.5*sin(p.z*25.+time*3.));
      lit=blue*(.08+lum*.70)+vec3(.24,.68,1.)*(.70*rim+.28*shine+.20*conductor);
      lit+=vec3(.36,.65,.96)*stripe(p.y*60.+time*.65,.105)*.16;
      opacity=mix(1.,.44+.38*rim+.18*label,fade);
    } else if (mode==4.) {
      float lane=p.z*3.9+p.y*.9+time*1.8;
      float band=stripe(lane,.23);
      float bars=smoothstep(.10,.22,abs(fract((p.z+p.x*.32)*52.)-.5));
      vec3 pink=vec3(1.,.014,.32);
      vec3 diode=mix(pink,vec3(1.8,.78,1.45),band*(.35+.65*bars));
      lit=mix(base+pink*(.04+.22*rim+.23*band),diode,conductor);
      lit+=pink*band*bars*.55;
    } else if (mode==8.) {
      float wave=sin(48.*p.z+time*8.)*.105+sin(78.*p.x-time*4.)*.07;
      float flare=stripe(p.z*2.8+time*.98+wave+p.y*2.1,.29);
      vec3 fire=mix(vec3(1.,.095,.002),vec3(1.9,.81,.04),flare);
      lit=mix(base+fire*(.037+rim*.51+flare*.30),fire,conductor);
    } else if (mode==1.) {
      float sun=.58+.42*sin(time*3.9+8.*p.z);
      lit=base+vec3(1.,.52,.098)*(.023+.44*rim+.24*conductor)*(.78+.4*sun);
    } else {
      float wave=stripe(p.z*2.5+time*.86,.14);
      if(mode==0.) wave=stripe(p.y*3.7-time*.65,.06);
      if(mode==3.) wave=stripe(length(p-vec3(0.,.06,.16))*4.-time*1.48,.18);
      if(mode==5.) wave=pow(.5+.5*cos(time*6.-p.z*6.),4.);
      if(mode==6.) wave=max(wave,stripe(p.z*2.5+time*.86+.22,.10));
      if(mode==7.) {
        vec2 cell=vec2(p.z,p.y+p.x*.45)*29.;
        vec2 d=vec2(1.732,1.);
        vec2 a=mod(cell,d)-.5*d, b=mod(cell+.5*d,d)-.5*d;
        vec2 q=abs(dot(a,a)<dot(b,b)?a:b);
        float edge=max(dot(q,vec2(.866,.5)),q.y);
        wave=smoothstep(.421,.48,edge)*(.52+.42*cos(p.z*22.+time*2.));
      }
      if(mode==9.) wave=stripe(p.y*7.+sin(p.z*10.+time*4.)*.21+time*.54,.18);
      lit=mix(base+accent*(.008+.21*rim+.17*wave),accent*(.47+.52*wave),conductor*.72);
    }
    return mix(base,lit,fade*(1.-.65*label)*(1.-.54*fabric));
  }
`;

function weaponFinish(weapons,renderer){
  const cloned=new Map();
  const msaa=renderer.getContext?.().getContextAttributes?.()?.antialias;
  const uniforms={
    weaponInverse:{value:new THREE.Matrix4()},
    ability:{value:new THREE.Vector4(-1,0,0,0)},
    accent:{value:new THREE.Color()}
  };
  const palette=[0x4baaff,0xffbd72,0x90ceff,0xbe80ff,0xff318c,0x69f7d6,0x8becff,0x44e3fc,0xff8e16,0x597aff];
  const cloth=new Set([GLOVE,GLOVEPAD,SLEEVE,SLEEVE_D,PATCH]);
  for(const vm of weapons)vm.group.traverse(obj=>{
    const base=obj.material;
    if(!obj.isMesh||base===ACCENT_R||base===TUBE_MAT||base===OPTIC_GLASS)return;
    if(!cloned.has(base)){
      const mat=base.clone();
      const type=base===GOLD||base===CRIMSON?1:cloth.has(base)?2:base.isMeshBasicMaterial?3:0;
      mat.alphaToCoverage=!!msaa;
      mat.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,uniforms,{partType:{value:type}});
        shader.vertexShader=finishVertex+shader.vertexShader.replace('#include <project_vertex>',`
          #include <project_vertex>
          weaponPos=(weaponInverse*modelMatrix*vec4(transformed,1.)).xyz;
          weaponNormal=normalMatrix*normal;
          eyeVector=-mvPosition.xyz;
        `);
        shader.fragmentShader=finishFragment+shader.fragmentShader.replace('#include <opaque_fragment>',`
          float coverage=1.;
          outgoingLight=coat(outgoingLight,coverage);
          #include <opaque_fragment>
          gl_FragColor.a*=coverage;
        `);
      };
      mat.customProgramCacheKey=()=>'heist-finish';
      cloned.set(base,mat);
    }
    obj.material=cloned.get(base);
  });

  // One shared draw for the short-lived motes on 星火. No particle objects
  // are created when activating, switching weapon, or restarting the match.
  const embers=new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    new THREE.MeshBasicMaterial({color:0xffb333,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}),
    14
  );
  const tr=new THREE.Object3D();
  embers.frustumCulled=false;
  embers.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  function clear(){
    uniforms.ability.value.set(-1,0,0,0);
    embers.visible=false;
    embers.removeFromParent();
  }
  function update(g,slot,skill,time,remaining,ads,obscured){
    const state=uniforms.ability.value;
    if(skill<0||remaining<=0){
      if(state.x!==-1)clear();
      return;
    }
    if(state.x!==skill)uniforms.accent.value.setHex(palette[skill]);
    const fade=clamp(.42+time*5)*clamp(remaining*4);
    state.set(skill,time,fade,ads);
    g.updateMatrix();
    uniforms.weaponInverse.value.copy(g.matrix).invert();
    embers.visible=skill===8&&ads<.65&&obscured<.4;
    if(!embers.visible)return;
    if(embers.parent!==g)g.add(embers);
    embers.material.opacity=fade*(1-ads/.65)*(1-obscured/.4);
    const length=slot===2?.16:.41;
    for(let i=0;i<embers.count;i++){
      const phase=(time*(1.23+(i%4)*.22)+i*.618)%1;
      const lateral=(i%2?1:-1)*(.022+.011*Math.sin(i*3.4));
      const size=Math.sin(phase*PI)*(.0016+(i%3)*.00042);
      tr.position.set(lateral+phase*.026*Math.cos(i*5),
        (slot===2?.04:.057)+phase*(slot===2?.046:.099),.018-length*((i*.382)%1)-phase*.035);
      tr.rotation.set(-.27,0,Math.cos(i*5)*.37);
      tr.scale.set(size,size*(1+phase*2.1),size);
      tr.updateMatrix();
      embers.setMatrixAt(i,tr.matrix);
    }
    embers.instanceMatrix.needsUpdate=true;
  }
  return {clear,update,patch:cloned.get(PATCH)};
}

export function createGear(renderer) {
  const vmScene=new THREE.Scene();
  const vmCamera=new THREE.PerspectiveCamera(41,1,.008,6);
  const audio=createSound();
  const key=new THREE.DirectionalLight(0xfff7e6,2.52);
  key.position.set(-1,1.25,.44);
  const rim=new THREE.DirectionalLight(0xcbe4ff,2.16);
  const normalRim=rim.color.clone(),quantizedRim=new THREE.Color(0xff4ca9);
  rim.position.set(.26,.77,-1.0);
  const light=new THREE.PointLight(0xffac44,0,1.45,1.4);
  vmScene.add(key,rim,light,new THREE.HemisphereLight(0xf2f7ff,0xabafc8,1.48));
  const weapons=[buildRifle(),buildShotgun(),buildPistol()];
  weapons.forEach((vm,i)=>{
    vm.handPos=vm.lh.position.clone();
    vm.handPitch=vm.lh.rotation.x;
    texelize(vm.group,GUN_PER_M);
    trim(vm,i);
    batch(vm);
    vm.group.visible=false;
    vmScene.add(vm.group);
  });
  const finish=weaponFinish(weapons,renderer);
  const flash=new THREE.Sprite(new THREE.SpriteMaterial({
    map:glow(true), transparent:true,depthWrite:false, blending:THREE.AdditiveBlending
  }));
  const flare=new THREE.Sprite(new THREE.SpriteMaterial({
    map:TEX.glow,color:0xffb43b,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending
  }));
  vmScene.add(flash,flare);
  let current=-1,age=1,kick=0,roll=0,draw=0,phase=0,lastTint;
  // Yaw/pitch deltas are in radians, independent of mouse reporting rate.
  // This affects only the hand rig. Camera orientation drives the actual ray.
  let impulseX=0,impulseY=0,leanX=0,leanY=0;
  function sway(right,down){
    impulseX=clamp(impulseX+right*9,-1.65,1.65);
    impulseY=clamp(impulseY+down*9,-1.4,1.4);
  }
  function reset(){
    finish.clear();
    current=-1;
    kick=roll=draw=phase=0;
    impulseX=impulseY=leanX=leanY=0;
    age=1;
  }
  function equip(slot){
    current=slot;
    age=1;
    draw=.235;
    kick=roll=0;
    weapons.forEach((w,i)=>w.group.visible=i===slot);
  }
  function fire(slot,stable=false){
    if(slot!==current)equip(slot);
    age=0;
    draw=0;
    kick=stable?0:Math.min(1.7,kick+[.87,1.54,1.13][slot]);
    roll=rand(-.027,.027);
    flash.material.rotation=rand(0,PI);
    audio.shoot(slot);
  }
  const pose=new THREE.Vector3(), rotation=new THREE.Vector3();
  function render({dt,t,aspect,slot,ads=0,walk=0,sprint=0,reload=0,lower=0,tint='#56baff',skill=-1,remaining=0,elapsed=0,scale=1}){
    if(slot!==current)equip(slot);
    if(tint!==lastTint){
      finish.patch.color.set(tint);
      finish.patch.emissive.copy(finish.patch.color);
      lastTint=tint;
    }
    const vm=weapons[slot],g=vm.group;
    const delta=clamp(dt,0,.09);
    draw=Math.max(0,draw-delta);
    phase+=delta*(8.7+4.3*sprint);
    const swap=(draw/.235)**2;
    const dip=Math.sin(PI*reload);
    const pull=Math.sin(PI*clamp((reload-.16)/.56));
    const aim=ads*(1-sprint)*(1-dip)*(1-swap);
    // Scale the entire first-person rig, including flash and gloves, around
    // the lower grip. When sighted, the pivot is exactly the firing ray.
    const quantized=clamp((1-scale)/.4);
    if(quantized>0){
      const extra=1/(1-.18*quantized)-1;
      const anchorX=.5+.28*(1-aim),anchorY=.5+.41*(1-aim);
      vmCamera.setViewOffset(aspect,1,-aspect*extra*anchorX,-extra*anchorY,aspect*(1+extra),1+extra);
      rim.color.lerpColors(normalRim,quantizedRim,quantized);
    }else if(vmCamera.view?.enabled||vmCamera.aspect!==aspect){
      vmCamera.aspect=aspect;
      vmCamera.clearViewOffset();
      rim.color.copy(normalRim);
    }
    // Once sighted, the HUD draws the optical dot on the firing ray.
    if(vm.dot)vm.dot.visible=vm.dotGlow.visible=aim<.8;
    const stride=(1-aim)*walk;
    const bob=Math.cos(2*phase)*stride;
    const strideSwing=Math.sin(phase)*stride;
    const run=sprint*(1-dip);
    const pump=slot===1?Math.sin(PI*clamp((age-.135)/.26)):0;
    const jolt=kick*(1-.68*aim);
    const width=clamp(aspect/1.25,.40,1);
    pose.copy(vm.basePos);
    pose.x*=width;
    pose.lerp(vm.adsPos,aim);
    pose.x+=(.016+.007*run)*strideSwing+.0028*Math.sin(1.79*t)*(1-aim)-.066*dip;
    pose.y+=.008*bob+.004*run*bob+.0035*Math.sin(2*t)*(1-aim)-.046*run-.36*swap-.18*lower-.036*dip+.009*jolt;
    pose.z+=.047*jolt+.028*pump+.085*swap+.032*dip;
    rotation.copy(vm.baseRot);
    rotation.y*=width;
    rotation.multiplyScalar(1-aim);
    rotation.x+=.052*jolt+.011*bob-.07*run-.24*swap-.28*lower+.23*dip-.046*pump;
    rotation.y+=.018*strideSwing+.52*run+.31*dip;
    rotation.z+=.028*strideSwing+roll*jolt-.25*run+.38*swap-.65*dip;
    // Integrate a decaying input and a faster follower exactly, including
    // long frames. The offset disappears entirely when the sight is aligned.
    const decay=Math.exp(-10*delta),follow=Math.exp(-25*delta);
    const response=(decay-follow)*25/15;
    leanX=leanX*follow+impulseX*response;
    leanY=leanY*follow+impulseY*response;
    impulseX*=decay;
    impulseY*=decay;
    const loose=(1-ads)**2*(1-.78*dip)*(1-swap);
    const lateral=leanX*loose*width,vertical=leanY*loose;
    const reach=slot===2?.61:1;
    pose.x+=.033*lateral*reach;
    pose.y-=.028*vertical*reach;
    rotation.y-=.058*lateral;
    rotation.x-=.053*vertical;
    rotation.z-=.075*lateral;
    g.position.copy(pose);
    g.rotation.set(rotation.x,rotation.y,rotation.z,'YXZ');
    finish.update(g,slot,skill,elapsed,remaining,ads,Math.max(dip,swap,lower));
    if(vm.slide)vm.slide.position.z=.041*clamp(1-age/.088);
    if(vm.forend)vm.forend.position.z=-.34+.108*pump;
    if(vm.mag)vm.mag.position.y=-.135-.227*pull;
    vm.lh.position.copy(vm.handPos);
    // Lower the pump-side elbow so the wider view never exposes a sleeve end.
    if(vm.forend)vm.lh.rotation.x=vm.handPitch+.26*quantized*aim;
    vm.lh.position.y-=.14*pull;
    vm.lh.position.x-=.045*dip;
    if(slot!==2)vm.lh.position.z+=.245*dip;
    const power=clamp(1-age/(slot===1?.084:.058));
    flash.visible=flare.visible=power>0;
    light.intensity=.88*power;
    if(power>0){
      vm.muzzle.getWorldPosition(flash.position);
      light.position.copy(flash.position);
      light.position.y+=.12;
      flare.position.copy(flash.position);
      const size=[.35,.54,.175][slot]*(.53+.47*power)*(1-.41*aim);
      flash.scale.set(size,size,1);
      flare.scale.set(size*1.68,size*1.68,1);
      flash.material.opacity=power;
      flare.material.opacity=.56*power;
    }
    kick*=Math.exp(-delta*(slot===1?10:19));
    age+=delta;
    const autoClear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      renderer.clearDepth();
      renderer.render(vmScene,vmCamera);
    } finally {renderer.autoClear=autoClear;}
  }
  return {render,fire,reset,sway,sound:audio.sound,playLine:audio.playLine,mute:audio.mute,unlock:audio.unlock,quiet:audio.quiet};
}
