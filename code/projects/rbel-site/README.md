# RBel pages

The publisher accepts a mapped `.rbel.md` source with `"format": "rbel"` and `"content_type": "text/html; charset=utf-8"`. A document's `site/render` function receives its rendered prose and returns the full HTML page. Write code and prose together; mark a code block with `id=site-render` to omit the page-generation function from the displayed article. The publisher uses the document through the RBel Wasm bridge and renders Markdown with the pinned `marked` library.

A fence marked `rbel example runnable` creates an editable example. The expression before an optional `=>` or `~=>` is its starting input. Each example runs in a worker with the definitions from its own page. Stop and a 15-second timeout terminate it. Ordinary RBel code fences are highlighted. The highlighter is lexical, and the current runtime supports self-contained examples with no RBel filesystem or network capability.

The publisher adds shared `/_rbel/` routes and a source route for each distinct page. These routes are reserved, and page sources become publicly readable when the site is published. The WASI bridge is experimental and 7.7 MiB; initialization and download cost have not been optimized. Author-provided Markdown and generated HTML are trusted, not sanitized. Relative `load` dependencies are not supported by this self-contained document host.

## Build and preview

The bridge is built from CWP revision `15d146981edd71e0bec0f6f1aabb36dad20036be`. Use a clean checkout of that revision and its Nix development shell:

```sh
mkdir -p artifacts
./build-wasm.sh /path/to/coworker-protocol "$PWD/artifacts/rbel.wasm"
```

The publisher uses the included `rbel.wasm`, pinned to SHA-256 `cfad0aeb462c2de6435a6eb3731ad8d0e038daa6868850575e0452a693ef741a`. Set `RBEL_WASM` to select an identical binary. A rebuild from the same source produced different bytes. The Wasm instruction sections matched; the data and symbol-name sections differed, with generated temporary paths and output filenames visible in the binaries. This identifies sources of variability but does not prove they explain every difference. Test and review a replacement before changing the pinned binary and digest.

Use the existing publisher with a synced Website folder and an explicitly mapped RBel page. To try the provided example without editing `site.json`, run from this directory:

```sh
python3 preview.py --source '/path/to/Website' --wasm "$PWD/rbel.wasm" --port 8766
```

Open http://127.0.0.1:8766/try-rbel. The preview copies the mapped content into a temporary folder, adds the RBel page and uses the real publisher and Worker. It does not change Drive or deploy. Production analytics are disabled in this preview.

```sh
deno check runtime.ts main.ts worker.ts generate.ts preview.ts runtime_test.ts
RBEL_WASM="$PWD/rbel.wasm" deno test --allow-read --allow-env runtime_test.ts
cd ../../apps/publisher && deno task check
```

The publisher's RBel integration test runs when the pinned Wasm is available. Its regular HTML publishing tests do not require it.
