// Fixed slot order, even when an earlier slot is empty. The rack supplies
// both the tint and the size. Keep the fine details open at 12 px.
const outline = body => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`

export const slotIcons = [
 // 算力 · 芯片
 outline('<path d="M7 5h10l2 2v10l-2 2H7l-2-2V7zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3"/>'),
 // 存储 · 叠片
 outline('<path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5"/>'),
 // 互联 · 三个相连的节点
 outline('<path d="m7.7 10.5 7.6-4m-7.6 7 7.6 4M18 8v8"/><circle cx="5" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/>'),
 // 武器 · 直刃长剑与上翘的剑格
 outline('<path d="M9 15V6l3-4.5L15 6v9M5 13l2.5 2h9l2.5-2M12 15v6M9.5 21.5h5"/>'),
 // 防具 · 菱纹护盾
 outline('<path d="M12 2Q8 5 3.5 5.5L4 12q.6 6.1 8 10 7.4-3.9 8-10l.5-6.5Q16 5 12 2ZM12 7.5 15 11l-3 4.5L9 11z"/>'),
 // 宝物 · 切面宝石
 outline('<path d="M6.5 4h11L22 10 12 21 2 10zM2 10h20M10 4l-2 6 4 11 4-11-2-6"/>')
]
