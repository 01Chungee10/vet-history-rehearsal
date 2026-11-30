'use strict';
(()=>{const all=()=>[...document.querySelectorAll('details.evidence-panel')];
const global=document.getElementById('toggleEvidence');
function loadCard(c){if(c.open)c.querySelectorAll('img[loading=lazy]').forEach(img=>img.loading='eager')}
document.addEventListener('toggle',e=>{if(e.target.matches?.('details.reference-card'))loadCard(e.target)},true);
if(global)global.addEventListener('click',()=>{const open=global.getAttribute('aria-pressed')!=='true';all().forEach(p=>{p.open=open;if(!open)p.querySelectorAll('details.reference-card').forEach(c=>c.open=false)});global.setAttribute('aria-pressed',String(open));global.textContent=open?'원문 자료 접기':'원문 자료 펼치기';});
document.addEventListener('click',e=>{const b=e.target.closest('.toggle-cards');if(b){const p=b.closest('.evidence-panel'),open=b.getAttribute('aria-pressed')!=='true';p.querySelectorAll('details.reference-card').forEach(c=>{c.open=open;if(open)loadCard(c)});b.setAttribute('aria-pressed',String(open));b.textContent=open?'이 장표 자료 모두 접기':'이 장표 자료 모두 펼치기';return}
const x=e.target.closest('button.inline-preview');if(x){const p=x.nextElementSibling;if(!p)return;if(p.hidden){let frame=p.querySelector('iframe');if(!frame){frame=document.createElement('iframe');frame.title='발행기관 공식 PDF 해당 쪽';frame.src=x.dataset.pdf;frame.referrerPolicy='no-referrer';p.append(frame)}p.hidden=false;x.textContent='PDF 미리보기 접기'}else{p.hidden=true;x.textContent='공식 PDF 해당 쪽 미리보기'}}});
})();
/* Numbered citations work in both the scrolling reader and dynamically rendered single-slide reader. */
(()=>{let highlighted=null;
document.addEventListener('click',e=>{
 const ref=e.target.closest('a.fn-ref[data-note]');
 if(ref){const card=document.getElementById(ref.dataset.note);if(!card)return;e.preventDefault();
  const panel=card.closest('details.evidence-panel');if(panel)panel.open=true;
  card.open=true;card.dataset.returnTo=ref.id;
  card.querySelectorAll('img[loading=lazy]').forEach(im=>im.loading='eager');
  if(highlighted)highlighted.classList.remove('highlight-note');
  card.classList.add('highlight-note');highlighted=card;
  requestAnimationFrame(()=>{card.scrollIntoView({block:'start',behavior:'instant'});const summary=card.querySelector('summary');if(summary)summary.focus({preventScroll:true})});
  return}
 const back=e.target.closest('button.back-to-explanation');
 if(back){const c=back.closest('details.reference-card');const el=c&&document.getElementById(c.dataset.returnTo||'');if(el){el.closest('.spoken-paragraph,.explanation')?.scrollIntoView({block:'start',behavior:'instant'});el.focus({preventScroll:true});c.classList.remove('highlight-note')}}
});
})();