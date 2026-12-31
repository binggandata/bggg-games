import {readFileSync, writeFileSync} from 'node:fs';
const src=name=>readFileSync(new URL('./src/'+name,import.meta.url),'utf8');
const code=['art','sprites','heroes','scenery','world','ai','matches','maps','reason','talent-art','powerups','render','audio','network','ui','menus','session','input'].map(f=>src(f+'.js')).join('\n');
new Function(code);
const avatar=readFileSync(new URL('./src/producer.jpg',import.meta.url)).toString('base64');
const html=src('layout.html')
  .replace('src="producer.jpg"','src="data:image/jpeg;base64,'+avatar+'"')
  .replace('/*STYLE*/',()=>src('style.css'))
  .replace('// SCRIPT',()=>code);
writeFileSync(new URL('index.html',import.meta.url),html);
