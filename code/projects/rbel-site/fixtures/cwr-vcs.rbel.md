<p class="eyebrow"><a href="/projects">Projects</a></p>

# CWR VCS

```rbel string bind=site/nav-project id=site-nav
 aria-current="page"
```

```rbel string bind=site/page-head id=site-head
<meta name="description" content="An experimental version-control workflow for humans and AI coworkers, exploring signed proposals, review, CI, and integration."><link rel="canonical" href="https://randallb.com/projects/cwr-vcs"><link rel="alternate" type="application/json" title="Project index" href="/projects.json">
```

<p class="intro">An experimental version-control workflow for humans and AI coworkers, exploring signed proposals, review, CI, and integration.</p>

<p class="project-status">Experiment</p>

<p class="project-links"><a href="/projects/cwr-vcs/source">Browse source</a><a href="/projects/cwr-vcs/downloads/2aabe143b8a1-89c79cc6d877.zip">Download source ZIP</a><a href="/projects/cwr-vcs/source/README.md">Read the README</a></p>

<section class="section">

## What you can explore

A local demonstration using Hyperdrive. The current CI check detects empty files and conflict markers. Peer replication, process isolation, interrupted integration recovery, and untrusted-path handling remain unverified.

## Follow a change through the workflow

<ol class="workflow"><li><strong>Propose.</strong> Alice and Bob work from the same parent and submit signed changes.</li><li><strong>Review.</strong> A reviewer approves a proposal or requests a revision.</li><li><strong>Check.</strong> A separate CI actor checks the exact proposal and signs its result.</li><li><strong>Integrate.</strong> Approved, passing changes are accepted; overlapping changes produce a conflict.</li></ol>

Run the walkthrough locally, then open `http://127.0.0.1:8765`. This site publishes the source; it does not operate the demo as a public source-control service.


</section>

<section class="section">

## Run it locally

<p class="note">Requires Node 24+. Commands run from the extracted bundle’s root.</p>

```text
cd experiments/cwr-source
npm ci
npm test
npm run web
```

See the [README](/projects/cwr-vcs/source/README.md) for complete commands, checks, and limitations.


</section>

<section class="closing">

## Inspect and build on it

The source is hosted here as readable files and a downloadable bundle, with its original attribution and a standalone setup. The [machine-readable manifest](/projects/cwr-vcs/source-manifest.json) lists every file and its SHA-256 hash.

<p class="note">Apache License 2.0; see the included LICENSE and attribution files.</p>


</section>
