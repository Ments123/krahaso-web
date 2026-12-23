import { trackPageStep, trackPageView } from './lib/analytics';
import { afterInitialPaint } from './motion/afterInitialPaint';

// The pages that sell (data, ads) are not part of the app bundle (main.tsx), so they
// counted nobody: the same visit counter as the home page, and a tap on an order email.
trackPageView();
// Inside Instagram's and TikTok's own browsers an email link can do nothing at all, so the
// tap also writes the address under the button, to copy.
const mailNote = document.createElement('span');
mailNote.className = 'data-mail-note';
mailNote.setAttribute('role', 'status');
document.addEventListener('click', event => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="mailto:"]') : null;
  if (!link) return;
  trackPageStep('mail');
  const address = decodeURIComponent(link.pathname);
  if (link.textContent?.trim() === address) return;
  const strong = document.createElement('strong');
  strong.textContent = address;
  mailNote.replaceChildren(document.documentElement.lang === 'sq' ? 'Nuk u hap emaili? Na shkruani te ' : 'No email window? Write to ', strong);
  (link.closest('.data-contact')?.firstElementChild ?? link.parentElement)?.append(mailNote);
});

const marketPicker = document.querySelector<HTMLElement>('.market-picker');
const marketSelect = marketPicker?.querySelector('select');
const marketView = marketPicker?.querySelector('button');
const marketChart = document.querySelector<HTMLElement>('#market-chart');
const marketSelection = document.querySelector<HTMLElement>('.market-selection');

if (marketPicker && marketSelect && marketView && marketChart && marketSelection) {
  const marketRows = Array.from(marketChart.querySelectorAll<HTMLLIElement>('li'));
  for (const row of marketRows) {
    const name = row.firstElementChild?.textContent;
    if (name && row.dataset.market) marketSelect.add(new Option(name, row.dataset.market));
  }
  const updateSelection = () => {
    const selected = marketRows.find(row => row.dataset.market === marketSelect.value);
    for (const row of marketRows) {
      row.toggleAttribute('data-selected', row === selected);
    }
    const name = selected?.firstElementChild?.textContent;
    const volume = selected?.querySelector('data')?.textContent;
    marketSelection.textContent = name && volume ? `${name} · ${volume} prices in one day's file` : '';
  };
  marketSelect.addEventListener('change', updateSelection);
  marketView.addEventListener('click', () => {
    const comparing = marketChart.toggleAttribute('data-compare');
    marketView.setAttribute('aria-pressed', String(comparing));
  });
  updateSelection();
  marketPicker.hidden = false;
}

afterInitialPaint(() => {
  if (!('IntersectionObserver' in window)) return;

  const reveal = new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.classList.add('data-entered');
      observer.unobserve(target);
    }
  }, { threshold: 0.1 });

  document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element));
});
