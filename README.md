# datatrends.tech

Source of https://datatrends.tech. Netlify publishes the `site/` folder as it is (no build step on Netlify).

- `src/`: page sources (`*.src.html`) and `build.py`, which writes the main pages into `site/`.
- `guides-src/`: guides (`guides/<slug>.html`) and `build_guides.py`, which writes `site/guides/` and updates `sitemap.xml` and `llms.txt`.
- `./build.sh` rebuilds everything. Commit `site/` with the sources.
