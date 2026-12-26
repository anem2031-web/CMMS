// Static print-only HTML. Never interpolate records into the layout script.
export const style = `
@page { size:A4 portrait; margin:0 }
* { box-sizing:border-box }
body { margin:0; color:#172b50; font:11px/1.45 Arial,"Noto Sans Arabic",sans-serif; print-color-adjust:exact; -webkit-print-color-adjust:exact }
.paper { width:209.5mm; height:296mm; padding:7mm 7mm 0; position:relative; break-after:page; break-inside:avoid }
.paper:last-child { break-after:auto }
.area { height:276mm; overflow:clip }
footer { position:absolute; bottom:5mm; right:7mm; left:7mm; padding-top:1.4mm; border-top:1px solid #a6c7d0; color:#39536a; font-size:9.5px; display:flex; justify-content:space-between }
footer strong { letter-spacing:1px; color:#182c52 }
bdi { direction:ltr; font-variant-numeric:tabular-nums }
header { border-top:4px solid #182c52; display:grid; grid-template-columns:26% 48% 26%; align-items:center; min-height:22mm; padding:2mm 0; color:black; overflow-wrap:anywhere }
header img { width:34mm; height:auto; justify-self:end }
h1 { font-size:18px; margin:0; text-align:center; line-height:1.35 }
h1 small { display:block; font-size:14px; margin-top:3px }
table { border-collapse:collapse; width:100%; table-layout:fixed; text-align:center }
th,td { border:1px solid #c2d6de; padding:3px; overflow-wrap:anywhere }
th { background:#165d6c; color:white; border-color:#47818c; font-weight:bold; padding:6px 1px }
tbody tr:nth-child(even) { background:#f3f7f9 }
td.name, .right { text-align:right }
td.name { font-weight:bold; padding-inline:6px }
.summary td { height:9.2mm }
.summary .split { display:flex; justify-content:space-between; align-items:center; gap:2px; font-size:10px; line-height:1.32 }
.split+.split { border-top:1px dotted #94b8c1 }
.summary .negative td { height:auto; color:#933d30; background:#fff6ef }
tfoot { background:#e3f0f2; font-weight:bold }
.summary tfoot td { height:7mm }
.words,.bill-title { display:flex; align-items:center; gap:10px; padding:6px 9px; background:#192b50; color:white }
.words { margin:7px 0; font-size:12px }
.words b { white-space:nowrap }
.words span { border-right:1px solid #8498b5; padding-right:10px }
.notes { display:flex; gap:6px; align-items:flex-end; overflow-wrap:anywhere }
.notes i,.executive i { border-bottom:1.5px dotted #56778e; flex:1; margin-bottom:4px }
.signatures { margin:4mm 0 0; display:grid; grid-template-columns:repeat(4,1fr); text-align:center; min-height:18mm; font-size:12px; overflow-wrap:anywhere }
.executive { width:80%; margin:auto; display:flex; align-items:center; justify-content:center; gap:10px; padding-bottom:5px; border-bottom:2px solid #172b50; font-size:14px; font-weight:bold }
.executive i { flex:0 1 46mm; border-width:2px }
.warning { margin:5px 0; font-size:10px; text-align:center }
.stats { display:flex; justify-content:space-between; background:#e6f3f4; padding:6px 8px; color:#164956; margin-bottom:3mm }
.bill { margin-bottom:3mm; font-size:10px; }
.bill-title { font-size:12px; overflow-wrap:anywhere }
.bill-title .seq { padding:0 5px; background:#e0f2f1; color:#16515b; border-radius:4px }
.end { margin-inline-start:auto }
.meta { border:1px solid #c2d6de; border-bottom:0; display:flex; gap:7px; padding:5px; font-size:10px; align-items:center }
.meta span { overflow-wrap:anywhere }
.meta .supplier { flex:1 }
.bill th { color:#124b5c; background:#e5f2f4; border-color:#c5dae1; padding:4px 1px }
.bill td { padding:4px 2px }
.bill td:nth-child(2) { text-align:right; padding-inline:5px }
.refund { color:#903c35; background:#fff5ec; border:1px solid #edd5c6; padding:5px; margin:0 0 2mm; display:flex; gap:8px; overflow-wrap:anywhere }
.refund strong { margin-inline-start:auto; white-space:nowrap }
.total { font-weight:bold; border-top:2px solid #156575 }
.dense td { height:auto; padding:2px }
.dense .split { line-height:1.18 }
.dense .signatures { min-height:15mm }
`;

// Measure in print media. Reserve a fixed footer band on every physical page.
// Only split an invoice when it cannot fit on an empty continuation sheet.
export const paginate = `
const footer=document.querySelector('template#foot');
function sheet(kind){
 const paper=document.createElement('section');
 paper.className='paper '+kind;
 const area=document.createElement('div');
 area.className='area';
 paper.append(area,footer.content.cloneNode(true));
 document.body.append(paper);
 return area;
}
function fits(area){return area.scrollHeight<=area.clientHeight+1}
const summary=document.getElementById('summary');
if(summary){
 const area=sheet('summary');
 area.append(summary);
 if(!fits(area))area.classList.add('dense');
 if(!fits(area)){
   for(const n of summary.querySelectorAll('[data-brief]'))n.textContent=n.dataset.brief;
 }
 // Scale vertically only if an unusually long set of notes, centres or notices requires it.
 const ratio=Math.min(1,(area.clientHeight-2)/summary.offsetHeight);
 if(ratio<1)summary.style.transform='scaleY('+ratio+')';
 summary.style.transformOrigin='top';
}
const detail=document.getElementById('detail');
if(detail){
 let area=sheet('annex');
 const blocks=Array.from(detail.children);
 for(const block of blocks){
   area.append(block);
   if(fits(area))continue;
   block.remove();
   // Never leave the first appendix page with just the title and statistics.
   if(area.childElementCount && !(area.childElementCount===1 && area.querySelector("header"))){
     const previous=area.lastElementChild;
     const carry=!block.classList.contains("bill") && area.childElementCount>1 &&
       previous.offsetHeight+block.offsetHeight+32<area.clientHeight;
     area=sheet('annex');
     if(carry)area.append(previous);
   }
   area.append(block);
   if(fits(area))continue;
   if(!block.classList.contains('bill'))continue;
   const rows=Array.from(block.querySelectorAll('tbody tr'));
   const tbody=block.querySelector('tbody');
   tbody.replaceChildren();
   const empty=block.cloneNode(true);
   empty.querySelector('.seq').append(' · تابع');
   let body=tbody;
   for(const row of rows){
     body.append(row);
     if(fits(area))continue;
     row.remove();
     if(body.childElementCount){
       area=sheet('annex');
       const next=empty.cloneNode(true);
       area.append(next);
       body=next.querySelector('tbody');
     }
     body.append(row);
     if(!fits(area)){
       const part=body.closest('.bill');
       part.style.transformOrigin='top';
       part.style.transform='scaleY('+((area.clientHeight-part.offsetTop+area.offsetTop-4)/part.offsetHeight)+')';
     }
   }
 }
 detail.remove();
}
footer.remove();
const sheets=document.querySelectorAll('.paper');
sheets.forEach((paper,i)=>{
 paper.querySelector('.pages').textContent='صفحة '+(i+1)+' من '+sheets.length;
 if(paper.classList.contains('annex'))paper.querySelector('.code').prepend('ملحق ');
});
`;
