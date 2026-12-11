<p class="eyebrow"><a href="/projects">Projects</a></p>

# Ink on Deno

```rbel string bind=site/nav-project id=site-nav
 aria-current="page"
```

```rbel string bind=site/page-head id=site-head
<meta name="description" content="A terminal chat interface exploring React and Ink on Deno, including packaging as a standalone executable."><link rel="canonical" href="https://randallb.com/projects/ink-on-deno"><link rel="alternate" type="application/json" title="Project index" href="/projects.json">
```

<p class="intro">A terminal chat interface exploring React and Ink on Deno, including packaging as a standalone executable.</p>

<p class="project-status">Experiment</p>

<p class="project-links"><a href="/projects/ink-on-deno/source">Browse source</a><a href="/projects/ink-on-deno/downloads/2aabe143b8a1-8faf94376677.zip">Download source ZIP</a><a href="/projects/ink-on-deno/source/README.md">Read the README</a></p>

<section class="section">

## What you can explore

Try streaming replies, multiline drafts, history navigation, and terminal resizing using a synthetic conversation. The demo has no service connection. Unicode widths, complex emoji, long drafts, and tiny terminals need more work.

Enter adds a new line, Ctrl-E sends the draft, PageUp and PageDown browse history, and Ctrl-C exits. The packaging experiment targets macOS arm64.


</section>

<section class="section">

## Run it locally

<p class="note">Requires Deno 2.9+; macOS and tmux for full terminal tests. Commands run from the extracted bundle’s root.</p>

```text
cd experiments/ink-deno
deno task demo
```

See the [README](/projects/ink-on-deno/source/README.md) for complete commands, checks, and limitations.


</section>

<section class="closing">

## Inspect and build on it

The source is hosted here as readable files and a downloadable bundle, with its original attribution and a standalone setup. The [machine-readable manifest](/projects/ink-on-deno/source-manifest.json) lists every file and its SHA-256 hash.

<p class="note">Apache License 2.0; see the included LICENSE and attribution files.</p>


</section>
