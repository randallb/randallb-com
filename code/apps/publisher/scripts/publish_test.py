"""Validate source isolation and content-change behavior of the Drive publisher."""
import json
import os
import shutil
import subprocess
from pathlib import Path
import tempfile
import unittest
import xml.etree.ElementTree as ET
from publish import build, MAX_SOURCE_BYTES


class PublishTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.source = self.root / 'drive'
        self.source.mkdir()
        (self.source / 'page.html').write_text('first')
        self.manifest = {'version': 1, 'noindex': True,
                         'routes': {'/': {'file': 'page.html', 'content_type': 'text/html'}},
                         'not_found': {'file': 'page.html', 'content_type': 'text/html'}}
        self.write_manifest()
        self.output = self.root / 'build'

    def write_manifest(self):
        (self.source / 'site.json').write_text(json.dumps(self.manifest))

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_rbel_pages_have_distinct_sources_and_generated_assets(self):
        sample = Path(__file__).resolve().parents[3] / 'projects/rbel-site/example.rbel.md'
        first = sample.read_text()
        (self.source / 'one.rbel.md').write_text(first)
        second = first.replace('# Try RBel', '# A different page').replace('square', 'cube').replace('(* x x)', '(* x x x)')
        (self.source / 'two.rbel.md').write_text(second)
        for route, name in [('/one', 'one.rbel.md'), ('/two', 'two.rbel.md')]:
            self.manifest['routes'][route] = {'file': name, 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        result = build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        def asset(route):
            return (self.output / 'assets' / site['routes'][route]['asset'].lstrip('/')).read_bytes()
        html1, html2 = asset('/one').decode(), asset('/two').decode()
        self.assertIn('class="rbel-runner"', html1)
        self.assertIn('class="site-header"', html1)
        self.assertIn('href="/assets/theme.css"', html1)
        self.assertLess(html1.index('/_rbel/layout.css'), html1.index('/assets/theme.css'))
        self.assertIn('aria-label="Main navigation"', html1)
        self.assertIn('/_rbel/layout.css', site['routes'])
        self.assertIn('Try RBel', html1)
        self.assertIn('A different page', html2)
        self.assertNotIn('A different page', html1)
        self.assertIn('(square 7)', html1)
        self.assertIn('(cube 7)', html2)
        self.assertIn('data-rbel-panel="source"', html1)
        self.assertIn('data-rbel-panel="reading"', html1)
        self.assertNotIn('(def site/render', html1)
        source_routes = [r for r in site['routes'] if r.startswith('/_rbel/source/')]
        self.assertEqual(len(source_routes), 2)
        self.assertEqual({asset(r).decode() for r in source_routes}, {first, second})
        self.assertIn('/_rbel/worker.js', site['routes'])
        self.assertIn('/_rbel/repl-worker.js', site['routes'])
        self.assertIn('aria-controls="rbel-tools-menu"', html1)
        self.assertIn('id="rbel-repl"', html1)
        self.assertIn('/_rbel/rbel.wasm', site['routes'])
        self.assertIn('generated:/_rbel/rbel.wasm', result['hashes'])
        self.manifest['routes']['/_rbel/worker.js'] = {'file': 'page.html', 'content_type': 'text/html'}
        self.write_manifest()
        with self.assertRaisesRegex(ValueError, 'reserved'):
            build(self.source, self.output)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_existing_rbel_page_can_keep_its_own_layout(self):
        sample = Path(__file__).resolve().parents[3] / 'projects/rbel-site/example.rbel.md'
        legacy = sample.read_text() + '\n```rbel code id=site-render\n(def site/render (content) (apply append (list "<!doctype html><html><head><title>Legacy</title></head><body>" content "</body></html>")))\n```\n'
        (self.source / 'legacy.rbel.md').write_text(legacy)
        self.manifest['routes']['/legacy'] = {'file': 'legacy.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/legacy']['asset'].lstrip('/')).read_text()
        self.assertIn('<title>Legacy</title>', html)
        self.assertNotIn('class="site-header"', html)
        self.assertIn('data-rbel-panel="source"', html)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_project_page_preserves_metadata_and_long_article(self):
        sample = Path(__file__).resolve().parents[3] / 'projects/rbel-site/fixtures/project.rbel.md'
        text = sample.read_text() + '\n' + ('A long article paragraph. ' * 300) + '\n'
        (self.source / 'project.rbel.md').write_text(text)
        self.manifest['routes']['/projects/rbel'] = {'file': 'project.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/projects/rbel']['asset'].lstrip('/')).read_text()
        self.assertIn('rel="canonical" href="https://randallb.com/projects/rbel"', html)
        self.assertIn('aria-current="page"', html)
        self.assertIn('id="build-from-source"', html)
        self.assertIn('download="quickstart.rbel.md"', html)
        self.assertEqual(html.count('A long article paragraph.'), 300)
        self.assertNotIn('RBEL_CONTENT_', html)
        self.assertNotIn('<p>The score includes', html)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_source_listing_can_use_a_distinct_browser_title(self):
        sample = Path(__file__).resolve().parents[3] / 'projects/rbel-site/fixtures/bel-wasm-source.rbel.md'
        (self.source / 'listing.rbel.md').write_text(sample.read_text())
        self.manifest['routes']['/listing'] = {'file': 'listing.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/listing']['asset'].lstrip('/')).read_text()
        self.assertRegex(html, r'<title>\s*Bel in WebAssembly source\s*· Randall Bennett\s*</title>')
        self.assertIn('<h1>Source files</h1>', html)
        self.assertIn('href="/projects/bel-wasm/source/README.md"', html)
        self.assertNotIn('bind=site/page-title', html)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_document_can_set_the_full_title_and_writing_navigation(self):
        page = '# A page\n\n```rbel string bind=site/page-title id=site-title\nA custom title\n```\n\n```rbel string bind=site/title-suffix id=site-title-suffix\n\n```\n\n```rbel string bind=site/nav-writing id=site-nav\n aria-current="page"\n```\n\n```rbel string bind=site/footer-content id=site-footer\n<a href="/feed">RSS</a>\n```\n'
        (self.source / 'writing.rbel.md').write_text(page)
        self.manifest['routes']['/writing'] = {'file': 'writing.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/writing']['asset'].lstrip('/')).read_text()
        self.assertRegex(html, r'<title>\s*A custom title\s*</title>')
        self.assertRegex(html, r'<a href="/writing"\s+aria-current="page"\s*>Writing</a>')
        self.assertIn('<a href="/feed">RSS</a>', html)
        self.assertNotIn('bind=site/page-title', html)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_page_record_renders_escaped_metadata_and_rejects_invalid_path(self):
        page = '''# Writing

```rbel code id=site-record
(set site/page '((title "Writing & more")
                 (description "Writing <with> care & thought. ```")
                 (path "/writing")
                 (feed "writing")))
```
'''
        source = self.source / 'writing.rbel.md'
        source.write_text(page)
        (self.source / 'without-feed.rbel.md').write_text(page.replace('                 (feed "writing")', ''))
        self.manifest['routes']['/writing'] = {'file': source.name, 'format': 'rbel', 'content_type': 'text/html'}
        self.manifest['routes']['/without-feed'] = {'file': 'without-feed.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/writing']['asset'].lstrip('/')).read_text()
        self.assertRegex(html, r'<title>\s*Writing &amp; more\s*· Randall Bennett\s*</title>')
        self.assertIn('content="Writing &lt;with&gt; care &amp; thought. &#96;&#96;&#96;"', html)
        self.assertIn('rel="canonical" href="https://randallb.com/writing"', html)
        self.assertIn('rel="alternate" href="/feed"', html)
        self.assertNotIn('id=site-record', html)
        plain = (self.output / 'assets' / site['routes']['/without-feed']['asset'].lstrip('/')).read_text()
        self.assertNotIn('rel="alternate"', plain)
        source.write_text(page.replace('/writing', '//example.com'))
        with self.assertRaises(subprocess.CalledProcessError):
            build(self.source, self.output)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_page_record_can_describe_project_alternate_and_social_image(self):
        page = '''# RBel

```rbel code id=site-record
(set site/page '((title "RBel & friends") (description "An <example>")
  (path "/projects/rbel") (alternate "project-index")
  (social-image "/assets/card.png?v=2") (social-image-type "image/png")
  (social-image-width "1200") (social-image-height "630")
  (social-image-alt "RBel & friends")))
```
'''
        source = self.source / 'project.rbel.md'
        source.write_text(page)
        self.manifest['routes']['/project'] = {'file': source.name, 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/project']['asset'].lstrip('/')).read_text()
        self.assertIn('type="application/json" title="Project index" href="/projects.json"', html)
        self.assertIn('property="og:title" content="RBel &amp; friends"', html)
        self.assertIn('property="og:description" content="An &lt;example&gt;"', html)
        self.assertIn('property="og:image" content="https://randallb.com/assets/card.png?v=2"', html)
        self.assertIn('property="og:image:width" content="1200"', html)
        source.write_text(page.replace('(social-image-width "1200")', '(social-image-width "0")'))
        with self.assertRaises(subprocess.CalledProcessError):
            build(self.source, self.output)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_unbound_strings_render_in_order_and_other_blocks_stay_literate(self):
        page = '''# Three views

Literate explanation with a [reference][ref].

[ref]: /explanation

```rbel string
First **bold** paragraph.
```

```rbel string bind=private-copy
Bound copy.
```

```rbel string pending
Not published as content.
```

```rbel type=prose
Explanation inside a prose block.
```

```rbel code
(def example-value () 1)
```

```rbel example
(example-value)
=> 1
```

```rbel type=string
Second [link](/writing).
```
'''
        source = self.source / 'views.rbel.md'
        source.write_text(page)
        self.manifest['routes']['/views'] = {'file': source.name, 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/views']['asset'].lstrip('/')).read_text()
        self.assertIn('data-rbel-view="literate"', html)
        self.assertIn('<details class="rbel-rendered-string rbel-block-disclosure" data-rbel-reading-content open><summary>String</summary><div><p>First <strong>bold</strong> paragraph.</p>', html)
        self.assertIn('<p>Second <a href="/writing">link</a>.</p>', html)
        self.assertLess(html.index('First <strong>'), html.index('Second <a '))
        self.assertEqual(html.count('class="rbel-rendered-string rbel-block-disclosure"'), 2)
        self.assertEqual(html.count('data-rbel-literate-only hidden'), 6)
        self.assertIn('<details class="rbel-prose-block rbel-block-disclosure" data-rbel-literate-only hidden open><summary>Prose</summary><div><h1>Three views</h1>', html)
        self.assertIn('<a href="/explanation">reference</a>', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>Prose</summary>', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>String · Pending</summary><div class="rbel-block-content"><p>Not published as content.</p>', html)
        self.assertIn('<summary>String · private-copy</summary><pre><code', html)
        self.assertNotIn('Bound copy.</p>', html)
        source_route = next(r for r in site['routes'] if r.startswith('/_rbel/source/'))
        self.assertEqual((self.output / 'assets' / site['routes'][source_route]['asset'].lstrip('/')).read_text(), page)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_show_reading_exposes_code_but_not_pending_blocks(self):
        page = '''# Example

```rbel code show=reading
(def square (x) (* x x))
```

```rbel code
(def private-definition () 1)
```

```rbel code show=reading pending
(def inactive-definition () 2)
```

```rbel example show=reading
(square 5)
=>
25
```

```rbel example
(square 6)
=>
36
```

```rbel example show=reading pending
(square 8)
=>
64
```

```rbel example runnable
(square 7)
=>
49
```
'''
        source = self.source / 'example.rbel.md'
        source.write_text(page)
        self.manifest['routes']['/example'] = {'file': source.name, 'format': 'rbel', 'content_type': 'text/html'}
        self.write_manifest()
        build(self.source, self.output)
        site = json.loads((self.output / 'site-content.json').read_text())
        html = (self.output / 'assets' / site['routes']['/example']['asset'].lstrip('/')).read_text()
        self.assertIn('<figure class="rbel-block rbel-block-code"><details class="rbel-block-disclosure" open><summary>Code</summary><pre><code class="language-rbel" data-rbel-kind="code">(def square', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>Code</summary><pre><code class="language-rbel" data-rbel-kind="code">(def private-definition', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>Code · Pending</summary><pre><code class="language-rbel" data-rbel-kind="code">(def inactive-definition', html)
        self.assertIn('<figure class="rbel-block rbel-block-example"><details class="rbel-block-disclosure" open><summary>Example</summary><pre><code class="language-rbel" data-rbel-kind="code">(square 5)', html)
        self.assertIn('(square 5)\n=&gt;\n25', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>Example</summary><pre><code class="language-rbel" data-rbel-kind="code">(square 6)', html)
        self.assertIn('data-rbel-literate-only hidden><details class="rbel-block-disclosure" open><summary>Example · Pending</summary><pre><code class="language-rbel" data-rbel-kind="code">(square 8)', html)
        self.assertIn('class="rbel-runner"', html)
        source_route = next(r for r in site['routes'] if r.startswith('/_rbel/source/'))
        self.assertEqual((self.output / 'assets' / site['routes'][source_route]['asset'].lstrip('/')).read_text(), page)

    @unittest.skipUnless(shutil.which('deno') and (Path(os.environ.get('RBEL_WASM', Path(__file__).resolve().parents[3] / 'projects/rbel-site/rbel.wasm')).is_file()), 'built RBel Wasm required')
    def test_writing_index_and_feed_share_article_records(self):
        index = """```rbel code id=site-writing-list
(set site/writing-list 'writing)
```
"""
        (self.source / 'index.rbel.md').write_text(index)
        self.manifest['routes']['/writing'] = {'file': 'index.rbel.md', 'format': 'rbel', 'content_type': 'text/html'}
        template = '<rss version="2.0"><channel><title>Writing</title><link>https://randallb.com</link><description>Posts</description><item><title>Old placeholder</title></item></channel></rss>'
        (self.source / 'feed.xml').write_text(template)
        self.manifest['routes']['/feed'] = {'file': 'feed.xml', 'format': 'writing-feed', 'content_type': 'application/rss+xml'}
        def article(slug, title, date, body):
            return f"""```rbel code id=site-record
(set site/page '((title "{title}") (description "Description {title}") (path "/p/{slug}") (collection "writing") (date "{date}")))
```
```rbel string
<div class="article-body"><p>{body}</p></div>
```
"""
        for slug, title, date in [('older', 'Older', '2026-01-01T00:00:00Z'), ('newer', 'Newer & More', '2026-02-01T00:00:00Z')]:
            name = slug + '.rbel.md'
            (self.source / name).write_text(article(slug, title, date, title + ' body'))
            self.manifest['routes']['/p/' + slug] = {'file': name, 'format': 'rbel', 'content_type': 'text/html'}
        self.manifest['routes']['/alias'] = self.manifest['routes']['/p/newer']
        self.write_manifest()
        def result():
            build(self.source, self.output)
            site = json.loads((self.output / 'site-content.json').read_text())
            def asset(route): return (self.output / 'assets' / site['routes'][route]['asset'].lstrip('/')).read_text()
            return asset('/writing'), ET.fromstring(asset('/feed'))
        index_html, feed = result()
        self.assertLess(index_html.index('Newer &amp; More'), index_html.index('Older'))
        items = feed.findall('./channel/item')
        self.assertEqual([item.findtext('title') for item in items], ['Newer & More', 'Older'])
        self.assertEqual(items[0].findtext('guid'), 'https://randallb.com/p/newer')
        self.assertIn('Newer & More body', items[0].findtext('{http://purl.org/rss/1.0/modules/content/}encoded'))
        self.assertEqual(items[0].findtext('pubDate'), 'Sun, 01 Feb 2026 00:00:00 GMT')
        (self.source / 'newer.rbel.md').write_text(article('newer', 'Updated', '2026-02-01T00:00:00Z', 'Revised body').replace('```rbel string\n<div class="article-body"><p>Revised body</p></div>', '```rbel string id=article-body\nRevised **body**'))
        index_html, feed = result()
        self.assertIn('Updated', index_html)
        self.assertEqual(feed.findtext('./channel/item/title'), 'Updated')
        self.assertIn('Revised <strong>body</strong>', feed.findtext('./channel/item/{http://purl.org/rss/1.0/modules/content/}encoded'))
        (self.source / 'newer.rbel.md').write_text(article('newer', 'Updated', 'invalid', 'body'))
        with self.assertRaises(subprocess.CalledProcessError):
            result()

    def test_drive_edit_changes_build_and_revision_without_code_change(self):
        first = build(self.source, self.output)
        (self.source / 'page.html').write_text('second')
        second = build(self.source, self.output)
        self.assertNotEqual(first['revision'], second['revision'])
        content = json.loads((self.output / 'site-content.json').read_text())
        self.assertEqual((self.output / 'assets' / content['routes']['/']['asset'].lstrip('/')).read_bytes(), b'second')
        (self.source / 'private.txt').write_text('unpublished')
        self.assertEqual(build(self.source, self.output)['revision'], second['revision'])

    def test_analytics_preserved_in_html_only_and_changes_revision(self):
        (self.source / 'page.html').write_text('<html><head></head><body>hello</body></html>')
        plain = build(self.source, self.output)
        self.manifest['posthog'] = {'host': 'https://example.com', 'project_token': 'phc_test'}
        (self.source / 'file.txt').write_text('raw source')
        self.manifest['routes']['/raw'] = {'file': 'file.txt', 'content_type': 'text/plain'}
        self.write_manifest()
        tracked = build(self.source, self.output)
        self.assertNotEqual(plain['revision'], tracked['revision'])
        site = json.loads((self.output / 'site-content.json').read_text())
        def content(route):
            return (self.output / 'assets' / site['routes'][route]['asset'].lstrip('/')).read_text()
        html = content('/')
        self.assertEqual(html.count('data-randallb-posthog'), 1)
        self.assertIn('posthog.init("phc_test"', html)
        self.assertIn('https://example.com', html)
        self.assertIn('maskAllInputs: true', html)
        self.assertEqual(content('/raw'), 'raw source')
        self.manifest['posthog']['host'] = 'http://example.com'
        self.write_manifest()
        with self.assertRaises(ValueError):
            build(self.source, self.output)

    def test_escape_and_missing_files_fail_before_build_output(self):
        outside = self.root / 'private.txt'
        outside.write_text('private')
        (self.source / 'link.txt').symlink_to(outside)
        for path in ['../private.txt', 'link.txt', 'missing.txt']:
            self.manifest['routes']['/']['file'] = path
            self.write_manifest()
            with self.assertRaises((ValueError, FileNotFoundError)):
                build(self.source, self.output)
            self.assertFalse(self.output.exists())

    def test_route_validation_and_binary_assets(self):
        for route in ['/../secret', '//other.test/path', '/p?x=1', '/%2e%2e/secret']:
            self.manifest['routes'][route] = self.manifest['not_found']
            self.write_manifest()
            with self.assertRaises(ValueError):
                build(self.source, self.output)
            del self.manifest['routes'][route]
        (self.source / 'asset.bin').write_bytes(bytes([0, 255, 128]))
        self.manifest['routes']['/asset'] = {'file': 'asset.bin', 'content_type': 'application/octet-stream'}
        self.write_manifest()
        build(self.source, self.output)
        content = json.loads((self.output / 'site-content.json').read_text())
        self.assertEqual((self.output / 'assets' / content['routes']['/asset']['asset'].lstrip('/')).read_bytes(), bytes([0, 255, 128]))

    def test_large_site_and_exact_limit(self):
        # Repeated routes count a file once; a >4 MB asset is stored outside code.
        data = b'x' * 5_000_000
        (self.source / 'page.html').write_bytes(data)
        receipt = build(self.source, self.output)
        self.assertGreater(receipt['source_bytes'], 4_000_000)
        self.assertLess((self.output / 'site-content.json').stat().st_size, 2000)
        from unittest.mock import patch
        with patch('publish.MAX_SOURCE_BYTES', receipt['source_bytes']):
            build(self.source, self.output)
        with patch('publish.MAX_SOURCE_BYTES', receipt['source_bytes'] - 1):
            with self.assertRaisesRegex(ValueError, '100 MB'):
                build(self.source, self.output)

    def test_rebuild_removes_old_assets_and_keeps_indexing_scoped(self):
        build(self.source, self.output)
        (self.source / 'page.html').write_text('replacement')
        self.manifest['routes']['/']['noindex'] = False
        self.write_manifest()
        build(self.source, self.output)
        self.assertEqual(len(list((self.output / 'assets').iterdir())), 1)
        site = json.loads((self.output / 'site-content.json').read_text())
        self.assertFalse(site['routes']['/']['noindex'])
        self.assertTrue(site['not_found']['noindex'])


if __name__ == '__main__':
    unittest.main()
