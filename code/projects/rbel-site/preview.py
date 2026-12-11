#!/usr/bin/env python3
"""Stage the mapped Drive snapshot plus a generated RBel page, then preview it."""
import argparse
import importlib.util
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

HERE = Path(__file__).resolve().parent
PUBLISHER = HERE.parents[1] / 'apps/publisher'
parser = argparse.ArgumentParser()
parser.add_argument('--source', required=True, type=Path)
parser.add_argument('--wasm', required=True, type=Path)
parser.add_argument('--page', type=Path, default=HERE / 'example.rbel.md')
parser.add_argument('--route', default='/try-rbel')
parser.add_argument('--port', default='8000')
args = parser.parse_args()
source = args.source.resolve(strict=True)
expected_wasm = '4c41c9209f977d3674ba514568ce6d079f37987d7c0720d7c0afdef20dcb8ae5'
actual_wasm = hashlib.sha256(args.wasm.read_bytes()).hexdigest()
if actual_wasm != expected_wasm:
    raise ValueError(f'Unexpected Wasm digest: {actual_wasm}; use the pinned artifact')
manifest = json.loads((source / 'site.json').read_text())
# Avoid sending preview visits to the production analytics account.
manifest.pop('posthog', None)
with tempfile.TemporaryDirectory(prefix='rbel-site-preview-') as temp:
    root = Path(temp)
    stage = root / 'source'
    stage.mkdir()
    for row in [*manifest['routes'].values(), manifest['not_found']]:
        name = row['file']
        path = (source / name).resolve(strict=True)
        if not path.is_relative_to(source) or not path.is_file() or Path(name).is_absolute():
            raise ValueError(f'Invalid mapped source: {name}')
        dest = stage / name
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(path, dest)
    if any(x.startswith('/_rbel/') for x in manifest['routes']):
        raise ValueError('Preview routes already exist')
    if not args.route.startswith('/') or args.route.startswith('/_rbel/'):
        raise ValueError('Invalid preview route')
    existing = manifest['routes'].get(args.route)
    page_name = existing['file'] if existing and existing.get('format') == 'rbel' else 'pages/rbel-preview.rbel.md'
    page = stage / page_name
    page.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(args.page, page)
    manifest['routes'][args.route] = {'file': page_name, 'format': 'rbel', 'content_type': 'text/html; charset=utf-8', 'noindex': True}
    os.environ['RBEL_WASM'] = str(args.wasm.resolve())
    (stage / 'site.json').write_text(json.dumps(manifest))
    spec = importlib.util.spec_from_file_location('publisher', PUBLISHER / 'scripts/publish.py')
    publisher = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(publisher)
    output = root / 'build'
    publisher.build(stage, output)
    print(f'Preview: http://127.0.0.1:{args.port}{args.route}', flush=True)
    subprocess.run(['deno', 'run', '--allow-read', '--allow-net=127.0.0.1', str(HERE / 'preview.ts'), str(output), args.port], check=True, cwd=HERE)
