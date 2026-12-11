import { highlightCode, highlightSource, type Part } from './highlight.ts';
for (const block of document.querySelectorAll<HTMLElement>('.shell-command')) {
  const button = block.querySelector<HTMLButtonElement>('button');
  const code = block.querySelector<HTMLElement>('code');
  if (!button || !code || !navigator.clipboard?.writeText) continue;
  button.hidden = false;
  let reset: ReturnType<typeof setTimeout>;
  button.addEventListener('click', async () => {
    clearTimeout(reset);
    try { await navigator.clipboard.writeText(code.textContent ?? ''); button.textContent = 'Copied'; }
    catch { button.textContent = 'Copy failed'; }
    reset = setTimeout(() => { button.textContent = 'Copy'; }, 2000);
  });
}
for (const section of document.querySelectorAll<HTMLElement>('.rbel-runner')) {
  const input = section.querySelector<HTMLTextAreaElement>('textarea')!;
  const result = section.querySelector<HTMLElement>('.rbel-result')!;
  const run = section.querySelector<HTMLButtonElement>('.rbel-run')!;
  const stop = section.querySelector<HTMLButtonElement>('.rbel-stop')!;
  let worker: Worker | undefined;
  function finish() { worker?.terminate(); worker = undefined; run.disabled = false; stop.disabled = true; }
  run.onclick = () => {
    finish(); result.textContent = 'Running…'; run.disabled = true; stop.disabled = false;
    worker = new Worker('/_rbel/worker.js', { type: 'module' });
    const timeout = setTimeout(() => { result.textContent = 'Stopped after 15 seconds.'; finish(); }, 15000);
    worker.onmessage = event => { clearTimeout(timeout); result.textContent = event.data.error ?? JSON.stringify(event.data.result, null, 2); finish(); };
    worker.onerror = event => { clearTimeout(timeout); result.textContent = event.message; finish(); };
    worker.postMessage({ expression: input.value, sourceUrl: section.dataset.source });
    stop.onclick = () => { clearTimeout(timeout); result.textContent = 'Stopped.'; finish(); };
  };
}
function paint(code: HTMLElement, parts: Part[]) {
  code.replaceChildren();
  for (const part of parts) {
    if (part.kind === 'neutral') { code.append(document.createTextNode(part.text)); continue; }
    const span = document.createElement('span'); span.className = `rbel-${part.kind}`; span.textContent = part.text; code.append(span);
  }
}
for (const code of document.querySelectorAll<HTMLElement>('code.language-rbel')) {
  const text = code.textContent ?? '';
  const kind = code.dataset.rbelKind;
  if (kind === 'string') paint(code, [{text, kind:'data'}]);
  else if (kind !== 'prose') paint(code, highlightCode(text));
}
let sourceLoaded = false;
async function loadSource() {
  const code = document.querySelector<HTMLElement>('.rbel-source-code');
  if (!code || sourceLoaded) return;
  try {
    const response = await fetch(code.dataset.source!);
    if (!response.ok) throw new Error('Unable to load source');
    paint(code, highlightSource(await response.text())); sourceLoaded = true;
  } catch { code.textContent = 'Unable to load source. Use the raw source link above.'; }
}
const views = document.querySelector<HTMLElement>('.rbel-views');
if (views) {
  const buttons = views.querySelectorAll<HTMLButtonElement>('[data-rbel-view]');
  const toggle = views.querySelector<HTMLButtonElement>('.rbel-tools-toggle')!;
  const menu = views.querySelector<HTMLElement>('.rbel-tools-menu')!;
  function setMenu(open: boolean) { menu.hidden = !open; toggle.setAttribute('aria-expanded', String(open)); }
  toggle.addEventListener('click', () => setMenu(Boolean(menu.hidden)));
  document.addEventListener('click', event => { if (!views.contains(event.target as Node)) setMenu(false); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !menu.hidden) { setMenu(false); toggle.focus(); } });
  const panels = document.querySelectorAll<HTMLElement>('[data-rbel-panel]');
  const readingOnly = document.querySelectorAll<HTMLElement>('[data-rbel-reading-only]');
  const literateOnly = document.querySelectorAll<HTMLElement>('[data-rbel-literate-only]');
  for (const button of buttons) button.addEventListener('click', () => {
    const selected = button.dataset.rbelView;
    setMenu(false);
    if (selected === 'source') void loadSource();
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    for (const panel of panels) {
      panel.hidden = panel.dataset.rbelPanel !== (selected === 'source' ? 'source' : 'reading');
      if (panel.dataset.rbelPanel === 'reading') panel.dataset.rbelMode = selected;
    }
    for (const block of readingOnly) block.hidden = selected !== 'reading';
    for (const block of literateOnly) block.hidden = selected !== 'literate';
  });
  const drawer = document.querySelector<HTMLElement>('#rbel-repl')!;
  const open = views.querySelector<HTMLButtonElement>('[data-rbel-open-repl]')!;
  const close = drawer.querySelector<HTMLButtonElement>('[data-repl-close]')!;
  const input = drawer.querySelector<HTMLTextAreaElement>('#rbel-repl-input')!;
  const form = drawer.querySelector<HTMLFormElement>('.rbel-repl-form')!;
  const history = drawer.querySelector<HTMLOListElement>('.rbel-repl-history')!;
  const status = drawer.querySelector<HTMLElement>('.rbel-repl-status')!;
  const run = drawer.querySelector<HTMLButtonElement>('[data-repl-run]')!;
  const stop = drawer.querySelector<HTMLButtonElement>('[data-repl-stop]')!;
  const reset = drawer.querySelector<HTMLButtonElement>('[data-repl-reset]')!;
  let worker: Worker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function setBusy(busy: boolean) { run.disabled = busy; stop.disabled = !busy; reset.disabled = busy; }
  function stopWorker(message: string) { if (timer) clearTimeout(timer); worker?.terminate(); worker = undefined; setBusy(false); status.textContent = message; }
  open.addEventListener('click', () => { setMenu(false); drawer.hidden = false; open.setAttribute('aria-expanded', 'true'); input.focus(); });
  function closeDrawer() { drawer.hidden = true; open.setAttribute('aria-expanded', 'false'); toggle.focus(); }
  close.addEventListener('click', closeDrawer);
  drawer.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
  reset.addEventListener('click', () => { stopWorker('Session reset.'); history.replaceChildren(); input.focus(); });
  stop.addEventListener('click', () => { const result = history.lastElementChild?.lastElementChild; if (result) result.textContent = 'Stopped.'; stopWorker('Stopped. Session reset.'); });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const expression = input.value.trim();
    if (!expression || run.disabled) return;
    if (!worker) worker = new Worker('/_rbel/repl-worker.js', {type:'module'});
    const item = document.createElement('li'), command = document.createElement('pre'), result = document.createElement('pre');
    command.className = 'rbel-repl-command'; command.textContent = `> ${expression}`; result.textContent = 'Running…';
    item.append(command, result); history.append(item); history.scrollTop = history.scrollHeight;
    setBusy(true); status.textContent = 'Running…';
    timer = setTimeout(() => { result.textContent = 'Stopped after 15 seconds.'; stopWorker('Stopped. Session reset.'); }, 15000);
    worker.onmessage = event => {
      if (timer) clearTimeout(timer); setBusy(false);
      result.textContent = event.data.error ? `Error: ${event.data.error}` : JSON.stringify(event.data.result, null, 2) ?? 'nil';
      status.textContent = event.data.error ? 'Evaluation failed.' : 'Ready.'; history.scrollTop = history.scrollHeight;
    };
    worker.onerror = event => { result.textContent = `Error: ${event.message}`; stopWorker('Session reset after an error.'); };
    worker.postMessage({expression, sourceUrl:drawer.dataset.source});
  });
  views.hidden = false;
}
