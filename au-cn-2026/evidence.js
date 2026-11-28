'use strict';
(()=>{const all=()=>[...document.querySelectorAll('details.evidence-panel')];
const global=document.getElementById('toggleEvidence');
function loadCard(c){if(c.open)c.querySelectorAll('img[loading=lazy]').forEach(img=>img.loading='eager')}
document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reference-card'))loadCard(e.target)},true);
if(global)global.addEventListener('click',()=>{const open=global.getAttribute('aria-pressed')!=='true';all().forEach(p=>{p.open=open;if(!open)p.querySelectorAll('details.reference-card').forEach(c=>c.open=false)});global.setAttribute('aria-pressed',String(open));global.textContent=open?'원문 자료 접기':'원문 자료 펼치기';});
document.addEventListener('click',e=>{const b=e.target.closest('.toggle-cards');if(b){const p=b.closest('.evidence-panel'),open=b.getAttribute('aria-pressed')!=='true';p.querySelectorAll('details.reference-card').forEach(c=>{c.open=open;if(open)loadCard(c)});b.setAttribute('aria-pressed',String(open));b.textContent=open?'이 장표 자료 모두 접기':'이 장표 자료 모두 펼치기';return}
const x=e.target.closest('button.inline-preview');if(x){const p=x.nextElementSibling;if(!p)return;if(p.hidden){let frame=p.querySelector('iframe');if(!frame){frame=document.createElement('iframe');frame.title='발행기관 공식 PDF 해당 쪽';frame.src=x.dataset.pdf;frame.referrerPolicy='no-referrer';p.append(frame)}p.hidden=false;x.textContent='PDF 미리보기 접기'}else{p.hidden=true;x.textContent='공식 PDF 해당 쪽 미리보기'}}});
})();