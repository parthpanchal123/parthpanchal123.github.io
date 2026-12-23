(() => {
  const root = document.querySelector('.exhibit');
  const find = selector => root.querySelector(selector);
  const reel = find('.reel');
  const items = Array.from(reel.children);
  if (!items.length) return;
  const stage = find('.stage');
  const work = find('.work img');
  const dialog = find('dialog');
  const enlarged = find('dialog img');
  const page = find('.verso');
  const toggle = find('.sheet-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let sheet = false;

  function center(smooth) {
    if (sheet) return;
    const item = items[current];
    reel.scrollTo({
      left: item.offsetLeft - (reel.clientWidth - item.offsetWidth) / 2,
      behavior: smooth && !reduced.matches ? 'smooth' : 'instant'
    });
  }

  function show(index, direction = 0) {
    const next = (index + items.length) % items.length;
    if (next === current) return;
    if (current >= 0) items[current].removeAttribute('aria-current');
    current = next;
    const item = items[current];
    const source = item.dataset.source;
    item.setAttribute('aria-current', 'true');
    work.style.viewTransitionName = 'artwork-' + CSS.escape(item.dataset.id);
    work.alt = item.title;
    if (!sheet) work.src = source;
    if (dialog.open) {
      enlarged.alt = item.title;
      enlarged.src = source;
    }
    find('dialog a').href = find('.expand-work').href = item.href;
    const number = String(current + 1).padStart(2, '0');
    find('.legend span').textContent = number + ' / ' + items.length;
    find('.legend strong').textContent = item.title;
    if (page) {
      find('.verso span').textContent = 'Plate ' + number + ' / ' + items.length;
      detailOrigin(item);
      find('.verso em').textContent = item.title;
      find('.detail').style.backgroundImage = 'url("' + source + '")';
    } else {
      root.style.setProperty('--light', 'url("' + item.firstElementChild.src + '")');
    }
    center(direction !== 0);
    if (direction) history.replaceState(null, '', '#' + item.dataset.id);
    const target = dialog.open ? enlarged : work;
    if ((!sheet || dialog.open) && !reduced.matches && direction && target.animate) {
      const transform = page && !dialog.open
        ? 'perspective(950px) rotateY(' + (-direction * 38) + 'deg)'
        : 'translateX(' + (direction * 36) + 'px)';
      target.getAnimations().forEach(animation => animation.cancel());
      target.animate([{ opacity: 0.2, transform }, { opacity: 1, transform: 'none' }],
        { duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)' });
    }
  }

  function fromHash() {
    if (sheet && location.hash) setSheet(false);
    const initial = !page && matchMedia('(max-width: 740px)').matches ? 'IMG_8377' : '';
    const id = location.hash.slice(1) || initial;
    show(Math.max(0, items.findIndex(item => item.dataset.id === id)));
  }
  stage.hidden = false;
  root.classList.add('ready');
  function setSheet(enabled) {
    sheet = enabled;
    root.classList.toggle('sheet', sheet);
    toggle.querySelector('span').textContent = sheet ? 'Single view' : 'All ' + items.length + ' photos';
    toggle.querySelector('path').setAttribute('d', sheet ? 'M0 1h16v14H0zm2 2v10h12V3z' : gridIcon);
    if (sheet) {
      for (const item of items) {
        const image = item.firstElementChild;
        image.loading = 'lazy';
        image.src = image.dataset.print;
      }
    } else if (current >= 0) {
      work.src = items[current].dataset.source;
      center(false);
    }
  }
  const gridIcon = toggle?.querySelector('path').getAttribute('d');
  if (toggle) {
    toggle.hidden = false;
    try {
      if (!location.hash && localStorage.getItem('photo-view') === 'sheet') setSheet(true);
    } catch { /* Storage can be disabled in private browsing. */ }
    toggle.onclick = () => {
      setSheet(!sheet);
      history.replaceState(null, '', sheet ? location.pathname + location.search : '#' + items[current].dataset.id);
      try { localStorage.setItem('photo-view', sheet ? 'sheet' : 'single'); } catch {}
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
  }
  fromHash();
  window.addEventListener('hashchange', fromHash);
  window.addEventListener('resize', () => center(false));
  const step = delta => show(current + delta, delta);
  items.forEach((item, i) => {
    item.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      show(i, Math.sign(i - current));
      if (sheet) expand(event);
    });
  });
  root.querySelectorAll('.back,.forward').forEach(button => {
    button.onclick = () => step(button.matches('.back') ? -1 : 1);
  });
  document.addEventListener('keydown', event => {
    if (sheet && !dialog.open) return;
    if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
        event.target.closest('input,textarea,[contenteditable],ninja-keys')) return;
    if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowLeft' ? -1 : 1);
    if (reel.contains(document.activeElement)) items[current].focus({ preventScroll: true });
  });

  function detailOrigin(item) {
    // The pencil portrait sits to the left of the flowers.
    find('.detail').style.backgroundPosition = item.dataset.id === 'IMG_2078' ? '8% 43%' : '';
  }

  if (page) {
    const detail = find('.detail');
    work.addEventListener('pointermove', event => {
      if (event.pointerType !== 'mouse' || !detail.offsetWidth || !work.naturalWidth) return;
      // Account for the letterboxing around the uncropped image.
      const rect = work.getBoundingClientRect();
      const scale = Math.min(rect.width / work.naturalWidth, rect.height / work.naturalHeight);
      const x = (event.clientX - rect.left - rect.width / 2) / (work.naturalWidth * scale);
      const y = (event.clientY - rect.top - rect.height / 2) / (work.naturalHeight * scale);
      const zoom = parseFloat(getComputedStyle(detail).backgroundSize) / 100;
      const position = (offset, size) =>
        Math.max(0, Math.min(100, 50 + offset * 100 * size / (size - 1))) + '%';
      detail.style.backgroundPosition = position(x, zoom) + ' ' + position(y, zoom * work.naturalHeight / work.naturalWidth);
    });
    work.addEventListener('pointerleave', () => detailOrigin(items[current]));
  }

  function expand(event) {
    event.preventDefault();
    enlarged.src = items[current].dataset.source;
    enlarged.alt = work.alt;
    if (sheet) history.replaceState(null, '', '#' + items[current].dataset.id);
    dialog.showModal();
  }
  dialog.onclose = () => {
    if (sheet) history.replaceState(null, '', location.pathname + location.search);
  };
  find('.work').onclick = find('.expand-work').onclick = expand;
  find('.dismiss').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); };

  for (const surface of [stage, dialog]) {
    let start;
    surface.addEventListener('touchstart', event => {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    surface.addEventListener('touchend', event => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.clientX;
      const dy = event.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) < Math.max(40, Math.abs(dy) * 1.5)) return;
      event.preventDefault();
      step(dx < 0 ? 1 : -1);
    }, { passive: false });
  }
})();
