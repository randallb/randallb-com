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
  const readingStrings = document.querySelectorAll<HTMLDetailsElement>('details[data-rbel-reading-content]');
  const literateStringState = new WeakMap<HTMLDetailsElement, boolean>();
  let documentView = 'reading';
  for (const button of buttons) button.addEventListener('click', () => {
    const selected = button.dataset.rbelView;
    if (selected === 'reading' && documentView === 'literate') {
      for (const block of readingStrings) { literateStringState.set(block, block.open); block.open = true; }
    } else if (selected === 'literate' && documentView !== 'literate') {
      for (const block of readingStrings) block.open = literateStringState.get(block) ?? true;
    }
    if (selected === 'reading' || selected === 'literate') documentView = selected;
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
  const promptLabel = drawer.querySelector<HTMLElement>('.rbel-repl-prompt')!;
  const run = drawer.querySelector<HTMLButtonElement>('[data-repl-run]')!;
  const stop = drawer.querySelector<HTMLButtonElement>('[data-repl-stop]')!;
  const reset = drawer.querySelector<HTMLButtonElement>('[data-repl-reset]')!;
  const examples = [...document.querySelectorAll<HTMLElement>('.rbel-runner')].map((section, index) => ({
    section, name: `Example ${index + 1}`,
    history: section.querySelector<HTMLElement>('.rbel-example-history')!,
    prompt: section.querySelector<HTMLElement>('.rbel-example-prompt')!,
    input: section.querySelector<HTMLTextAreaElement>('textarea')!,
    result: section.querySelector<HTMLElement>('.rbel-result')!,
    run: section.querySelector<HTMLButtonElement>('.rbel-run')!,
    stop: section.querySelector<HTMLButtonElement>('.rbel-stop')!,
  }));
  let worker: Worker | undefined;
  let busy = false, activeResult: HTMLElement | undefined, pendingEditing = '', prompt = 'rbel example> ';
  let activeExample: typeof examples[number] | undefined;
  let pendingExample: typeof examples[number] | undefined;
  const commands: string[] = [];
  let historyIndex = 0, draft = '';
  function setBusy(value: boolean, active?: typeof examples[number]) {
    busy = value; run.disabled = value; stop.disabled = !value; stop.hidden = !value; reset.disabled = value;
    for (const example of examples) { example.run.disabled = value; example.stop.disabled = !value || example !== active; example.stop.hidden = !value || example !== active; }
  }
  function stopWorker(message: string) {
    worker?.terminate(); worker = undefined; pendingEditing = ''; pendingExample = undefined; prompt = 'rbel example> ';
    setBusy(false); promptLabel.textContent = prompt; for (const example of examples) example.prompt.textContent = prompt; status.textContent = message;
  }
  function interrupt() { if (activeResult) activeResult.textContent = 'Stopped; shared session reset.'; if (activeExample) activeExample.result.textContent = 'Stopped; shared session reset.'; activeExample = undefined; stopWorker('Stopped; shared session reset.'); }
  open.addEventListener('click', () => { setMenu(false); drawer.hidden = false; open.setAttribute('aria-expanded', 'true'); input.focus(); });
  function closeDrawer() { drawer.hidden = true; open.setAttribute('aria-expanded', 'false'); toggle.focus(); }
  close.addEventListener('click', closeDrawer);
  drawer.addEventListener('keydown', event => { if (event.key === 'Escape') closeDrawer(); });
  reset.addEventListener('click', () => { stopWorker('Shared session reset.'); history.replaceChildren(); commands.length = 0; historyIndex = 0; draft = ''; input.value = ''; input.focus(); });
  stop.addEventListener('click', interrupt);
  function submit(expression: string, example?: typeof examples[number]) {
    if (busy) return;
    if (example && pendingEditing && pendingExample !== example) {
      const message = document.createElement('pre'); message.className = 'rbel-result';
      message.textContent = 'Finish the current REPL input first.'; example.history.append(message);
      return;
    }
    if (!worker) worker = new Worker('/_rbel/repl-worker.js', {type:'module'});
    const item = document.createElement('li'), command = document.createElement('pre'), result = document.createElement('pre');
    command.className = 'rbel-repl-command'; command.textContent = `${example ? `[${example.name}] ` : ''}${expression}`; result.textContent = 'Running…';
    item.append(command, result); history.append(item); history.scrollTop = history.scrollHeight;
    activeResult = result; activeExample = example;
    if (example) {
      const inlineCommand = document.createElement('pre'); inlineCommand.className = 'rbel-example-command'; inlineCommand.textContent = expression;
      example.result = document.createElement('pre'); example.result.className = 'rbel-result'; example.result.textContent = 'Running…';
      example.history.append(inlineCommand, example.result); example.input.value = '';
    }
    if (expression.trim()) commands.push(expression); historyIndex = commands.length; draft = '';
    setBusy(true, example); status.textContent = 'Running…';
    worker.onmessage = event => {
      setBusy(false);
      const response = event.data;
      if (response.error) { result.textContent = `Error: ${response.error}`; status.textContent = 'Evaluation failed.'; }
      else {
        prompt = response.prompt; pendingEditing = response.editing; pendingExample = pendingEditing ? example : undefined;
        result.textContent = response.lines.join('\n');
        promptLabel.textContent = prompt; for (const item of examples) item.prompt.textContent = prompt; status.textContent = '';
        if (example) example.input.value = pendingEditing;
        if (!example || pendingEditing) input.value = pendingEditing;
      }
      if (example) example.result.textContent = result.textContent;
      history.scrollTop = history.scrollHeight; activeResult = undefined; activeExample = undefined;
    };
    worker.onerror = event => { result.textContent = `Error: ${event.message}`; if (example) example.result.textContent = result.textContent; stopWorker('Shared session reset after an error.'); };
    worker.postMessage({expression, sourceUrl:drawer.dataset.source});
  }
  form.addEventListener('submit', event => { event.preventDefault(); submit(input.value); });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault(); form.requestSubmit();
    } else if (event.key.toLowerCase() === 'c' && event.ctrlKey && busy) {
      event.preventDefault(); interrupt();
    } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && !input.value.includes('\n') && commands.length) {
      if (event.key === 'ArrowUp' && historyIndex > 0) {
        event.preventDefault(); if (historyIndex === commands.length) draft = input.value;
        input.value = commands[--historyIndex];
      } else if (event.key === 'ArrowDown' && historyIndex < commands.length) {
        event.preventDefault(); input.value = ++historyIndex === commands.length ? draft : commands[historyIndex];
      }
    }
  });
  for (const example of examples) {
    example.run.addEventListener('click', () => submit(example.input.value, example));
    example.input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submit(example.input.value, example); }
      else if (event.key.toLowerCase() === 'c' && event.ctrlKey && busy && activeExample === example) { event.preventDefault(); interrupt(); }
    });
    example.stop.addEventListener('click', () => { example.result.textContent = 'Stopped; shared session reset.'; interrupt(); });
  }
  views.hidden = false;
}
