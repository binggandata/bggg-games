const paths={
 score:'<path d="M9 17V6l12-3v11M9 10l12-3"/><ellipse cx="5.8" cy="18" rx="3.2" ry="2.5"/><ellipse cx="17.8" cy="15" rx="3.2" ry="2.5"/>',
 voice:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1M12 18v4M8 22h8"/>',
 grid:'<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
 dice:'<path d="M3 7 12 2l9 5v10l-9 5-9-5zM3 7l9 5v10M12 12l9-5M12 7h.1M7 12h.1M9 16h.1M16 15h.1M18 12h.1" stroke-width="2"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M5 9q2-1 4 0m-4 4q2-1 4 0m6-4q2-1 4 0m-4 4q2-1 4 0"/>',
 deck:'<path d="m6 5 4-3 11 4-5 15-4-1M3 7h11v14H3zM8.5 10.5 11 14l-2.5 3.5L6 14z"/>',
 help:'<circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 5 2.3c-1.4 1-2 1-2 2.7m0 3h.01"/>',
 music:'<path d="M3 10h4l5-5v14l-5-5H3zM16 8q4 4 0 8m3-11q7 7 0 14"/>',
 muted:'<path d="M3 10h4l5-5v14l-5-5H3zM16 9l6 6m0-6-6 6"/>',
 switch:'<path d="M3 8h17l-4-4m5 12H4l4 4"/>',
 prev:'<path d="M15.5 4 7 12l8.5 8"/>', next:'<path d="M8.5 4 17 12l-8.5 8"/>',
 back:'<path d="M10 4 2 12l8 8m-8-8h20"/>',
 close:'<path d="m5 5 14 14M19 5 5 19"/>',
 star:'<path fill="currentColor" stroke="none" d="m12 0 2.4 8.6L22 12l-7.6 2.9L12 24l-2.6-9.1L2 12l7.4-3.4z"/>',
 sword:'<path d="M7 14 17 3l5-1-1 5-11 10m-5-5 7 7m-4-3-5 5m-1-1 2 2M10 14l9-9"/>',
 fight:'<path d="M10 8 6 3 2 2l1 4 5 5m2 3L21 3m-5 0 6-1-1 5L10 17l-3-3zM5 12l7 7m-4-3-5 5m-1-1 2 2m10-8 3 3m-5-1 2 2 5-6m-3 4 5 5m1-1-2 2M5 5l4 4"/>',
 guard:'<path d="M12 2 3 6l1 8q2 5 8 8 6-3 8-8l1-8zM7 8l5-2 5 2-1 6-4 4-4-4z"/>',
 gem:'<path d="M12 1 21 12 12 23 3 12zM12 5l4 7-4 7-4-7z" fill="currentColor" fill-rule="evenodd"/>',
 eye:'<path d="M1 12Q12 -2 23 12 12 26 1 12Z"/><circle cx="12" cy="12" r="4"/>',
 speed:'<path d="M3 5l9 7-9 7zm10 0 9 7-9 7z"/>',
 people:'<circle cx="12" cy="7" r="3.7"/><path d="M5.5 20v-1.6a6.5 5.6 0 0 1 13 0V20zm-3.8-2a5 4 0 0 1 4-5M4 4a3.5 3.5 0 0 0 0 6m16-6a3.5 3.5 0 0 1 0 6m2.3 8a5 4 0 0 0-4-5"/>',
 crown:'<path d="m2 7 5 4 5-8 5 8 5-4-2 10H4zM5 20h14"/>',
 bolt:'<path d="m14 1-11 13h8l-1 9L21 10h-8z" fill="currentColor"/>',
 heal:'<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
 check:'<path d="M4 12l6 6L21 6" stroke-width="2.6"/>',
 log:'<path d="M4 4h16v16H4zM8 8h8m-8 4h8m-8 4h5"/>',
 expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 shrink:'<path d="M9 3v6H3m12-6v6h6m-6 12v-6h6M3 15h6v6"/>'
}
export const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>'
const seals=[
 '<path d="M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 5 17 10v5l-5 3-5-3v-5l9-5"/>',
 Array.from({length:12},(_,i)=>'<path d="M12 2v6.5" transform="rotate('+i*30+' 12 12)" stroke-width="2.3"/>').join(''),
 '<path d="M1 11c2-3 6-4 11-1 2 1 4 1 6-1-1-3 0-4 4-5l-1 4 2 2h-4q-2 10-12 8Q4 17 2 14l5 1z" fill="currentColor" stroke="none"/><path d="m7 6-1-2m4 3 1-2"/>',
 '<path d="M10 2Q11 11 20 12 11 13 10 22 9 13 1 12 9 11 10 2ZM19 1q0 5 4 5-4 0-4 5 0-5-4-5 4 0 4-5" fill="currentColor" stroke="none"/>',
 '<path d="M17 3a10 10 0 1 0 4 13A9 9 0 0 1 17 3zM16 8l3 4m-5 0 6-4"/>',
 '<path d="m12 1 4 7h6l-4 5 3 6h-6l-3 4-3-4H3l3-6-4-5h6zM7 8l5 8 5-8z"/>',
 '<path d="M8 6a8 8 0 1 1 0 14H5l-3 1 2-5A8 8 0 0 1 8 6zM9 11v2m6-2v2m-5 3h4M7 6l-2-3m1-1H3v3"/>',
 '<path d="m2 20 9-12h4l6-5-9 12H8zM8 4a9 9 0 0 0-5 11m13 5a9 9 0 0 0 5-11"/>', 
 '<path d="M2 10v5m4-8v10m4-15v20m4-15v10m4-12v14m4-9v4"/>',
 '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9" transform="rotate(35 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="9" transform="rotate(-55 12 12)"/>',
 '<path d="M3 21q5 0 5-6l10-12 3 2-9 12q-2 5-9 4ZM9 14l4 3M4 6h6M3 10h4"/>',
 '<path d="M11 2a10 10 0 1 0 11 11A6 6 0 0 1 11 2M5 17q6 1 8-4m4-11v7m-3-4h7"/>',
 '<path d="M10 2q4 5-1 10-2 0-3-4-9 13 6 14 14-1 6-15l-1 5Q16 5 10 2ZM12 22q-6-3 0-8 5 5 0 8Z"/>',
 '<path d="M3 12h4l2-5 4 10 2-5h6M12 6C1-4-5 11 12 22 29 11 23-4 12 6Z"/>',
 '<path d="M5 2v9l2 4-2 6h12l-1-6q4-2 3-6V2l-4 5H9zM8 10h1m6 0h1m-5 3h2m-1 0v2"/>',
 '<circle cx="12" cy="12" r="9"/><path d="m6 18 4-8 8-4-4 8zM12 3v2m0 14v2M3 12h2m14 0h2"/>',
 '<path d="m12 1 2 7 6-4-4 6 7 2-7 2 4 6-6-4-2 7-2-7-6 4 4-6-7-2 7-2-4-6 6 4z"/>',
 '<path d="M13 2q-7 3-7 9t6 6c8 0 9-12 5-12-6 0-5 11-6 17"/>',
 '<path d="m4 3 16 9-16 9V3zm16 0L4 12l16 9V3zM12 1v22"/>',
 '<path d="M22 2Q18 2 9 12l3 3Q22 6 22 2ZM8 13q-4 0-4 4 0 3-2 4 9 0 9-5zm-3-10v6M2 6h6m8 12h5m-2-3v6"/>',
 '<path d="M5 5h10v14H5zM9 2h10v14M9 12h3m-1.5-2v4"/>',
 '<path d="M2 8V3h6m8 0h6v5m0 8v5h-6M8 21H2v-5M6 16Q10 5 17 8L11 15z"/>',
 '<path d="M16 3A9 9 0 1 0 21 15Q10 17 16 3zM5 4v5M2 6.5h6"/><circle cx="18" cy="9" r="2"/>',
 '<path d="m1 6 6 6-6 6m8-12 6 6-6 6m8-12 6 6-6 6"/>',
 '<path d="M2 4h20v16H2zM6 4v16M18 4v16M2 9h4m12 0h4M2 15h4m12 0h4M10 9l5 3-5 3z"/>',
 '<path d="m2 10 1 4 3-8 3 13 3-16 3 18 3-15 3 9 1-4"/>',
 '<path d="M2 10Q8 2 12 10T22 10M2 16Q8 8 12 16T22 16M12 2l3 4"/>',
 '<path d="M2 4l8 4 2 7 2-7 8-4-4 10-6 7-6-7zM2 4l10 17L22 4"/>'
]
export function seal(id){
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">'+seals[id]+'</svg>'
}
export const logo=`<svg class="mark" viewBox="0 0 56 60" fill="none" stroke="currentColor" stroke-width="1.25">
<path d="M28 5 50 30 28 55 6 30Z M10 22a20 20 0 0 1 12-11m12 0a20 20 0 0 1 12 11m0 16a20 20 0 0 1-12 11m-12 0a20 20 0 0 1-12-11"/>
<path stroke="none" fill="currentColor" fill-rule="evenodd" d="M28 0 34 23 56 30 34 36 28 60 22 36 0 30 22 23ZM28 17l-5 13 5 12 5-12Z"/>
<path d="m22 24-9-10 5 11m16-1 9-10-5 11M22 36l-9 10 5-11m16 1 9 10-5-11" fill="currentColor" stroke="none"/></svg>`
export const wing=`<svg class="wing" viewBox="0 0 144 28" fill="currentColor">
<path d="m0 14 100-1 12 1-12 1zM43 19h44l16-4 14-1-29 6zM86 8h17l12 5-13-4zM122 8l5 6-5 6-5-6z"/>
<path d="m133 1 2.5 10.5L144 14l-8.5 2.5L133 27l-2.5-10.5L125 14l5.5-2.5Z"/></svg>`
export const frame=`<svg viewBox="0 0 240 408" preserveAspectRatio="none" class="frame" stroke="currentColor" stroke-width="1.15" fill="none">
<path d="M14 1H226L239 14V394L226 407H14L1 394V14Z"/>
<path d="M19 6H221L234 19V389L221 402H19L6 389V19Z" opacity=".7" stroke-width=".7"/>
<path d="M2 48V14L14 2H54 M238 48V14L226 2H186M2 360v34l12 12h40m184-46v34l-12 12h-40" stroke-width="2.6"/>
<path fill="currentColor" stroke="none" d="M4 33 11 13 36 4 17 5 5 17ZM236 33l-7-20-25-9 19 1 12 12ZM4 375l7 20 25 9-19-1-12-12zm232 0-7 20-25 9 19-1 12-12zM1 208l5-10 4 10-4 10zm229 0 4-10 5 10-5 10z"/>
<path d="m97 402 13-3 10-6 10 6 13 3m-29 0 6-6 6 6"/>
</svg>`
