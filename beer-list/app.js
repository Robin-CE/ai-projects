const normalize=s=>s.toLowerCase().replace(/ß/g,'ss').replace(/ø/g,'o').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/(\d),(?=\d)/g,'$1.');
const searchText=r=>normalize([r.name,r.group,r.abv<=0.5?'alkoholiton alcohol free non-alcoholic':'',/gluteeniton/i.test(r.name)?'gluten free':''].join(' '));
export function selectRows(rows,{query='',style='',sort='rank'}={}){
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 const key={rank:r=>r.rank,price:r=>r.price,abv:r=>r.abv}[sort];
 return rows.filter(r=>(!style||r.group===style)&&terms.every(t=>searchText(r).includes(t))).sort((a,b)=>{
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
 const save=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));}catch{}};
 const FILTERS='beer-list-filters', fields=['search','style','sort'];
 const ready=async()=>{
  const res=await fetch('./catalogue.json');if(!res.ok)throw Error('Catalogue request failed');
  const rows=await res.json(), open=new Set();
  for(const item of [...new Set(rows.map(r=>r.group))].sort())$('style').append(option(item,item));
  const saved=load(FILTERS);
  for(const f of fields)if(typeof saved[f]==='string'&&($(f).tagName!=='SELECT'||[...$(f).options].some(o=>o.value===saved[f])))$(f).value=saved[f];
  const render=()=>{
   const v=Object.fromEntries(fields.map(f=>[f,$(f).value]));save(FILTERS,v);
   const output=selectRows(rows,{query:v.search,style:v.style,sort:v.sort});
   $('count').textContent=output.length+' of '+rows.length+' store listings';$('empty').hidden=output.length>0;$('clear').hidden=!(v.search||v.style);
   for(const d of document.querySelectorAll('#list details'))open[d.open?'add':'delete'](d.dataset.id);
   const fragment=document.createDocumentFragment();
   for(const r of output){
    const item=el('li',null,'beer'), row=el('div',null,'row'), rank=el('div',r.rank==null?'Not ranked':(r.approx?'≈ ':'')+'#'+r.rank,'rank');
    if(r.hue!=null)item.style.setProperty('--rate',`hsl(${r.hue} 75% 48%)`);
    row.append(el('h2',r.name,'name'),rank,el('div',[r.group,r.abv.toFixed(1)+'% ABV',r.price==null?null:euro.format(r.price)+(/store not shown/.test(r.priceSource)?' (store not confirmed)':'')].filter(Boolean).join(' · '),'meta'));
    const d=el('details'), s=el('summary','Details');s.setAttribute('aria-label','Details for '+r.name);d.dataset.id=r.id;d.open=open.has(r.id);
    d.append(s,el('p',r.priceSource,'source'));if(r.approx)d.append(el('p','Approximate rank: the rating is for the closest version of this beer, not this exact one.','source'));
    if(r.k){const a=el('a','K-Ruoka product page');a.href=r.k;d.append(a);}
    item.append(row,d);fragment.append(item);
   }
   $('list').replaceChildren(fragment);$('list').hidden=!output.length;
  };
  $('search').addEventListener('input',render);for(const f of ['style','sort'])$(f).addEventListener('change',render);
  $('clear').addEventListener('click',()=>{for(const f of ['search','style'])$(f).value='';render();$('search').focus();});
  render();
 };
 ready().catch(()=>$('count').textContent='The catalogue didn’t load. Refresh to try again.');
}
