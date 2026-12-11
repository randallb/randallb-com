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
for (const code of document.querySelectorAll<HTMLElement>('code.language-rbel')) {
  const text = code.textContent ?? ''; code.textContent = '';
  const tokens = /(;[^\n]*|"(?:\\.|[^"\\])*"|\\[^\s()]+|[()]|\b(?:def|fn|if|let|do|set|nil|t)\b|\b\d+\b)/g;
  let end = 0;
  for (const match of text.matchAll(tokens)) {
    code.append(document.createTextNode(text.slice(end, match.index)));
    const span = document.createElement('span'); span.textContent = match[0];
    span.className = match[0].startsWith(';') ? 'comment' : match[0].startsWith('"') ? 'string' : /^(def|fn|if|let|do|set|nil|t)$/.test(match[0]) ? 'keyword' : 'token';
    code.append(span); end = match.index! + match[0].length;
  }
  code.append(document.createTextNode(text.slice(end)));
}
