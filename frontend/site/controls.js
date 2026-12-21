// All links have regular HTML destinations, including when JavaScript is disabled.
const theme = document.querySelector('.theme');
if (theme) {
  theme.hidden = false;
  const useTheme = dark => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed', String(dark));
  };
  useTheme(matchMedia('(prefers-color-scheme: dark)').matches);
  theme.addEventListener('click', () => useTheme(theme.getAttribute('aria-pressed') !== 'true'));
}

const tabs = Array.from(document.querySelectorAll('[data-example]'));
function show(tab) {
  for (const item of tabs) {
    const active = item === tab;
    item.classList.toggle('current',active);
    item.setAttribute('aria-selected',String(active));
    item.tabIndex = active ? 0 : -1;
    const panel = document.getElementById(item.getAttribute('aria-controls'));
    panel.hidden = !active;
    if (active) document.querySelector('.launch').href = panel.querySelector('.panel-end a').href;
  }
}
if (tabs.length) {
  document.querySelector('.files').setAttribute('role','tablist');
  tabs.forEach((tab, index) => {
    const panelId = `file-${tab.dataset.example}`;
    tab.id = `tab-${tab.dataset.example}`;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panelId);
    const panel = document.getElementById(panelId);
    panel.setAttribute('role','tabpanel');
    panel.setAttribute('aria-labelledby',tab.id);
    tab.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(tab);
    });
    tab.addEventListener('keydown', event => {
      const positions = {ArrowRight:index+1,ArrowLeft:index-1,Home:0,End:tabs.length-1,' ':index};
      if (!Object.hasOwn(positions,event.key)) return;
      event.preventDefault();
      const next = tabs[(positions[event.key]+tabs.length)%tabs.length];
      next.focus();
      show(next);
    });
  });
  show(tabs[0]);
}
