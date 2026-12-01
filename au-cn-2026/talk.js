(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const $ = (id) => document.getElementById(id);
  const preferenceKey = 'vet-history-spoken-script-settings';
  let preference = { size: 20, focus: false };
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || 'null');
    if (saved && Number.isFinite(saved.size)) preference.size = Math.max(18, Math.min(28, saved.size));
    if (saved && typeof saved.focus === 'boolean') preference.focus = saved.focus;
  } catch (_) { /* Reading works when storage is unavailable. */ }

  function savePreferences() {
    try { localStorage.setItem(preferenceKey, JSON.stringify(preference)); } catch (_) { /* Optional preference storage. */ }
  }

  function applyPreferences() {
    // rem respects the browser's default font-size setting.
    document.documentElement.style.setProperty('--spoken-size', `${preference.size / 16}rem`);
    document.body.classList.toggle('reading-focus', preference.focus);
    $('fontSize').textContent = String(preference.size);
    $('fontSmaller').disabled = preference.size <= 18;
    $('fontLarger').disabled = preference.size >= 28;
    $('focusMode').setAttribute('aria-pressed', String(preference.focus));
    $('focusMode').textContent = preference.focus ? '화면 함께 보기' : '대본만 보기';
  }

  $('fontSmaller').addEventListener('click', () => { preference.size = Math.max(18, preference.size - 2); applyPreferences(); savePreferences(); });
  $('fontLarger').addEventListener('click', () => { preference.size = Math.min(28, preference.size + 2); applyPreferences(); savePreferences(); });
  $('focusMode').addEventListener('click', () => { preference.focus = !preference.focus; applyPreferences(); savePreferences(); });
  $('printScript').addEventListener('click', () => window.print());
  applyPreferences();

  const toolbar = document.querySelector('.reading-tools');
  const measureToolbar = () => document.documentElement.style.setProperty('--tool-height', `${Math.ceil(toolbar.getBoundingClientRect().height)}px`);
  measureToolbar();
  if ('ResizeObserver' in window) new ResizeObserver(measureToolbar).observe(toolbar);
  else window.addEventListener('resize', measureToolbar, { passive: true });

  const contents = $('talkContents');
  if (window.matchMedia('(max-width: 960px)').matches) contents.open = false;
  const entries = [...document.querySelectorAll('.talk-slide')];
  const links = [...document.querySelectorAll('.contents a')];
  const linksById = new Map(links.map((link) => [link.hash.slice(1), link]));
  let activeId = '';
  function markActive(id) {
    if (activeId === id || !linksById.has(id)) return;
    if (linksById.has(activeId)) linksById.get(activeId).removeAttribute('aria-current');
    linksById.get(id).setAttribute('aria-current', 'true');
    activeId = id;
  }
  markActive(location.hash.slice(1) || entries[0]?.id);
  links.forEach((link) => link.addEventListener('click', () => {
    markActive(link.hash.slice(1));
    if (window.matchMedia('(max-width: 960px)').matches) contents.open = false;
  }));
  window.addEventListener('hashchange', () => markActive(location.hash.slice(1)));
  if ('IntersectionObserver' in window) {
    const visible = new Set();
    const observer = new IntersectionObserver((changes) => {
      changes.forEach((change) => { if (change.isIntersecting) visible.add(change.target); else visible.delete(change.target); });
      const top = toolbar.getBoundingClientRect().height + 25;
      const current = [...visible].sort((a, b) => Math.abs(a.getBoundingClientRect().top - top) - Math.abs(b.getBoundingClientRect().top - top))[0];
      if (current) markActive(current.id);
    }, { rootMargin: '-90px 0px -55% 0px', threshold: 0 });
    entries.forEach((entry) => observer.observe(entry));
  }

  const targetSeconds = Math.max(1, Number(document.body.dataset.totalSeconds) || 2400);
  let accumulated = 0;
  let startedAt = 0;
  let running = false;
  let intervalId = null;
  const elapsedMilliseconds = () => accumulated + (running ? performance.now() - startedAt : 0);
  function paintClock() {
    const seconds = Math.floor(elapsedMilliseconds() / 1000);
    $('rehearsalTime').textContent = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    $('rehearsalProgress').value = Math.min(seconds, targetSeconds);
    $('timerReset').disabled = !running && accumulated === 0;
    if (running) {
      const status = seconds >= targetSeconds ? '40분 배정을 지났습니다.' : '연습 시간을 기록하고 있습니다.';
      if ($('timerStatus').textContent !== status) $('timerStatus').textContent = status;
    }
  }
  $('timerToggle').addEventListener('click', () => {
    if (running) {
      accumulated += performance.now() - startedAt;
      running = false;
      clearInterval(intervalId);
      intervalId = null;
      $('timerToggle').textContent = '계속';
      $('timerStatus').textContent = '잠시 멈췄습니다.';
    } else {
      startedAt = performance.now();
      running = true;
      $('timerToggle').textContent = '일시정지';
      intervalId = setInterval(paintClock, 250);
    }
    paintClock();
  });
  $('timerReset').addEventListener('click', () => {
    clearInterval(intervalId);
    intervalId = null;
    accumulated = 0;
    startedAt = 0;
    running = false;
    $('timerToggle').textContent = '시작';
    $('timerStatus').textContent = '준비되면 시작하세요.';
    paintClock();
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) paintClock(); });
  paintClock();
})();
