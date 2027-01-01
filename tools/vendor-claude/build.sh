#!/bin/sh
# Bundles the official Claude SDK into one file, because Cloudflare Pages does not install
# npm packages for this project (it has no build command). Run after changing the version here.
set -e
cd "$(dirname "$0")"
npm ci --ignore-scripts
npx --yes esbuild@0.25.12 entry.js --bundle --format=esm --platform=browser --conditions=worker,workerd,browser --external:node:* --minify-syntax --minify-whitespace --legal-comments=eof --outfile=../../lib/vendor/anthropic.js
