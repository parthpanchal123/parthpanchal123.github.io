(() => {
  const lab = document.querySelector('.lab');
  const output = lab.querySelector('output');
  const actions = lab.querySelectorAll('.lab-actions button');
  const reset = lab.querySelector('.restart');
  const report = text => { output.textContent = text; };

  function cells(selector, count) {
    const container = lab.querySelector(selector);
    return Array.from({ length: count }, () => container.appendChild(document.createElement('span')));
  }

  function bloom() {
    const form = lab.querySelector('form');
    const input = form.querySelector('input');
    const bits = cells('.bits', 24);
    const added = new Set();
    // Mirror Java String.hashCode and Integer.rotateRight(hash, 16).
    function indices(word) {
      let hash = 0;
      for (let i = 0; i < word.length; i++) hash = (31 * hash + word.charCodeAt(i)) | 0;
      const step = (hash >>> 16) | (hash << 16);
      return [0, 1, 2].map(i => ((hash + i * step) & 0x7fffffff) % bits.length);
    }
    function preview() {
      const positions = indices(input.value);
      bits.forEach((bit, i) => bit.classList.toggle('probe', !!input.value && positions.includes(i)));
      return positions;
    }
    function describe() {
      const positions = preview();
      report(input.value ? 'Bit positions ' + positions.join(', ') : 'Enter a word to preview its positions.');
    }
    input.oninput = describe;
    form.onsubmit = event => {
      event.preventDefault();
      const positions = preview();
      const word = input.value;
      if (event.submitter === form.elements.check) {
        const hit = positions.every(i => bits[i].classList.contains('on'));
        report(!hit ? 'Definitely absent. At least one bit is zero.' :
          added.has(word) ? 'Maybe present. The demo log confirms you added it.' :
          'False positive! All three bits are set, but you never added this word.');
      } else {
        added.add(word);
        positions.forEach(i => {
          bits[i].classList.add('on');
          bits[i].textContent = '1';
        });
        report('Added “' + word + '” at ' + positions.join(', ') + '.');
      }
      if (word === 'chai' && event.submitter !== form.elements.check) {
        input.value = 'code';
        preview();
      }
      input.select();
    };
    reset.onclick = () => {
      form.reset();
      added.clear();
      bits.forEach((bit, i) => {
        bit.className = '';
        bit.textContent = '0';
        bit.title = 'Bit ' + i;
      });
      describe();
    };
  }

  function pool() {
    const queue = cells('.queue', 5);
    const workers = lab.querySelectorAll('.workers span');
    const waiting = [];
    const running = [null, null];
    let submitted, completed, blocked;
    function render() {
      workers.forEach((worker, i) => {
        worker.classList.toggle('on', !!running[i]);
        if (!running[i]) worker.getAnimations().forEach(animation => animation.cancel());
        worker.textContent = 'Worker ' + (i + 1) + ' · ' + (running[i] ? '#' + running[i].id : 'Idle');
      });
      queue.forEach((slot, i) => slot.textContent = waiting[i] ? '#' + waiting[i] : '—');
      report(completed + ' completed · ' + waiting.length + '/5 queued' +
        (blocked ? ' · #' + blocked + ' blocked' : ''));
      actions[0].disabled = !!blocked;
      actions[1].disabled = submitted !== completed;
    }
    function dispatch() {
      running.forEach((task, i) => {
        if (task || !waiting.length) return;
        const id = waiting.shift();
        const duration = 1800 + i * 400;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches && workers[i].animate) {
          workers[i].animate([{ backgroundSize: '0% 4px' }, { backgroundSize: '100% 4px' }], duration);
        }
        running[i] = { id, timer: setTimeout(() => {
          completed++;
          running[i] = null;
          if (blocked) {
            waiting.push(blocked);
            blocked = null;
          }
          dispatch();
        }, duration) };
      });
      render();
    }
    function submit() {
      if (waiting.length === queue.length) blocked = ++submitted;
      else waiting.push(++submitted);
      dispatch();
    }
    actions[0].onclick = submit;
    actions[1].onclick = () => { for (let i = 0; i < 8; i++) submit(); };
    reset.onclick = () => {
      running.forEach(task => { if (task) clearTimeout(task.timer); });
      running.fill(null);
      waiting.length = 0;
      submitted = completed = blocked = 0;
      render();
    };
  }

  function breaker() {
    const states = lab.querySelectorAll('.states span');
    let failures, until, timer, message;
    function update() {
      clearTimeout(timer);
      const now = Date.now();
      failures = failures.filter(t => t + 10000 > now);
      const state = !until ? 0 : now < until ? 1 : 2;
      states.forEach((node, i) => node.classList.toggle('on', i === state));
      if (state === 1) {
        report(message + ' · Probe in ' + Math.ceil((until - now) / 1000) + 's');
        timer = setTimeout(update, Math.min(1000, until - now));
      } else if (state === 2) {
        report('The next call is a probe. Pass to close or fail to reopen.');
      } else {
        report(message + ' · ' + failures.length + '/5 failures in the last 10s');
        if (failures.length) timer = setTimeout(update, failures[0] + 10000 - now);
      }
    }
    function call(fail) {
      const now = Date.now();
      if (until > now) message = 'Fallback returned. Service skipped';
      else if (until) {
        until = fail ? now + 5000 : 0;
        failures = [];
        message = fail ? 'Probe failed' : 'Recovered';
      } else {
        failures = failures.filter(t => t + 10000 > now);
        if (fail) failures.push(now);
        message = fail ? 'Call failed' : 'Call passed';
        if (failures.length >= 5) until = now + 5000;
      }
      update();
    }
    actions[0].onclick = () => call(true);
    actions[1].onclick = () => call(false);
    reset.onclick = () => { failures = []; until = 0; message = 'Ready'; update(); };
  }

  function spring() {
    const nodes = lab.querySelectorAll('.beans span');
    const scope = lab.querySelector('select');
    let calls;
    actions[0].onclick = () => {
      const reuse = scope.value === 'Singleton' && calls > 0;
      calls++;
      nodes[0].textContent = 'Request ' + calls;
      nodes[1].textContent = 'SmartBulb #' + (reuse ? 1 : calls);
      nodes[2].textContent = 'PowerGrid #1';
      nodes[1].classList.toggle('on', !reuse);
      nodes[2].classList.add('on');
      report(reuse ? 'Same bulb, same grid. Both are singletons.' :
        'New bulb. The container injects the shared PowerGrid #1.');
    };
    function clear() {
      calls = 0;
      nodes.forEach((node, i) => {
        node.classList.remove('on');
        node.textContent = ['getBean()', 'SmartBulb', 'PowerGrid'][i];
      });
      report('Container ready. PowerGrid is a singleton.');
    }
    scope.onchange = clear;
    reset.onclick = () => { scope.selectedIndex = 0; clear(); };
  }

  const demos = { 'bloom-filter': bloom, 'thread-pool': pool, 'circuit-breaker': breaker, spring };
  demos[lab.dataset.lab]();
  reset.onclick();
  lab.hidden = false;
})();
