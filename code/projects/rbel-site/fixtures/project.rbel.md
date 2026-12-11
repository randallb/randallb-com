[← All projects](/projects)

# RBel

```rbel string bind=site/nav-project id=site-nav
 aria-current="page"
```

```rbel string bind=site/page-head id=site-head
<meta name="description" content="a programming language built for people, ai, and software to work together."><link rel="canonical" href="https://randallb.com/projects/rbel">
<meta property="og:title" content="RBel">
<meta property="og:type" content="website">
<meta property="og:url" content="https://randallb.com/projects/rbel">
<meta property="og:description" content="a programming language built for people, ai, and software to work together.">
<meta property="og:site_name" content="randallb.com">
<meta property="og:image" content="https://randallb.com/assets/rbel-social-card.png?v=2">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="RBel. a programming language built for people, ai, and software to work together.">
<link rel="alternate" type="application/json" title="Project index" href="/projects.json">
```

<p class="intro">a programming language built for people, ai, and software to work together.</p>

These projects fit together: [Coworker Protocol](/projects/coworker-protocol) defines how coworkers coordinate, [Coworker Runtime](/projects/coworker-runtime) executes and records that work, and [RBel](/projects/rbel) brings explanations, executable definitions, and examples together. [Explore the protocol atlas](/coworker-protocol-atlas) · [Try Hello Assistant](/projects/coworker-runtime#hello-assistant).

An RBel document can explain a rule, define it in executable code, and put a runnable example beside it.

[Download RBel for macOS](https://getworkloop.com/download/rbel/mac) · [Build from source](#build-from-source)

<h2 id="try-rbel">Try RBel</h2>

Download RBel for macOS and unzip the file. In Terminal, go to the folder containing the extracted `rbel` executable. You don’t need Nix or a repository checkout.

<a href="/projects/rbel/quickstart.rbel.md" download="quickstart.rbel.md">Download the RBel quickstart document</a> and save it next to the executable.

### Run this in Terminal

<div class="shell-command"><button type="button" hidden>Copy</button><pre><code>./rbel --eval-with quickstart.rbel.md &#x27;(score 5)&#x27;</code></pre></div>

<details><summary>See the example in <code>quickstart.rbel.md</code></summary><pre><code># Add a bonus&#10;&#10;The score includes a two-point bonus.&#10;&#10;&#96;&#96;&#96;rbel code=score&#10;(def score (points)&#10;  (+ points 2))&#10;&#96;&#96;&#96;&#10;&#10;Five points should become seven.&#10;&#10;&#96;&#96;&#96;rbel example=score-check&#10;(score 5)&#10;=&gt; 7&#10;&#96;&#96;&#96;</code></pre></details>

The command should print `7`. Open `quickstart.rbel.md` in a text editor, change `(+ points 2)` to `(+ points 3)`, and save. Run the same Terminal command again. It should print `8`.

<h2 id="build-from-source">Build from source</h2>

These instructions use Git and Nix with flakes enabled. They were verified on Apple silicon macOS.

<div class="shell-command"><button type="button" hidden>Copy</button><pre><code>git clone https://github.com/getworkloop/coworker-protocol.git
cd coworker-protocol
git checkout --detach 9490e3459f549682ba50de9b13bf793f2c9934bc</code></pre></div>

Save the same `quickstart.rbel.md` document at the root of the checkout, then run:

<div class="shell-command"><button type="button" hidden>Copy</button><pre><code>nix develop -c ./coworkers/bin/rbel --eval-with quickstart.rbel.md &#x27;(score 5)&#x27;</code></pre></div>

- [Browse the preview source](https://github.com/getworkloop/coworker-protocol/tree/9490e3459f549682ba50de9b13bf793f2c9934bc)
- [Read the language draft](https://github.com/getworkloop/coworker-protocol/blob/9490e3459f549682ba50de9b13bf793f2c9934bc/areas/rbel/rbel.rbel.md)
- [Read the RBel intent](https://github.com/getworkloop/coworker-protocol/blob/9490e3459f549682ba50de9b13bf793f2c9934bc/areas/rbel/INTENT.md)

Related projects · [Coworker Protocol](/projects/coworker-protocol) · [Coworker Runtime](/projects/coworker-runtime)
