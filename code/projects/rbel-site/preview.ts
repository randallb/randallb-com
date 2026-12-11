import { createWorker } from '../../apps/publisher/worker.ts';
const [build, port = '8000'] = Deno.args;
if (!build) throw Error('Usage: preview.ts BUILD_DIR [PORT]');
const site = JSON.parse(await Deno.readTextFile(`${build}/site-content.json`));
const worker = createWorker(site);
Deno.serve({ hostname: '127.0.0.1', port: Number(port) }, request => worker.fetch(request, {
  ASSETS: { async fetch(req: Request) {
    const name = new URL(req.url).pathname;
    if (!/^\/[a-f0-9]{64}\.bin$/.test(name)) return new Response(null, { status: 404 });
    try { return new Response(await Deno.readFile(`${build}/assets${name}`)); }
    catch { return new Response(null, { status: 404 }); }
  } },
}));
