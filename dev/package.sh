#!/bin/sh
# Builds store/stillwater-<version>.zip with only the files the manifest and popup use.
set -e
cd "$(dirname "$0")/.."
version=$(sed -n 's/.*"version": "\(.*\)".*/\1/p' manifest.json)
out="store/stillwater-$version.zip"
[ ! -e "$out" ] || rm "$out"
zip -qX "$out" manifest.json popup.html popup.js winter.css LICENSE icons/icon-*.png \
  $(python3 -c "import json; print(*[f for s in json.load(open('manifest.json'))['content_scripts'] for f in s['js']])")
unzip -l "$out"
