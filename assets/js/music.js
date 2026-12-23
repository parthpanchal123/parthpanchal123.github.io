(() => {
  const room = document.querySelector('.room');
  const find = selector => room.querySelector(selector);
  const tracks = Array.from(room.querySelectorAll('.track'));
  if (!tracks.length) return;

  const heading = find('.now-playing small').textContent;
  const audio = find('audio');
  const seek = find('.transport input');
  const play = find('.listen');
  const status = find('.play-error');
  const reel = find('.reel-link');
  const reader = find('.reader');
  const frame = find('iframe');
  const canvas = find('canvas');
  const pen = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let context, analyser, spectrum, animation;

  function draw() {
    cancelAnimationFrame(animation);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.fillStyle = '#f7dbb0';
    const live = analyser && !audio.paused && !reader.open && !reduced.matches;
    if (live) analyser.getByteFrequencyData(spectrum);
    for (let i = 0; i < 84; i++) {
      const height = live ? 4 + 94 * spectrum[i + 1] / 255 : 4;
      pen.fillRect(i * 10, (100 - height) / 2, 6, height);
    }
    if (live) animation = requestAnimationFrame(draw);
  }

  function start() {
    if (!context && window.AudioContext && !reduced.matches) {
      context = new AudioContext();
      analyser = context.createAnalyser();
      analyser.fftSize = 512;
      spectrum = new Uint8Array(analyser.frequencyBinCount);
      context.createMediaElementSource(audio).connect(analyser).connect(context.destination);
    }
    if (context?.state === 'suspended') context.resume();
    status.textContent = '';
    audio.play().catch(error => {
      if (error.name !== 'AbortError') status.textContent = 'Playback failed. Try another track or audio format.';
    });
  }
  function toggle() {
    if (audio.paused) start();
    else audio.pause();
  }
  function sync() {
    const playing = !audio.paused && !audio.ended;
    room.classList.toggle('playing', playing);
    const label = playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', label);
    find('.mini-toggle').textContent = label;
    find('.listen path').setAttribute('d', playing ? 'M5 4h5v16H5zm9 0h5v16h-5z' : 'M6 3l15 9-15 9z');
    tracks[current].querySelector('i').textContent = playing ? 'Ⅱ' : '▶';
    draw();
  }
  function clock(t) {
    return Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  }
  function time() {
    const ready = Number.isFinite(audio.duration) && audio.duration > 0;
    seek.disabled = !ready;
    seek.max = ready ? audio.duration : 1;
    seek.value = audio.currentTime;
    seek.setAttribute('aria-valuetext', clock(audio.currentTime));
    find('.timing span').textContent = clock(audio.currentTime);
    find('.timing span:last-child').textContent = ready ? clock(audio.duration) : '–:––';
  }
  function select(index, autoplay = true) {
    if (current >= 0) {
      tracks[current].removeAttribute('aria-current');
      tracks[current].querySelector('i').textContent = '▶';
    }
    current = (index + tracks.length) % tracks.length;
    const track = tracks[current];
    track.setAttribute('aria-current', 'true');
    find('.now-playing small').textContent = track.href.startsWith('blob:') ? 'Local preview' : heading;
    const title = track.querySelector('strong').textContent;
    find('.now-playing h2').textContent = find('.mini strong').textContent = title;
    find('.track-info').textContent = track.querySelector('small').textContent;
    const art = track.querySelector('img').src;
    find('.vinyl img').src = art;
    room.style.setProperty('--sleeve', 'url("' + art + '")');
    reel.hidden = !/^https:\/\/(www\.)?instagram\.com\//i.test(track.dataset.reel);
    if (!reel.hidden) reel.href = track.dataset.reel;
    status.textContent = '';
    audio.src = track.href;
    time();
    sync();
    if (autoplay) start();
  }
  function bind(track, i) {
    track.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (i === current) toggle();
      else select(i);
    };
  }
  tracks.forEach(bind);
  play.onclick = find('.mini-toggle').onclick = toggle;
  room.querySelectorAll('[data-step]').forEach(button => {
    button.onclick = () => select(current + Number(button.dataset.step));
  });
  seek.oninput = () => { audio.currentTime = Number(seek.value); };
  audio.ontimeupdate = audio.ondurationchange = time;
  audio.onplaying = audio.onpause = sync;
  audio.onended = () => {
    if (current + 1 < tracks.length) select(current + 1);
    else sync();
  };
  audio.onerror = () => {
    status.textContent = 'Couldn’t load this recording. Try another track or audio format.';
    sync();
  };
  reduced.addEventListener('change', draw);
  find('.transport').hidden = false;
  select(0, false);

  const picker = find('.pick-files');
  if (picker) {
    const files = find('input[type=file]');
    picker.hidden = false;
    picker.onclick = () => files.click();
    files.onchange = () => {
      const first = tracks.length;
      for (const file of files.files) {
        const track = tracks[0].cloneNode(true);
        track.removeAttribute('aria-current');
        track.href = URL.createObjectURL(file);
        track.dataset.reel = '';
        track.querySelector('strong').textContent = file.name.replace(/\.[^.]+$/, '');
        track.querySelector('small').textContent = 'Local recording';
        track.querySelector('i').textContent = '▶';
        bind(track, tracks.length);
        tracks.push(track);
        find('.track-list').append(track);
      }
      files.value = '';
      if (tracks.length > first) select(first, false);
    };
  }

  // Keep the audio element mounted as the reader navigates between articles.
  const read = find('.read-along');
  if (window === window.top) read.hidden = false;
  read.onclick = () => {
    if (!frame.hasAttribute('src')) frame.src = frame.dataset.blog;
    reader.showModal();
    draw();
  };
  find('.leave-reader').onclick = () => reader.close();
  reader.onclose = draw;
  frame.onload = () => {
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !doc.querySelector('dialog[open]')) reader.close();
    });
    doc.addEventListener('click', event => {
      const link = event.target.closest('a');
      if (link?.pathname === '/music/' && link.origin === location.origin) {
        event.preventDefault();
        reader.close();
      }
    });
  };
})();
