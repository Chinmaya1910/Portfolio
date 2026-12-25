// What every page shares: theme, menu, language link and the copy button.
{
  const root = document.documentElement;
  const night = matchMedia('(prefers-color-scheme: dark)');
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : night.matches);

  const theme = document.querySelector('.theme');
  const showTheme = () => {
    theme.setAttribute('aria-pressed', String(isDark()));
    if (root.dataset.theme) {
      for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
        meta.content = isDark() ? '#0c1533' : '#1450e6';
      }
    }
    document.dispatchEvent(new CustomEvent('themechange', { detail: isDark() }));
  };
  theme.addEventListener('click', () => {
    root.dataset.theme = isDark() ? 'light' : 'dark';
    try {
      localStorage.setItem('color-theme', root.dataset.theme);
    } catch {
      // The theme still changes for this visit.
    }
    showTheme();
  });
  night.addEventListener('change', showTheme);
  showTheme();

  const burger = document.querySelector('.burger');
  if (burger) {
    const top = document.querySelector('.top');
    const main = document.querySelector('main');
    const words = [burger.textContent, burger.dataset.close];
    const open = (yes) => {
      top.dataset.open = String(yes);
      burger.setAttribute('aria-expanded', String(yes));
      burger.textContent = words[yes ? 1 : 0];
      main.inert = yes;
    };
    burger.addEventListener('click', () => open(top.dataset.open !== 'true'));
    top.querySelector('nav').addEventListener('click', () => open(false));
    addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || top.dataset.open !== 'true') return;
      open(false);
      burger.focus();
    });
    matchMedia('(max-width: 760px), (max-aspect-ratio: 17/20)').addEventListener('change', () => open(false));
  }

  // the other language opens at the same section
  const lang = document.querySelector('.lang');
  lang?.addEventListener('click', () => {
    lang.hash = location.hash;
  });

  const copy = document.querySelector('.copy');
  if (copy) {
    const label = copy.firstElementChild;
    const ask = label.textContent;
    let later;
    copy.addEventListener('click', async () => {
      let done = true;
      try {
        await navigator.clipboard.writeText(copy.dataset.mail);
      } catch {
        done = false;
      }
      label.textContent = done ? copy.dataset.done : copy.dataset.failed;
      if (done) document.dispatchEvent(new CustomEvent('copied'));
      clearTimeout(later);
      later = setTimeout(() => (label.textContent = ask), 1800);
    });
  }
}
