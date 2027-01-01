#!/bin/sh
# Rebuild the whole site into site/ (Cloudflare Pages publishes site/ as is; no build step there).
set -e
cd "$(dirname "$0")/src" && python3 build.py
cd .. && python3 guides-src/build_guides.py src site
python3 tools/build_receptionist_docs.py
