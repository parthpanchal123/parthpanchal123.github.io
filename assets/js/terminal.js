(() => {
  const terminal = document.querySelector('.terminal');
  const trigger = document.querySelector('.terminal-toggle');
  const form = terminal.querySelector('form');
  const input = form.querySelector('input');
  const log = terminal.querySelector('.transcript');
  const links = terminal.querySelector('template').content;
  const posts = Array.from(links.querySelectorAll('[data-slug]'));
  const photos = links.querySelectorAll('[data-photo]');
  const commands = [];
  let cursor = 0;

  function open() {
    terminal.showModal();
    input.focus();
    log.scrollTop = log.scrollHeight;
  }
  if (trigger) {
    trigger.hidden = false;
    trigger.onclick = open;
  }
  terminal.querySelector('header button').onclick = () => terminal.close();
  document.addEventListener('keydown', event => {
    if (event.key !== '~' || event.ctrlKey || event.metaKey || event.altKey ||
        event.repeat || event.defaultPrevented || document.querySelector('dialog[open]') ||
        event.target.closest('input,textarea,select,[contenteditable],ninja-keys')) return;
    event.preventDefault();
    open();
  });
  input.onkeydown = event => {
    if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    cursor = Math.max(0, Math.min(commands.length, cursor + (event.key === 'ArrowUp' ? -1 : 1)));
    input.value = commands[cursor] || '';
  };
  function print(text) {
    const line = document.createElement('div');
    line.textContent = text;
    log.append(line);
  }
  function visit(path) {
    terminal.close();
    location.assign(path);
  }
  function execute(command) {
    switch (command) {
      case 'help':
        return print('whoami · ls posts · open <slug> · gallery --random · sketches · music · coffee · clear · exit');
      case 'whoami':
        return print('Parth Panchal · Software engineer, photographer and artist.');
      case 'ls':
      case 'ls posts':
        for (const post of posts) {
          const link = post.cloneNode(true);
          link.textContent = (post.dataset.alias || post.dataset.slug) + ' → ' + post.textContent;
          link.onclick = () => terminal.close();
          log.append(link);
        }
        return;
      case 'gallery': return visit('/gallery/');
      case 'gallery --random':
        return visit(photos.length ? photos[Math.floor(Math.random() * photos.length)].href : '/gallery/');
      case 'music': return visit('/music/');
      case 'sketches': return visit('/sketches/');
      case 'coffee': return print('  ( ( (\n  |   |]  Java brewed. Two workers ready.\n  └───┘');
      case 'clear': return log.replaceChildren();
      case 'exit': return terminal.close();
    }
    if (command.startsWith('open ')) {
      const slug = command.slice(5);
      const post = posts.find(item => [item.dataset.alias, item.dataset.slug].includes(slug));
      if (post) return visit(post.href);
      return print('Post not found. Run ls posts for available names.');
    }
    print('Unknown command. Type help to see what works here.');
  }
  form.onsubmit = event => {
    event.preventDefault();
    const command = input.value.trim();
    if (!command) return;
    commands.push(command);
    cursor = commands.length;
    print('$ ' + command);
    input.value = '';
    execute(command.toLowerCase());
    log.scrollTop = log.scrollHeight;
  };
})();
