'use strict';

/* The source image remains an ordinary link when JavaScript or dialog is unavailable. */
(() => {
  let dialog;
  let trigger;
  let image;
  let canvas;
  let zoom;
  let title;
  let meta;
  let hint;
  let original;
  let error;

  function makeElement(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function ensureDialog() {
    if (dialog) return true;
    const candidate = document.createElement('dialog');
    if (typeof candidate.showModal !== 'function') return false;
    dialog = candidate;
    dialog.className = 'inline-lightbox';
    dialog.setAttribute('aria-labelledby', 'inline-lightbox-title');
    dialog.setAttribute('aria-describedby', 'inline-lightbox-meta');

    const header = makeElement('div', 'inline-lightbox__header');
    const heading = makeElement('div', 'inline-lightbox__heading');
    title = makeElement('h2', 'inline-lightbox__title');
    title.id = 'inline-lightbox-title';
    meta = makeElement('p', 'inline-lightbox__meta');
    meta.id = 'inline-lightbox-meta';
    heading.append(title, meta);
    const close = makeElement('button', 'inline-lightbox__close', '닫기');
    close.type = 'button';
    close.setAttribute('autofocus', '');
    close.setAttribute('aria-label', '원문 이미지 확대 닫기');
    close.addEventListener('click', () => dialog.close());
    header.append(heading, close);

    canvas = makeElement('div', 'inline-lightbox__canvas');
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '확대 원문 이미지');
    image = makeElement('img', 'inline-lightbox__image');
    image.decoding = 'async';
    error = makeElement('p', 'inline-lightbox__error', '이미지를 불러오지 못했습니다. 아래의 이미지 파일 열기로 다시 확인하거나 대본의 원문 링크를 이용해 주세요.');
    error.setAttribute('role', 'status');
    error.hidden = true;
    canvas.append(image, error);
    image.addEventListener('error', () => {
      image.hidden = true;
      error.hidden = false;
      zoom.disabled = true;
    });
    image.addEventListener('load', () => {
      image.hidden = false;
      error.hidden = true;
      zoom.disabled = false;
    });

    const footer = makeElement('div', 'inline-lightbox__footer');
    zoom = makeElement('button', 'inline-lightbox__zoom', '원본 크기');
    zoom.type = 'button';
    zoom.setAttribute('aria-pressed', 'false');
    zoom.addEventListener('click', () => {
      const enlarged = dialog.classList.toggle('is-original-size');
      zoom.setAttribute('aria-pressed', String(enlarged));
      zoom.textContent = enlarged ? '화면에 맞추기' : '원본 크기';
      hint.textContent = enlarged ? '큰 이미지는 화면을 움직여 읽을 수 있습니다.' : '전체 원문 화면입니다. 작은 글자는 원본 크기로 확대해 읽으세요.';
      canvas.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    });
    original = makeElement('a', 'inline-lightbox__original', '이미지 파일 열기');
    original.target = '_blank';
    original.rel = 'noopener noreferrer';
    hint = makeElement('p', 'inline-lightbox__hint');
    hint.setAttribute('aria-live', 'polite');
    footer.append(zoom, original, hint);
    dialog.append(header, canvas, footer);
    document.body.append(dialog);

    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    dialog.addEventListener('keydown', event => {
      // Keep native scrolling inside the image; do not change the slide underneath it.
      if (event.key.startsWith('Arrow') || ['Home', 'End', 'PageUp', 'PageDown'].includes(event.key)) event.stopPropagation();
    });
    dialog.addEventListener('close', () => {
      dialog.classList.remove('is-original-size');
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      trigger = null;
    });
    return true;
  }

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest?.('a[data-inline-zoom]');
    if (!anchor || !ensureDialog()) return;
    const figure = anchor.closest('.inline-source');
    const thumbnail = anchor.querySelector('img');
    if (!thumbnail) return;
    trigger = anchor;
    title.textContent = figure?.querySelector('.inline-source-title')?.textContent || '참고문헌 원문';
    meta.textContent = figure?.querySelector('.inline-source-meta')?.textContent || '';
    image.alt = thumbnail.alt || title.textContent;
    image.hidden = false;
    error.hidden = true;
    zoom.disabled = false;
    zoom.textContent = '원본 크기';
    zoom.setAttribute('aria-pressed', 'false');
    hint.textContent = '전체 원문 화면입니다. 작은 글자는 원본 크기로 확대해 읽으세요.';
    dialog.classList.remove('is-original-size');
    original.href = anchor.href;
    image.src = anchor.href;
    try {
      dialog.showModal();
      event.preventDefault();
      canvas.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    } catch (_) {
      // Leave the anchor's ordinary navigation intact if the browser cannot show it.
      trigger = null;
    }
  });

  document.addEventListener('error', event => {
    const thumbnail = event.target;
    if (!(thumbnail instanceof HTMLImageElement)) return;
    const anchor = thumbnail.closest('a[data-inline-zoom]');
    const figure = anchor?.closest('.inline-source');
    if (!figure || figure.querySelector('.inline-source-error')) return;
    thumbnail.hidden = true;
    anchor.removeAttribute('data-inline-zoom');
    anchor.classList.add('inline-source-image--unavailable');
    anchor.append(makeElement('span', '', '이미지 파일 직접 열기'));
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    const notice = makeElement('p', 'inline-source-error', '이미지를 불러오지 못했습니다. 아래 원문 열기에서 자료를 확인할 수 있습니다.');
    notice.setAttribute('role', 'status');
    anchor.after(notice);
  }, true);
})();
