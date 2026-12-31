const symbols={
 flag:'<path d="M4 22V3c6-4 11 4 17 0v12c-6 4-11-4-17 0" /><path fill="currentColor" stroke="none" d="M4 3q2-2 5.6-.6v4Q6 5 4 7zm5.6 3.4 5.7 2v4l-5.7-2zm5.7-2Q19 5 21 3v4q-2 2-5.7 1.4zM4 11q2-2 5.6-.6v4Q6 13 4 15zm11.3 1.4Q19 13 21 11v4q-2 2-5.7 1.4z"/>',
 swords:'<path d="m2 2 5 1 13 13-4 4L3 7zm12 18 6-6m-2 4 4 4M14.5 6.5 18 3l4-1-1 5-3.5 3.5M10 16l-4 4-2-2 4-4m-5 0 7 7m-5-2-3 3"/>',
 bike:'<circle cx="5" cy="16" r="4"/><circle cx="19" cy="16" r="4"/><path d="M19 16 15 5h-3m3 4h-4L5 16h7l4-6M3 8h4l5 8"/>',
 gamepad:'<path d="M8 5H6c-3 0-4 5-5 11q0 7 6 1l1-1h8l1 1q6 6 6-1c-1-6-2-11-5-11h-2Q12 7 8 5Z"/><path d="M5 11h5m-2.5-2.5v5m8-1.5h.1m2.4-2.5h.1"/>',
 trophy:'<path d="M6 3h12v5a6 6 0 0 1-12 0ZM6 5H2q0 6 6 6m10-6h4q0 6-6 6m-4 3v5m-5 2h10m-8 0 3-3 3 3"/>',
 sound:'<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3z"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
 muted:'<path fill="currentColor" d="M3 9h4l5-5v16l-5-5H3z"/><path d="m16 9 6 6m0-6-6 6"/>',
 expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 shrink:'<path d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 pause:'<path stroke-width="5" stroke-linecap="butt" d="M7.6 4v16m8.8-16v16"/>',
 arrow:'<path d="m9 5 7 7-7 7" stroke-width="3"/>',
 chevrons:'<path fill="currentColor" stroke="none" d="M1 4h5l6 8-6 8H1l6-8zm9 0h5l6 8-6 8h-5l6-8z"/>',
 check:'<path d="m4 12 5 5L20 6" stroke-width="3.5"/>',
 bolt:'<path d="M14 2 4 14h7l-1 8 10-12h-7z" fill="currentColor"/>',
 shield:'<path d="M12 2 3 5v6q.5 7 9 11 8.5-4 9-11V5z"/><path d="M12 8v7m-3.5-3.5h7"/>',
 time:'<circle cx="12" cy="13" r="8"/><path d="M10 2h4m-2 3v8l4 2M18 7l2-2"/>',
 left:'<path d="M21 12H3m8 8-8-8 8-8"/>',
 spin:'<path d="M3 12a9 9 0 1 1 3 6.7M3 6v6h6"/>',
 medal:'<path d="m4 2 3 9m13-9-4 9M9 2l3 7 3-7"/><circle cx="12" cy="15" r="6"/>'
}
export function icon(id){return '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+symbols[id]+'</svg>'}
const ink='#0a1020',chrome='#c9d9ef'
const link=(x,y,r)=>'<g transform="translate('+x+' '+y+') rotate('+r+')"><rect x="-7" y="-12" width="14" height="24" rx="7" fill="none" stroke="'+ink+'" stroke-width="9"/><rect x="-7" y="-12" width="14" height="24" rx="7" fill="none" stroke="'+chrome+'" stroke-width="4"/></g>'
const grip='<path d="M43 43h14v48l-7 3-7-3Z" fill="#293247"/><path stroke="#78849a" d="m45 68 10-4m-10 11 10-4m-10 11 10-4"/><rect x="40" y="86" width="20" height="6" fill="#f4442e"/>'
const arts=[
  link(28,73,44)+link(44,59,53)+link(62,46,39)+link(70,28,8)+link(59,17,-64)+'<path fill="#f5532b" d="m34 12 6 9 12-1-4 12 6 8-11 3-5 11-8-8-13 3 2-12-8-9 12-4 2-11 7 5Z"/><circle cx="33" cy="32" r="10" fill="#ffb636"/><path d="M31 28h5" stroke="white"/>',
  '<g transform="rotate(44 50 50)">'+grip+'<path fill="#ffbf13" d="M42 8q8-5 16 0l2 6-5 51H45l-5-51Z"/><path d="m42 23 16-5m-16 11 16-5" stroke-width="4"/><path stroke="white" d="m45 12 3 39"/></g>',
  '<g transform="rotate(40 50 50)">'+grip+'<rect x="39" y="37" width="22" height="27" fill="#637ea8"/><rect x="40" y="9" width="20" height="36" rx="3" fill="#32c7fa"/><path stroke="white" d="M45 13v24m10-24v24"/><path fill="#061422" d="M35 43h30v7H35z"/></g><path d="m25 45 10-24 4 9 12-20m6 63 13-16 6 6 15-22" stroke="#62f9ff"/>',
  '<g transform="rotate(41 50 50)">'+grip+'<path fill="#99aaca" d="M44 58V30h12v28z"/><rect x="16" y="11" width="68" height="33" rx="6" fill="#f5771b"/><path fill="#434b67" d="M12 9h13v38H12zm63 0h13v38H75z"/><path stroke-width="6" d="m36 38 7-20m4 20 7-20m4 20 7-20"/><path stroke="white" d="M30 15h40"/></g>',
  [0,120,240].map(r=>'<g transform="rotate('+r+' 50 50)"><path fill="#ba6cff" d="M41 62Q20 39 60 5q-7 18 4 37L54 58Z"/><path fill="#e9eeff" d="M38 40q2-18 22-35-9 16-10 29Z"/></g>').join('')+'<circle cx="50" cy="50" r="15" fill="#7061a0"/><circle cx="50" cy="50" r="8" fill="#141730"/>',
  '<g transform="rotate(-26 50 50)"><path d="M31 45h24v25H31L19 87H5l13-42z" fill="#243352"/><path d="M15 25h59v32H15z" fill="#e2ebff"/><path d="M25 32h54v19H25z" fill="#04c2fa"/><path d="m31 46 4-10m5 10 4-10m5 10 4-10"/><path d="M61 21h17v39H61z" fill="#556483"/><path d="M78 27h14v26H78z" fill="#47ecfc"/><path stroke="white" d="M85 31v17"/></g>',
  '<ellipse cx="50" cy="65" rx="43" ry="20" fill="#262c43"/><path fill="#f94b38" d="M8 62 21 38h58l13 24Q53 88 8 62Z"/><ellipse cx="50" cy="41" rx="31" ry="17" fill="#65718c"/><path d="M31 41q1-35 19-31 19-2 19 31-18 12-38 0Z" fill="#ff303a"/><path stroke="#fff" d="M38 31q3-11 9-12"/><path stroke-width="6" d="m26 59 3 8m13-5 2 9m13-9 2 8m12-13 5 8"/>',
  '<g transform="rotate(-25 50 50)"><path fill="#4a5871" d="M16 47h36v13H41L29 83H12l9-23Z"/><rect x="9" y="30" width="45" height="32" rx="5" fill="#a2ff31"/><path fill="#9fafc1" d="M36 30 75 11v69L36 62z"/><ellipse cx="74" cy="45" rx="20" ry="35" fill="#293349"/><ellipse cx="75" cy="45" rx="11" ry="24" fill="#a1ff1c"/><path stroke="white" d="M75 31v25"/></g>'
]
export const weaponArt=i=>'<svg class="art" viewBox="0 0 100 100" stroke="'+ink+'" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">'+arts[i]+'</svg>'
