// A converted guard keeps its guard rig, health and weapon. Do not change
// permanent roster membership when deciding who can target whom.
export const friendly=(g,u)=>u===g.p||!!(u.ally||u.hacked)
export const bodyScale=(g,u)=>u===g.p||u.remote?(u.scale??1)*(1-.34*(u.crouch||0)):1
