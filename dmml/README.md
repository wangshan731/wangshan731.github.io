# Applied Machine Learning in Business Analytics: course website

A static course website for business-school undergraduates. Every module pairs one ML technique
with a business case and has six parts: **Learn**, **Case**, **Data**, **Lab** (Python that runs in the
browser via [Pyodide](https://pyodide.org)), **Practice**, and **Materials** (notebook, data and slides
to download for offline work).

## Chinese version (中文版)

`zh/` holds a Chinese copy of every page; the **中文 / English** button in the menu switches between the
two. Lab code is shared: `content/<slug>/lab.zh.py` holds only the Chinese text cells (same number and
order as in `lab.py`), and `slides.zh.md` the Chinese slides. The build writes `modules/<slug>/cells.zh.js`
and `downloads/zh/`. Competition settings for both languages live in `competition/config.js`.
Chart labels stay in English because in-browser Python has no Chinese font.

## Knowledge graph (知识图谱)

`zh/knowledge-graph.html` shows the course knowledge graph (Chinese). Its content lives in
`assets/js/data/knowledge-graph.zh.js` (`nodes`, `edges` as source -> target with a relation, `types`);
edit that file to change the graph. `assets/js/kg.js` computes the layout, so nodes need no coordinates.
Links from case nodes to site pages are in the `LINKS` table at the top of `kg.js`.
`knowledge-graph.html` (English) points to the Chinese page.

## Student feedback (课程反馈)

`feedback/index.html` and `zh/feedback/index.html` send responses to Formspree. Create a free form at
formspree.io, then paste its form ID (or the whole `https://formspree.io/f/...` endpoint) into
`feedback/config.js`. Until then the page shows "not open yet". Each module page's footer links to the form
with that module preselected (`?about=<slug>`). Responses arrive by email and in the Formspree dashboard.

## View the site

- **Quickest:** double-click `index.html`. Everything works from disk; the in-browser Python needs
  internet the first time (it downloads Pyodide from the jsDelivr CDN).
- **Local web server (closest to the real thing):** double-click `start_site.bat`, or run
  `python -m http.server 8000` in this folder and open http://localhost:8000.
- **Publish for students:** upload the whole folder (except `content/` and `tools/` if you like) to any
  static host: GitHub Pages, Netlify, or your university's web space / LMS. No server code is needed.

## Folder structure

```
index.html, datasets.html, downloads.html, setup.html   site pages
modules/<slug>/index.html     module page (hand-written: Learn, Case, Data, Practice text)
modules/<slug>/cells.js       GENERATED lab cells for the page
assets/css/style.css          styles
assets/js/site.js             header/menu, data previews; module list for the menu
assets/js/runner.js           in-browser Python lab runner (Pyodide version pinned here)
assets/js/data/*.js           GENERATED: each CSV embedded so the site works from disk
content/<slug>/lab.py         SOURCE of the lab: Python with "# %%" cells (also runs as a script)
content/<slug>/slides.md      SOURCE of the slides ("## Heading", "- bullet", "> speaker note")
content/<slug>/module.json    module number, title, datasets
data/*.csv                    datasets: synthetic ones are GENERATED; stevens, quality_of_care,
                              toyota_corolla are published teaching datasets (see datasets.html)
downloads/                    GENERATED notebooks, slides, zips
tools/generate_datasets.py    recipes for the synthetic datasets
tools/build_materials.py      builds cells.js, notebooks, slides, zips from content/ and data/
```

## Editing workflow

```
pip install -r requirements.txt
python tools/generate_datasets.py   # only if you change a dataset recipe
python tools/build_materials.py     # after editing anything in content/ or data/
```

The lab code lives in one place (`content/<slug>/lab.py`); the build turns it into both the web lab
and the downloadable notebook, so they never drift apart. You can test a lab with
`cd data && python ../content/<slug>/lab.py`.

## Adding a module

1. Copy `content/01-regression-marketing/` to `content/03-<topic>/`, edit `module.json`, `lab.py`, `slides.md`.
2. Add a dataset recipe to `tools/generate_datasets.py` (or drop a CSV into `data/`) and list it in `module.json`.
3. Copy `modules/01-regression-marketing/index.html` to `modules/03-<topic>/index.html` and rewrite
   the Learn, Case, Data, Practice and Materials text (remove the module-specific widget script).
4. Add the module to `COURSE_MODULES` in `assets/js/site.js`, and add cards to `index.html`,
   `datasets.html` and `downloads.html`.
5. Run `python tools/build_materials.py`.

## Modules

1 Linear regression (marketing) · 2 Classification (churn) · 3 Trees and ensembles (Supreme Court) ·
4 SVM (healthcare quality) · 5 Clustering (movies) · 6 Neural networks (used-car prices).
Modules 3 to 6 are adapted from course notebooks by Shan Wang.

Planned: deep learning (CNN/RNN, offline) · time series forecasting · text analytics · responsible ML.
