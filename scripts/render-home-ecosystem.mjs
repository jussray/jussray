// Generate the homepage's no-JavaScript ecosystem fallback from approved catalogs.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { ecosystemEntries, ecosystemDestination } from '../site/assets/home-ecosystem.mjs';
const root=join(dirname(fileURLToPath(import.meta.url)),'..');
const path=join(root,'site/index.html');
const html=await readFile(path,'utf8');
const start='<ul class="eco-track" id="ecoTrack" tabindex="0" aria-label="Projects carousel">',end='</ul>';
const open=html.indexOf(start),close=open<0?-1:html.indexOf(end,open);
if(open<0||close<0)throw new Error('Homepage ecosystem track not found.');
const worlds=JSON.parse(await readFile(join(root,'site/data/worlds.json'),'utf8'));
const portfolio=JSON.parse(await readFile(join(root,'site/data/portfolio.json'),'utf8'));
const entries=ecosystemEntries(worlds.worlds,portfolio.projects,true,true);
if(!entries.length)throw new Error('Refusing to generate an empty ecosystem fallback.');
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const badges={'Mood Board':'MB','Visual Makeover':'VM',"Se'kret Bip":'SK',SolContinuity:'SOL','Juss Beautiful Hair':'JBH'};
const labels={'Sync Party':'SYNC',SolContinuity:'SOL','Truth Weaver Counsel':'Truth Weaver','SleepWealth Agent':'SleepWealth','Juss Beautiful Hair':'JBH'};
const tiles=entries.map(world=>{const destination=ecosystemDestination(world),label=labels[world.name]||world.name;
 const initials=badges[world.name]||world.name.replace(/[’']/g,'').split(/\\s+/).filter(Boolean).slice(0,2).map(word=>word[0]).join('').toUpperCase();
 const name=world.name==='Founder Control Room'?'<strong class="eco-compact-label" data-compact="FCR"><span class="eco-full-label">Founder Control Room</span></strong>':'<strong>'+esc(label)+'</strong>';
 const rel=destination.url.startsWith('https:')?' rel="noopener noreferrer"':'';
 return '<li class="eco-tile" data-st="'+esc(world.st||'')+'" data-name="'+esc(world.name)+'"><a href="'+esc(destination.url)+'"'+rel+' aria-label="'+esc(world.name+': '+(world.label||'Status pending')+'. '+destination.text)+'"><span class="eco-badge" aria-hidden="true">'+esc(initials)+'</span>'+name+'<small>'+esc(world.label||'Status pending')+'</small></a></li>';}).join('\\n');
const generated=html.slice(0,open+start.length)+tiles+html.slice(close);
if(process.argv.includes('--check')){if(generated!==html){console.error('Static ecosystem fallback is stale. Run node scripts/render-home-ecosystem.mjs --write');process.exit(1);}console.log('Static ecosystem fallback matches approved catalogs.');}
else if(process.argv.includes('--write')){await writeFile(path,generated);console.log('Generated '+entries.length+' static ecosystem tiles.');}
else{console.log('Use --check or --write.');process.exit(2);}
