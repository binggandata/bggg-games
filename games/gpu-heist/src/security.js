// Four shared uniforms, each with an individual two-digit ID patch.
const looks=[
  ['#303b48','#ffb024','#392931','#ffdbb5','#84431e'],
  ['#45494c','#ffca55','#201a26','#c17f59','#238a8e'],
  ['#222e3e','#ff9622','#87452a','#eda273','#426a9c'],
  ['#3a4355','#ffb82e','#d8d9d7','#ffd0ad','#688448']
]
export const security=Object.fromEntries(Array.from({length:16},(_,i)=>{
  const id=String(i+1).padStart(2,'0'),variant=i%4
  const [suit,trim,hair,skin,iris]=looks[variant]
  return ['安保'+id,{id,variant,suit,trim,hair,skin,iris}]
}))
