#!/bin/sh
# Build the bridge from the source revision validated for this preview.
set -eu
repo=${1:?Usage: build-wasm.sh CWP_CHECKOUT OUTPUT}
output=${2:?Usage: build-wasm.sh CWP_CHECKOUT OUTPUT}
expected=15d146981edd71e0bec0f6f1aabb36dad20036be
actual=$(git -C "$repo" rev-parse HEAD)
[ "$actual" = "$expected" ] || { echo "Expected CWP $expected, found $actual" >&2; exit 1; }
[ -z "$(git -C "$repo" status --porcelain -- areas/rbel coworkers/rbel-bootstrap)" ] || { echo 'RBel source has uncommitted changes' >&2; exit 1; }
case "$output" in /*) ;; *) echo 'Output must be an absolute path' >&2; exit 1;; esac
cd "$repo"
nix develop --command sh coworkers/rbel-bootstrap/build.sh "$output" --target wasm32-wasip1 --cfg rbel_wasm_embed \
  -C link-arg=--export=rbel_alloc -C link-arg=--export=rbel_free \
  -C link-arg=--export=rbel_eval -C link-arg=--export=rbel_eval_documents \
  -C link-arg=--export=rbel_eval_documents_text
shasum -a 256 "$output"
