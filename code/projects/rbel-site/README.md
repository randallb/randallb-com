# RBel pages

The publisher accepts a mapped `.rbel.md` source with `"format": "rbel"` and `"content_type": "text/html; charset=utf-8"`. New pages use the shared literate RBel layout in `layout.rbel.md`, the shared `layout.css`, and the site’s `/assets/theme.css`. The first level-one heading supplies the page title. The publisher renders Markdown with the pinned `marked` library; RBel builds the shared page shell and the publisher inserts the rendered article into its content slot. This avoids transferring long articles through the Wasm text bridge. Existing documents that define `site/render` retain their own layout for compatibility. Use the `site/` names for shared layout bindings.

For page-specific head metadata, add a `rbel string bind=site/page-head id=site-head` fence. To use a browser title different from the heading, bind `site/page-title` in a string fence marked `id=site-title`. The default title suffix is ` · Randall Bennett`; override `site/title-suffix` with an `id=site-title-suffix` string when a page needs a different one. A project or writing page can set `site/nav-project` or `site/nav-writing`, respectively, in a string fence marked `id=site-nav` to ` aria-current="page"`. Override `site/footer-content` in an `id=site-footer` string for pages with different footer links. These layout blocks appear in source view, not reading view. See `fixtures/project.rbel.md` for an example.

For ordinary pages, use a record instead of writing HTML for the head:

````markdown
```rbel code id=site-record
(set site/page
  '((title "Writing")
    (description "Writing by Randall Bennett.")
    (path "/writing")
    (feed "writing")))
```
````

This is an RBel record: a list of `(key value)` entries. Title, description, and a site-relative canonical path are required; omit `feed` unless the page advertises the writing RSS feed. The publisher escapes the values and supplies the site origin and feed details. The record appears in source view, not reading view. A record cannot be combined with `id=site-head` or `id=site-title`; retain those existing blocks for pages needing custom metadata. The title suffix and navigation/footer overrides continue to work separately.

Project pages can add `(alternate "project-index")` for the JSON project index. To describe a social card, add `social-image` (a site-relative path), `social-image-type` (`"image/png"`), `social-image-width`, `social-image-height` (positive integer text), and `social-image-alt`. All five are required together. The publisher derives the social title, description and URL from the page record.

A fence marked `rbel example runnable` creates an editable example. The expression before an optional `=>` or `~=>` is its starting input. Each example runs in a worker with the definitions from its own page. Stop and a 15-second timeout terminate it. Ordinary RBel code fences are highlighted. The highlighter is lexical, and the current runtime supports self-contained examples with no RBel filesystem or network capability.

The publisher adds shared `/_rbel/` routes and a source route for each distinct page. These routes are reserved, and page sources become publicly readable when the site is published. The WASI bridge is experimental and 7.7 MiB; initialization and download cost have not been optimized. Author-provided Markdown and generated HTML are trusted, not sanitized. Relative `load` dependencies are not supported by this self-contained document host.

## Reading, literate and source views

RBel pages open in Reading view. Active, unbound `rbel string` or `rbel type=string` blocks render as Markdown at their position in the page. Markdown outside RBel blocks is commentary for Literate view. Bound strings, prose blocks, ordinary code, and other Markdown code blocks also appear there; pending blocks do not render as reading content. Editable runnable examples remain visible. Literate renders prose and unbound strings as Markdown in labeled, outlined blocks. Bound strings remain literal text with their binding names; code and examples appear in document order. Source fetches the complete original document, preserves it for selection and copying, and links to the raw source. Highlighting gives clear literal values and quoted data a data color, highlights a small set of unambiguous top-level code forms, and leaves uncertain names neutral. It is intentionally conservative rather than a complete semantic analysis.

Add `show=reading` to an RBel code or example block to show that block in Reading as well as Literate. Ordinary examples show their expression and expected result; `runnable` examples remain interactive. This is a site presentation directive; it does not change evaluation. A `pending` block remains hidden from Reading even if it has this directive.

````markdown
```rbel code show=reading
(def square (x) (* x x))
```
````

The local comparison fixture at `fixtures/style-guide.rbel.md` is an excerpt of the RBel style guide with illustrative code, string and example blocks. Use `preview.py --page` to preview it. Long articles use the shared layout's content slot; direct large text transfers through the bridge remain slow, including for legacy custom renderers.

## Page tools and REPL

The fixed Page tools control opens Reading, Literate, Source and REPL. The REPL
opens alongside the selected view and stays open when the view changes. It loads
the current page's RBel definitions on first use and keeps a browser-local
session until reset or navigation. Reset clears the session and its displayed
history. Stop or the 15-second timeout ends the worker and resets the session.
Runnable examples embedded in the document continue to use their own runners.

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

Open http://127.0.0.1:8766/try-rbel. The preview copies the mapped content into a temporary folder, substitutes the selected RBel page and uses the real publisher and Worker. It does not change Drive or deploy. Production analytics are disabled in this preview. The local `example.rbel.md` uses the shared layout; the currently published Try RBel source still defines the legacy custom layout and can be migrated after the preview is reviewed.

```sh
deno check runtime.ts main.ts worker.ts generate.ts preview.ts highlight.ts highlight_test.ts runtime_test.ts
RBEL_WASM="$PWD/rbel.wasm" deno test --allow-read --allow-env highlight_test.ts runtime_test.ts
cd ../../apps/publisher && deno task check
```

The publisher's RBel integration test runs when the pinned Wasm is available. Its regular HTML publishing tests do not require it.
