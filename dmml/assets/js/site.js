/* Shared page chrome and helpers. Each page sets <body data-root="…"> to the
 * relative path of the site root ("" on the home page, "../../" in a module). */
(function () {
  "use strict";
  const root = document.body.dataset.root || "";

  const lang = document.body.dataset.lang === "zh" ? "zh" : "en";
  const ZH = lang === "zh";
  const base = ZH ? root + "zh/" : root; // where this language's pages live

  // Add a new module here (and in content/) to list it in the menu.
  window.COURSE_MODULES = [
    { slug: "01-regression-marketing", n: 1, title: "Linear Regression for Marketing Decisions", zh: "线性回归与营销决策" },
    { slug: "02-classification-churn", n: 2, title: "Classification for Customer Churn", zh: "分类模型与客户流失" },
    { slug: "03-trees-supreme-court", n: 3, title: "Decision Trees and Ensembles for Legal Analytics", zh: "决策树与集成学习：法律分析" },
    { slug: "04-svm-quality-of-care", n: 4, title: "Support Vector Machines for Healthcare Quality", zh: "支持向量机与医疗质量" },
    { slug: "05-clustering-movies", n: 5, title: "Clustering for Movie Recommendations", zh: "聚类分析与电影推荐" },
    { slug: "06-neural-networks-car-prices", n: 6, title: "Neural Networks for Used-Car Pricing", zh: "神经网络与二手车定价" },
  ];

  const T = ZH
    ? { home: "首页", modules: "课程模块", kg: "知识图谱", practice: "AI商业实践", feedback: "课程反馈", competition: "课程竞赛", datasets: "数据集", downloads: "资料下载", setup: "离线练习",
        brand: "数据挖掘与机器学习", switchTo: "English",
        footer: "数据挖掘与机器学习（BS359） · 数据集仅供教学使用，来源见“数据集”页面。" }
    : { home: "Home", modules: "Modules", practice: "AI in Business", feedback: "Feedback", competition: "Competition", datasets: "Datasets", downloads: "Downloads", setup: "Offline setup",
        brand: "Data Mining and Machine Learning", switchTo: "中文",
        footer: "Data Mining and Machine Learning (BS359) · Datasets are for teaching use; see the Datasets page for sources." };

  // The same page in the other language: English pages live at the site root, Chinese ones under zh/.
  function otherLanguageUrl() {
    const siteRoot = new URL(root || "./", location.href).href;
    let rel = location.href.split("#")[0].split("?")[0].slice(siteRoot.length) || "index.html";
    if (rel.endsWith("/")) rel += "index.html";
    return siteRoot + (ZH ? rel.replace(/^zh\//, "") : "zh/" + rel);
  }

  function header() {
    const norm = (path) => path.replace(/index\.html$/, "");
    const here = norm(location.pathname);
    const link = (href, label) => {
      const active = norm(new URL(base + href, location.href).pathname) === here ? ' aria-current="page"' : "";
      return `<a href="${base}${href}"${active}>${label}</a>`;
    };
    const mods = window.COURSE_MODULES
      .map((m) => `<a href="${base}modules/${m.slug}/index.html">${m.n}. ${ZH ? m.zh : m.title}</a>`).join("");
    const el = document.createElement("header");
    el.className = "site-header";
    el.innerHTML = `
      <div class="wrap">
        <a class="brand" href="${base}index.html"><span class="mark">ML</span> ${T.brand}</a>
        <nav>
          ${link("index.html", T.home)}
          <details class="menu"><summary>${T.modules}</summary><div class="menu-list">${mods}</div></details>
          ${ZH ? link("knowledge-graph.html", T.kg) : ""}
          ${link("practice/index.html", T.practice)}
          ${link("competition/index.html", T.competition)}
          ${link("datasets.html", T.datasets)}
          ${link("downloads.html", T.downloads)}
          ${link("setup.html", T.setup)}
          ${link("feedback/index.html", T.feedback)}
          <a class="lang-switch" href="${otherLanguageUrl()}" lang="${ZH ? "en" : "zh"}">${T.switchTo}</a>
        </nav>
      </div>`;
    document.body.prepend(el);
    const foot = document.createElement("footer");
    foot.className = "site-footer";
    // Feedback link; on a module page it preselects that module.
    const mod = location.pathname.match(/modules\/([^/]+)\//);
    const kgPage = /knowledge-graph\.html$/.test(location.pathname);
    const about = mod ? "?about=" + mod[1] : kgPage ? "?about=knowledge-graph" : /\/competition\//.test(location.pathname) ? "?about=competition" : "";
    const fb = `<a href="${base}feedback/index.html${about}">${ZH ? "提交反馈" : "Send feedback"}</a>`;
    foot.innerHTML = `<div class="wrap">${T.footer} · ${fb}</div>`;
    document.body.appendChild(foot);
  }

  function parseCsv(text) {
    const rows = text.trim().split(/\r?\n/).map((r) => r.split(","));
    return { head: rows[0], body: rows.slice(1) };
  }

  // <div class="data-preview" data-file="x.csv" data-rows="8"></div>
  function previews() {
    document.querySelectorAll(".data-preview").forEach((el) => {
      const csv = window.COURSE_DATA && window.COURSE_DATA[el.dataset.file];
      if (!csv) { el.textContent = ZH ? "无法预览数据。" : "Data preview unavailable."; return; }
      const { head, body } = parseCsv(csv);
      const n = +el.dataset.rows || 8;
      el.innerHTML = `<div class="table-scroll"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead>
        <tbody>${body.slice(0, n).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>
        <p class="muted small">${ZH ? `显示 ${Math.min(n, body.length)} / ${body.length.toLocaleString()} 行 · ${head.length} 列` : `Showing ${Math.min(n, body.length)} of ${body.length.toLocaleString()} rows · ${head.length} columns`}</p>`;
    });
  }

  // Highlight the in-page section tab that is on screen.
  function sectionTabs() {
    const tabs = document.querySelectorAll(".section-tabs a");
    if (!tabs.length || !("IntersectionObserver" in window)) return;
    const byId = {};
    tabs.forEach((a) => (byId[a.getAttribute("href").slice(1)] = a));
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting && byId[e.target.id]) {
          tabs.forEach((a) => a.classList.remove("active"));
          byId[e.target.id].classList.add("active");
        }
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    Object.keys(byId).forEach((id) => { const s = document.getElementById(id); if (s) obs.observe(s); });
  }

  document.addEventListener("DOMContentLoaded", () => { header(); previews(); sectionTabs(); });
})();
