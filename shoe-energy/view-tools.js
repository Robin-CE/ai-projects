// Shared ranking semantics. Do not write to the source records or round raw ER/g inputs.
(() => {
 'use strict';
 const visibleER = value => Number.isFinite(value) ? Number(value.toFixed(1)) : null;
 const grades = {
   verified_specimen:'Verified specimen', review_pair:'Review pair', mirror:'Mirror',
   table_only:'Table only', conflict:'Conflict', unverified:'Unverified', no_er:'No ER'
 };
 const evidenceLabel = info => info && (grades[info.evidence_grade] || 'Unverified');
 const primary = (info, zone) => info?.verified === true &&
   Array.isArray(info.verified_zones) && info.verified_zones.includes(zone);
 function ratioDescription(info,zones=['forefoot','heel']){
   const terms={same_review:'same review',confirmed_specimen:'same specimen',unverified:'unverified',withheld:'withheld',not_available:'unavailable',mixed_sources:'mixed sources'};
   const describe=z=>terms[info.ratio_by_zone?.[z]??info.ratio_evidence]||'unverified';
   return 'ER/g pairing: '+zones.map(z=>z+' '+describe(z)).join(', ');
 }
 const $ = id => document.getElementById(id);
 let currentLink = '';
 function persist(params) {
   if (!window.location) return;
   const url = new URL(window.location.href);
   url.search = params.toString();
   if (url.href !== currentLink) {
     $('copy-feedback').textContent = '';
     $('manual-link').hidden = true;
     $('manual-link').value = '';
     currentLink = url.href;
   }
   // Clipboard still gets a correct URL if a browser throttles replaceState.
   if (url.href !== window.location.href && /^https?:$/.test(url.protocol)) {
     try {window.history.replaceState(null, '', url.href)} catch { /* restricted history */ }
   }
 }
 function bindCopy(flush) {
   $('copy-link').addEventListener('click', async () => {
     flush();
     const link = currentLink;
     if (!link) return;
     try {
       await navigator.clipboard.writeText(link);
       if (link !== currentLink) return;
       $('manual-link').hidden = true;
       $('copy-feedback').textContent = 'Link copied.';
     } catch {
       if (link !== currentLink) return;
       const input = $('manual-link');
       input.hidden = false;
       input.value = link;
       input.focus();
       input.select();
       $('copy-feedback').textContent = 'Select and copy the link below.';
     }
   });
 }
 // Source 2 is a file the visitor opens. It is kept in this browser only and never sent anywhere.
 const SOURCE2_KEY = 'shoe-lab-source-2';
 function parseSource2(text) {
   const need = (ok, message) => {if (!ok) throw new Error(message)};
   need(text.length <= 1e6, 'The file is too large.');
   let file;
   try {file = JSON.parse(text)} catch {throw new Error('This is not a Source 2 file.')}
   need(file?.format === 'shoe-lab-source-2' && file.version === 1 && file.source === 'RTINGS', 'This is not a Source 2 file.');
   need(Array.isArray(file.shoes) && file.shoes.length > 0 && file.shoes.length <= 1000, 'The file has no usable shoe list.');
   const number = (v, min, max, name) => {
     need(v == null || Number.isFinite(v) && v >= min && v <= max, name + ' has a value out of range.');
     return v ?? null;
   };
   const string = (v, name) => {
     need(v == null || typeof v === 'string' && v.length <= 400, name + ' has invalid text.');
     return v || null;
   };
   const names = new Set(), slugs = new Set();
   return file.shoes.map(x => {
     need(typeof x?.name === 'string' && x.name.trim() && x.name.length <= 100 && typeof x.brand === 'string' && x.brand.trim() && x.brand.length <= 60, 'A shoe has no name or brand.');
     const name = x.name.trim(), slug = string(x.slug, name);
     need(!names.has(name) && !(slug && slugs.has(slug)), name + ' appears twice.');
     names.add(name);
     if (slug) slugs.add(slug);
     const weight = number(x.weight, 50, 700, name), forefoot = number(x.forefoot, 0, 100, name), heel = number(x.heel, 0, 100, name);
     const ratio = er => er == null || weight == null ? null : er / weight;
     return {name, brand:x.brand.trim(), slug, weight, forefoot, heel, forefoot_ratio:ratio(forefoot), heel_ratio:ratio(heel),
       stack:{heel:number(x.heel_stack, 0, 100, name), forefoot:number(x.forefoot_stack, 0, 100, name)},
       class:['supershoe', 'supertrainer', 'eva_other_daily_trainers'].includes(x.class) ? x.class : null, plate:string(x.plate, name), foam:string(x.foam, name), test_version:string(x.test_version, name), updated:string(x.updated, name), note:string(x.note, name)};
   });
 }
 const storage = action => {try {return action(window.localStorage)} catch {return null}};
 const source2 = Object.freeze({parse:parseSource2, read:() => storage(s => s.getItem(SOURCE2_KEY)),
   save:text => storage(s => {s.setItem(SOURCE2_KEY, text);return true}) === true, clear:() => storage(s => s.removeItem(SOURCE2_KEY))});
 window.ShoeView = Object.freeze({source2, ratioDescription,visibleER, evidenceLabel, primary, persist, bindCopy});
})();
