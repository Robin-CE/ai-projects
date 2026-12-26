export const COLOURS=['Unranked','Favourite','Good','Okay','Weak','Avoid'];
const normalize=s=>s.toLowerCase().replace(/ß/g,'ss').replace(/ø/g,'o').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/(\d),(?=\d)/g,'$1.');
const searchText=r=>normalize([r.name,r.group,r.abv<=0.5?'alkoholiton alcohol free non-alcoholic':'',/gluteeniton/i.test(r.name)?'gluten free':''].join(' '));
// ranks maps a listing id to 1 (best) … 5; a listing without a colour is absent.
export function selectRows(rows,{query='',style='',sort='colour',colour=''}={},ranks={}){
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean), rank=r=>ranks[r.id]||0;
 const key={colour:r=>rank(r)||null,price:r=>r.price,abv:r=>r.abv}[sort];
 return rows.filter(r=>(!style||r.group===style)&&(colour===''||rank(r)===Number(colour))&&terms.every(t=>searchText(r).includes(t))).sort((a,b)=>{
   if(key){const x=key(a),y=key(b);if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;if(x!==y)return x-y;}
   return a.name.localeCompare(b.name,'fi');
 });
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 const el=(tag,txt,c)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(c)a.className=c;return a;};
 const option=(txt,value)=>{const o=el('option',txt);o.value=value;return o;};
 const euro=new Intl.NumberFormat('en-FI',{style:'currency',currency:'EUR'});
 const load=key=>{try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'?v:{};}catch{return {};}};
 const save=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}};
 const RANKS='beer-list-colours', FILTERS='beer-list-filters', fields=['search','style','sort','colour'];
 const ready=async()=>{
  const res=await fetch('./catalogue.json');if(!res.ok)throw Error('Catalogue request failed');
  const rows=await res.json(), open=new Set();
  let ranks=load(RANKS);
  for(const item of [...new Set(rows.map(r=>r.group))].sort())$('style').append(option(item,item));
  COLOURS.forEach((c,i)=>{if(i)$('colour').append(option(c,i));});$('colour').append(option(COLOURS[0],0));
  const saved=load(FILTERS);
  for(const f of fields)if(typeof saved[f]==='string'&&($(f).tagName!=='SELECT'||[...$(f).options].some(o=>o.value===saved[f])))$(f).value=saved[f];
  const render=()=>{
   const v=Object.fromEntries(fields.map(f=>[f,$(f).value]));save(FILTERS,v);
   const output=selectRows(rows,{query:v.search,style:v.style,sort:v.sort,colour:v.colour},ranks);
   $('count').textContent=output.length+' of '+rows.length+' store listings';$('empty').hidden=output.length>0;$('clear').hidden=!(v.search||v.style||v.colour);
   const fragment=document.createDocumentFragment();
   for(const r of output){
    const item=el('li'), row=el('div',null,'row'), pick=el('select',null,'pick');
    COLOURS.forEach((c,i)=>pick.append(option(c,i)));pick.setAttribute('aria-label','Colour for '+r.name);
    const paint=()=>{const n=ranks[r.id]||0;pick.value=n;item.className='beer c'+n;};paint();
    // The row stays put while you rank; the new order applies the next time the list is sorted or filtered.
    pick.addEventListener('change',()=>{const next={...load(RANKS)}, n=Number(pick.value);if(n)next[r.id]=n;else delete next[r.id];ranks=next;paint();if(!save(RANKS,next))$('hint').textContent='This browser is blocking storage, so your colours will be lost when you close the page.';});
    row.append(el('h2',r.name,'name'),pick,el('div',[r.group,r.abv.toFixed(1)+'% ABV',r.price==null?null:euro.format(r.price)].filter(Boolean).join(' · '),'meta'));
    const d=el('details'), s=el('summary','Details');s.setAttribute('aria-label','Details for '+r.name);d.open=open.has(r.id);
    d.addEventListener('toggle',()=>{if(d.isConnected)open[d.open?'add':'delete'](r.id);});
    d.append(s,el('p',r.priceSource,'source'));
    if(r.k){const a=el('a','K-Ruoka product page');a.href=r.k;d.append(a);}
    item.append(row,d);fragment.append(item);
   }
   $('list').replaceChildren(fragment);$('list').hidden=!output.length;
  };
  $('search').addEventListener('input',render);for(const f of ['style','sort','colour'])$(f).addEventListener('change',render);
  $('clear').addEventListener('click',()=>{for(const f of ['search','style','colour'])$(f).value='';render();$('search').focus();});
  render();
 };
 ready().catch(()=>$('count').textContent='The catalogue didn’t load. Refresh to try again.');
}
