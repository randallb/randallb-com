import { RbelRuntime } from './runtime.ts';
const scope = self as unknown as {onmessage: ((event: MessageEvent<{expression: string; sourceUrl: string}>) => void) | null; postMessage(message: unknown): void};
let runtime: RbelRuntime | undefined;
scope.onmessage = async event => {
  try {
    if (!runtime) {
      const [wasm, source] = await Promise.all([
        fetch('/_rbel/rbel.wasm').then(r => { if (!r.ok) throw Error('Unable to load RBel'); return r.arrayBuffer(); }),
        fetch(event.data.sourceUrl).then(r => { if (!r.ok) throw Error('Unable to load page source'); return r.text(); }),
      ]);
      const session = await RbelRuntime.create(wasm);
      session.startSession('page.rbel.md', source);
      runtime = session;
    }
    scope.postMessage({result: runtime.evaluateSession(event.data.expression)});
  } catch (error) { scope.postMessage({error: error instanceof Error ? error.message : String(error)}); }
};
