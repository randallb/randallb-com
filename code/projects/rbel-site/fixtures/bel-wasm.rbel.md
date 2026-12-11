<p class="eyebrow"><a href="/projects">Projects</a></p>

# Bel in WebAssembly

```rbel string bind=site/nav-project id=site-nav
 aria-current="page"
```

```rbel string bind=site/page-head id=site-head
<meta name="description" content="A Rust-hosted Bel bootstrap and a compiler written in Bel that produces standalone WebAssembly modules."><link rel="canonical" href="https://randallb.com/projects/bel-wasm"><link rel="alternate" type="application/json" title="Project index" href="/projects.json">
```

<p class="intro">A Rust-hosted Bel bootstrap and a compiler written in Bel that produces standalone WebAssembly modules.</p>

<p class="project-status">Experiment</p>

<p class="project-links"><a href="/projects/bel-wasm/source">Browse source</a><a href="/projects/bel-wasm/downloads/2aabe143b8a1-81a82491e552.zip">Download source ZIP</a><a href="/projects/bel-wasm/source/README.md">Read the README</a></p>

<section class="section">

## What you can explore

Explore the interpreter, a small boolean compiler, recursive list functions, and an expression emitter. The compiler supports documented subsets of Bel; the host is not a complete Bel implementation.

The compiler makes its compilation decisions in Bel. A small Rust host provides the bootstrap, and WABT assembles the generated WebAssembly text. Generated modules run through standard WebAssembly APIs.


</section>

<section class="section">

## Run it locally

<p class="note">Requires Rust 1.95.0, Python 3, Node/npm. Commands run from the extracted bundle’s root.</p>

```text
cargo build --locked -p bel-rust-repl --bins
cargo run --locked -p bel-rust-repl
```

See the [README](/projects/bel-wasm/source/README.md) for complete commands, checks, and limitations.


</section>

<section class="closing">

## Inspect and build on it

The source is hosted here as readable files and a downloadable bundle, with its original attribution and a standalone setup. The [machine-readable manifest](/projects/bel-wasm/source-manifest.json) lists every file and its SHA-256 hash.

<p class="note">Apache License 2.0; see the included LICENSE and attribution files.</p>


</section>
