/* Course knowledge graph viewer.
 * Reads window.KNOWLEDGE_GRAPH ({nodes, edges, types}) and draws it as swimlanes:
 * course -> chapters -> sections -> concept rows, then cases/projects, methods/resources,
 * competencies/assessment. Only the hierarchy is drawn by default; the other relations
 * appear when a node is hovered or selected (or with "show all relations").
 * Pan/zoom with mouse, touch (pinch) or keyboard; search, type filters, outline view, PNG export. */
(function () {
  "use strict";
  const D = window.KNOWLEDGE_GRAPH;
  const app = document.getElementById("kg-app");
  if (!D || !app) return;

  const root = document.body.dataset.root || "";
  const base = root + "zh/";
  const NS = "http://www.w3.org/2000/svg";

  // Relation colours (deeper than the original so highlighted links stay readable).
  const REL = {
    "包含": "#8796a8", "先修": "#2f7fb5", "支撑": "#cf7a2c", "衔接": "#4f9a66",
    "达成": "#7a62c2", "评价": "#7d8792", "融合": "#b4528a",
  };
  const REL_HELP = {
    "包含": "上级内容包含下级内容", "先修": "先学 A 再学 B", "支撑": "A 为 B 提供方法、数据或练习",
    "衔接": "与其他课程衔接", "达成": "A 帮助达成能力目标 B", "评价": "考核如何评价课程", "融合": "AI+交叉模块融入的知识点",
  };
  // How a relation reads from the selected node's point of view.
  const OUT_LABEL = { "包含": "包含", "先修": "后续知识（以它为先修）", "支撑": "支撑", "衔接": "衔接课程", "达成": "达成的能力", "评价": "评价环节", "融合": "融合的知识点" };
  const IN_LABEL = { "包含": "所属", "先修": "先修知识", "支撑": "由以下内容支撑", "衔接": "衔接自", "达成": "由以下内容达成", "评价": "评价对象", "融合": "相关交叉模块" };

  // Pages on this site that a node corresponds to.
  const LINKS = {
    x1: ["modules/01-regression-marketing/index.html", "打开模块 1"],
    x2: ["modules/02-classification-churn/index.html", "打开模块 2"],
    x3: ["modules/03-trees-supreme-court/index.html", "打开模块 3"],
    x4: ["modules/04-svm-quality-of-care/index.html", "打开模块 4"],
    x5: ["modules/05-clustering-movies/index.html", "打开模块 5"],
    x7: ["modules/06-neural-networks-car-prices/index.html", "打开模块 6"],
    x6: ["competition/index.html", "打开竞赛页"],
    t8: ["competition/index.html", "打开竞赛页"],
    r3: ["competition/index.html", "打开竞赛页"],
    r1: ["downloads.html", "打开资料下载页"],
    r2: ["datasets.html", "打开数据集页"],
    t6: ["setup.html", "查看运行与离线配置"],
    t7: ["index.html", "回到课程首页"],
    p1: ["practice/index.html", "查看项目介绍与指导书"],
    p2: ["practice/index.html", "查看项目介绍与指导书"],
    p3: ["practice/index.html", "查看项目介绍与指导书"],
    p4: ["practice/index.html", "查看项目介绍与指导书"],
    p5: ["practice/index.html", "查看项目介绍与指导书"],
    s60: ["practice/index.html", "打开 AI商业分析实践页面"],
  };

  // ---------- data ----------
  const nodes = D.nodes.map((n) => Object.assign({}, n, { out: [], inn: [] }));
  const byId = {};
  nodes.forEach((n) => (byId[n.id] = n));
  const edges = D.edges.filter((e) => byId[e.s] && byId[e.t]).map((e, i) => ({ i, r: e.r, S: byId[e.s], T: byId[e.t] }));
  edges.forEach((e) => { e.S.out.push(e); e.T.inn.push(e); });
  const typeLabel = (t) => (D.types[t] ? D.types[t].label : t);
  const typeColor = (t) => (D.types[t] ? D.types[t].color : "#888");
  const children = (n, type) => n.out.filter((e) => e.r === "包含" && (!type || e.T.type === type)).map((e) => e.T);

  // ---------- measuring ----------
  const FONT = getComputedStyle(document.body).fontFamily;
  const ctx = document.createElement("canvas").getContext("2d");
  const textW = (s, size, weight) => { ctx.font = `${weight} ${size}px ${FONT}`; return ctx.measureText(s).width; };

  const LOOK = {
    course: { size: 15, weight: 700, h: 54, fill: "#12324f", stroke: "#12324f", ink: "#fff" },
    chapter: { size: 14, weight: 700, h: 34, fill: "#1d5b86", stroke: "#1d5b86", ink: "#fff" },
    section: { size: 13, weight: 600, h: 28, fill: "#e4eef6", stroke: "#4a90b8", ink: "#163a56" },
    concept: { size: 12.5, weight: 400, h: 26, fill: "#fdf1e4", stroke: "#d98c3f", ink: "#5a3410", pill: true },
  };
  const lookOf = (n) => LOOK[n.type] || { size: 12.5, weight: 500, h: 28, fill: "#fff", stroke: typeColor(n.type), ink: "#1d2433", stripe: true };

  nodes.forEach((n) => {
    const L = lookOf(n);
    n.L = L;
    if (n.type === "course") {
      const m = n.name.match(/^(.*?)（(.*)）$/);
      n.lines = [m ? m[1] : n.name, (m ? m[2] + " · " : "") + (n.tag || "")];
      n.w = Math.max(textW(n.lines[0], L.size, L.weight), textW(n.lines[1], 12, 400)) + 32;
    } else {
      n.lines = [n.name];
      n.w = textW(n.name, L.size, L.weight) + (L.stripe ? 30 : 22);
    }
    n.h = L.h;
  });

  // ---------- layout ----------
  const ROW = 40, CH_GAP = 18, PILL_GAP = 8, COL_GAP = 64, SIDE_ROW = 38, SUB_GAP = 34;
  const course = nodes.find((n) => n.type === "course");
  const chapters = children(course, "chapter");
  const COLS = [
    { title: "课程与先修", groups: [["ext", "先修与关联课程"], ["course", "课程"]] },
    { title: "章", groups: [["chapter"]] },
    { title: "节", groups: [["section"]] },
    { title: "知识点", groups: [["concept"]] },
    { title: "案例与项目", groups: [["xmod"], ["case"], ["proj"]] },
    { title: "方法与资源", groups: [["tool"], ["res"]] },
    { title: "能力与考核", groups: [["comp"], ["assess"]] },
  ];
  const colOf = {};
  COLS.forEach((c, i) => c.groups.forEach((g) => (colOf[g[0]] = i)));
  nodes.forEach((n) => (n.col = colOf[n.type] !== undefined ? colOf[n.type] : COLS.length - 1));
  const subLabels = []; // small group headings drawn inside lanes

  // Tree rows: one row per section; its concepts sit in that row as pills.
  let y = 0;
  const sectionRows = [];
  chapters.forEach((ch, ci) => {
    if (ci) y += CH_GAP;
    const secs = children(ch, "section");
    secs.forEach((s) => { s.y = y; sectionRows.push(s); y += ROW; });
    ch.y = secs.length ? (secs[0].y + secs[secs.length - 1].y) / 2 : y;
  });
  const treeBottom = y - ROW;
  course.y = (chapters[0].y + chapters[chapters.length - 1].y) / 2;

  // Column widths.
  const colW = COLS.map(() => 0);
  sectionRows.forEach((s) => {
    const w = children(s, "concept").reduce((a, c) => a + c.w + PILL_GAP, -PILL_GAP);
    colW[3] = Math.max(colW[3], w);
  });
  nodes.forEach((n) => { if (n.col !== 3) colW[n.col] = Math.max(colW[n.col], n.w); });
  let cx = 0;
  COLS.forEach((c, i) => { c.x = cx; c.w = colW[i]; cx += colW[i] + COL_GAP + (i === 2 ? 16 : 0); });
  nodes.forEach((n) => { if (n.col !== 3) n.x = COLS[n.col].x; });
  sectionRows.forEach((s) => {
    let px = COLS[3].x;
    children(s, "concept").forEach((c) => { c.x = px; c.y = s.y; px += c.w + PILL_GAP; });
  });

  // Course column: prerequisite course above the course, related courses below.
  const exts = nodes.filter((n) => n.type === "ext");
  const pre = exts.filter((n) => n.tag === "先修"), rel = exts.filter((n) => n.tag !== "先修");
  pre.forEach((n, i) => (n.y = course.y - 96 - (pre.length - 1 - i) * SIDE_ROW));
  rel.forEach((n, i) => (n.y = course.y + 96 + i * SIDE_ROW));
  if (pre.length) subLabels.push({ x: course.x, y: pre[0].y - 26, text: "先修课程" });
  if (rel.length) subLabels.push({ x: course.x, y: rel[0].y - 26, text: "关联课程" });
  nodes.forEach((n) => { if (n.y !== undefined) n.placed = true; });

  // Side lanes: order each group by where its neighbours sit, then keep a minimum spacing.
  function bary(n) {
    const ys = n.out.map((e) => e.T).concat(n.inn.map((e) => e.S)).filter((m) => m.placed).map((m) => m.y);
    return ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length : NaN;
  }
  function orderGroup(list) {
    list.forEach((n) => (n.b = bary(n)));
    const inGroup = new Set(list);
    const kids = new Set(list.filter((n) => n.inn.some((e) => e.r === "包含" && inGroup.has(e.S))));
    const tops = list.filter((n) => !kids.has(n));
    const key = (n) => (isNaN(n.b) ? 1e9 : n.b);
    tops.sort((a, b) => key(a) - key(b));
    const out = [];
    tops.forEach((t) => { out.push(t); children(t).filter((c) => kids.has(c)).sort((a, b) => key(a) - key(b)).forEach((c) => out.push(c)); });
    return out;
  }
  const HEAD = 24; // room for a group heading above its first node
  for (let ci = 4; ci < COLS.length; ci++) {
    const items = []; // {n, gap, head}
    COLS[ci].groups.forEach((g) => {
      const list = orderGroup(nodes.filter((n) => n.type === g[0]));
      list.forEach((n, i) => items.push({ n, gap: i ? SIDE_ROW : (items.length ? SIDE_ROW + HEAD + 6 : 0), head: i ? null : g[1] || typeLabel(g[0]) }));
    });
    if (!items.length) continue;
    // forward pass: as close to the neighbours' average height as spacing allows
    items.forEach((it, i) => {
      const want = isNaN(it.n.b) ? -Infinity : it.n.b;
      it.y = i ? Math.max(want, items[i - 1].y + it.gap) : Math.max(want, HEAD);
    });
    // backward pass: keep the lane inside the height of the tree where possible
    const need = items.reduce((a, it) => a + it.gap, HEAD);
    const bottom = Math.max(treeBottom, need);
    for (let i = items.length - 1; i >= 0; i--) {
      const lim = i === items.length - 1 ? bottom : items[i + 1].y - items[i + 1].gap;
      items[i].y = Math.min(items[i].y, lim);
    }
    items.forEach((it) => {
      it.n.y = it.y; it.n.placed = true;
      if (it.head) subLabels.push({ x: COLS[ci].x, y: it.y - HEAD + 4, text: it.head });
    });
  }

  // Bounds
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  nodes.forEach((n) => {
    minX = Math.min(minX, n.x); maxX = Math.max(maxX, n.x + n.w);
    minY = Math.min(minY, n.y - n.h / 2); maxY = Math.max(maxY, n.y + n.h / 2);
  });
  subLabels.forEach((s) => (minY = Math.min(minY, s.y - 14)));
  minX -= 30; maxX += 30; minY -= 50; maxY += 30;

  // ---------- drawing ----------
  const SVG_CSS = `
    text{font-family:${FONT.replace(/"/g, "'")};}
    .lane{fill:#f3f6fa}
    .lane-sub{font-size:11px;font-weight:600;fill:#7b8494;letter-spacing:.04em}
    .e{fill:none;stroke-width:1.3;stroke-linecap:round}
    .e.tree{stroke:#c5cedb}
    .e.cross{display:none}
    svg.show-all .e.cross{display:inline;opacity:.28}
    svg.focus .n{opacity:.16}
    svg.focus .n.hl{opacity:1}
    svg.focus .e{opacity:.08}
    svg.focus .e.cross{display:none}
    svg.focus .e.hl{display:inline;opacity:1;stroke-width:2.1}
    svg.focus .e.tree.hl{stroke:#6b7a90}
    .n{cursor:pointer;outline:none}
    .n .box{transition:stroke-width .12s}
    .n:hover .box{stroke-width:2.4}
    .n.sel .box{stroke:#0f766e;stroke-width:3.2}
    .n.match .box{stroke:#e11d48;stroke-width:2.6}
    .n:focus-visible .box{stroke:#0f766e;stroke-width:3;stroke-dasharray:5 3}
    .off{display:none!important}`;

  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "kg-svg");
  svg.setAttribute("role", "group");
  svg.setAttribute("aria-label", "课程知识图谱：用 Tab 键在节点间移动，回车查看详情，+ / - 缩放，方向键平移，0 显示全图，Esc 取消选择");
  svg.setAttribute("tabindex", "0");
  const mk = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  mk("style", {}, svg).textContent = SVG_CSS;
  const defs = mk("defs", {}, svg);
  Object.keys(REL).forEach((r, i) => {
    const m = mk("marker", { id: "kg-arrow-" + i, viewBox: "0 0 10 10", refX: "9", refY: "5", markerWidth: "7", markerHeight: "7", orient: "auto-start-reverse" }, defs);
    mk("path", { d: "M0,1 L10,5 L0,9 z", fill: REL[r] }, m);
  });
  const relIndex = Object.keys(REL);
  const view = mk("g", {}, svg);

  // Swimlanes
  COLS.forEach((c, i) => {
    if (i % 2 === 0) mk("rect", { class: "lane", x: c.x - 22, y: minY + 20, width: c.w + 44, height: maxY - minY - 20, rx: 14 }, view);
  });
  subLabels.forEach((s) => (mk("text", { class: "lane-sub", x: s.x, y: s.y }, view).textContent = s.text));

  // Edges
  const gE = mk("g", {}, view);
  const bez = (x1, y1, x2, y2) => { const d = (x2 - x1) / 2; return `M${x1},${y1} C${x1 + d},${y1} ${x2 - d},${y2} ${x2},${y2}`; };
  function edgePath(e) {
    const S = e.S, T = e.T, sR = S.x + S.w, tR = T.x + T.w;
    if (T.x >= sR + 6) return bez(sR, S.y, T.x - 2, T.y);
    if (tR <= S.x - 6) return bez(S.x, S.y, tR + 2, T.y);
    if (S.col === T.col && S.col !== 3) { // same side lane: loop out to the right
      const r = Math.max(sR, tR) + 26 + Math.min(60, Math.abs(S.y - T.y) * 0.15);
      return `M${sR},${S.y} C${r},${S.y} ${r},${T.y} ${tR + 2},${T.y}`;
    }
    const sx = S.x + S.w / 2, tx = T.x + T.w / 2;
    if (Math.abs(S.y - T.y) < 1) { // same concept row: arc above
      const top = S.y - S.h / 2, lift = 26;
      return `M${sx},${top} C${sx},${top - lift} ${tx},${top - lift} ${tx},${top - 2}`;
    }
    const down = T.y > S.y, y1 = S.y + (down ? 1 : -1) * S.h / 2, y2 = T.y - (down ? 1 : -1) * (T.h / 2 + 2), my = (y1 + y2) / 2;
    return `M${sx},${y1} C${sx},${my} ${tx},${my} ${tx},${y2}`;
  }
  const TREE = ["course", "chapter", "section"];
  edges.forEach((e) => {
    const tree = e.r === "包含" && TREE.includes(e.S.type) && (e.T.type !== "concept" || children(e.S, "concept")[0] === e.T);
    const rowSibling = e.r === "包含" && e.T.type === "concept" && !tree; // pills already sit in their section's row
    e.tree = tree;
    e.el = mk("path", {
      class: "e " + (tree ? "tree" : rowSibling ? "row" : "cross"),
      d: edgePath(e),
      stroke: tree ? "#c5cedb" : REL[e.r] || "#999",
    }, gE);
    if (!tree && !rowSibling) e.el.setAttribute("marker-end", `url(#kg-arrow-${relIndex.indexOf(e.r)})`);
    if (rowSibling) e.el.style.display = "none";
  });

  // Nodes
  const gN = mk("g", {}, view);
  nodes.forEach((n) => {
    const L = n.L;
    const g = mk("g", { class: "n t-" + n.type, transform: `translate(${n.x},${n.y})`, tabindex: "0", role: "button", "aria-label": `${typeLabel(n.type)}：${n.name}` }, gN);
    g.dataset.id = n.id;
    const rx = L.pill ? n.h / 2 : 7;
    mk("rect", { class: "box", x: 0, y: -n.h / 2, width: n.w, height: n.h, rx, fill: L.fill, stroke: L.stroke, "stroke-width": L.stripe ? 1.2 : 1.4 }, g);
    if (L.stripe) mk("rect", { x: 0, y: -n.h / 2, width: 6, height: n.h, rx: 3, fill: L.stroke }, g);
    const tx = L.stripe ? 16 : L.pill ? 11 : n.type === "course" ? 16 : 11;
    if (n.lines.length === 2) {
      mk("text", { x: tx, y: -5, fill: L.ink, "font-size": L.size, "font-weight": L.weight }, g).textContent = n.lines[0];
      mk("text", { x: tx, y: 15, fill: L.ink, "font-size": 12, opacity: 0.85 }, g).textContent = n.lines[1];
    } else {
      mk("text", { x: tx, y: L.size * 0.36, fill: L.ink, "font-size": L.size, "font-weight": L.weight }, g).textContent = n.name;
    }
    n.el = g;
  });

  // ---------- page scaffolding ----------
  app.innerHTML = `
    <div class="kg-toolbar">
      <div class="kg-search">
        <input type="search" id="kg-q" placeholder="搜索知识点、案例、工具…" aria-label="搜索图谱" autocomplete="off">
        <div class="kg-results" id="kg-results" role="listbox" hidden></div>
      </div>
      <div class="kg-seg" role="group" aria-label="视图">
        <button type="button" data-tab="graph" aria-pressed="true">图谱</button>
        <button type="button" data-tab="outline" aria-pressed="false">大纲</button>
      </div>
      <div class="kg-seg" role="group" aria-label="显示范围">
        <button type="button" data-scope="all" aria-pressed="true">全部内容</button>
        <button type="button" data-scope="structure" aria-pressed="false">仅知识结构</button>
      </div>
      <label class="kg-check"><input type="checkbox" id="kg-all"> 显示全部关系</label>
      <span class="kg-spacer"></span>
      <button type="button" class="kg-btn" id="kg-png" title="导出为 PNG 图片">导出 PNG</button>
    </div>
    <div class="kg-chips" id="kg-chips" aria-label="按类型筛选"></div>
    <div class="kg-body">
      <div class="kg-frame" id="kg-frame">
        <div class="kg-lanes" id="kg-lanes" aria-hidden="true"></div>
        <div class="kg-zoom">
          <button type="button" data-z="in" aria-label="放大">+</button>
          <button type="button" data-z="out" aria-label="缩小">−</button>
          <button type="button" data-z="fit" aria-label="显示全图" title="显示全图">⤢</button>
        </div>
        <div class="kg-hint" id="kg-hint">滚轮或双指缩放 · 双击放大 · 拖动平移 · 点击节点查看关系</div>
      </div>
      <aside class="kg-panel" id="kg-panel" aria-live="polite"></aside>
    </div>
    <div class="kg-outline" id="kg-outline" hidden></div>`;
  const frame = app.querySelector("#kg-frame");
  frame.prepend(svg);
  const panel = app.querySelector("#kg-panel");
  const lanesBar = app.querySelector("#kg-lanes");
  const laneEls = COLS.map((c) => { const d = document.createElement("div"); d.textContent = c.title; lanesBar.appendChild(d); return d; });

  // ---------- view transform ----------
  let k = 1, tx = 0, ty = 0;
  const size = () => ({ W: frame.clientWidth, H: frame.clientHeight });
  function apply() {
    view.setAttribute("transform", `translate(${tx.toFixed(1)},${ty.toFixed(1)}) scale(${k.toFixed(4)})`);
    COLS.forEach((c, i) => {
      const left = tx + (c.x - 22) * k, w = (c.w + 44) * k;
      Object.assign(laneEls[i].style, { left: left + "px", width: w + "px" });
      laneEls[i].classList.toggle("tight", w < 70);
    });
  }
  const clampK = (v) => Math.min(2.6, Math.max(0.1, v));
  function zoomAt(px, py, nk) {
    nk = clampK(nk);
    tx = px - (px - tx) * (nk / k);
    ty = py - (py - ty) * (nk / k);
    k = nk;
    apply();
  }
  function fit(x0 = minX, y0 = minY, x1 = maxX, y1 = maxY, pad = 16) {
    const { W, H } = size();
    k = clampK(Math.min((W - pad * 2) / (x1 - x0), (H - pad * 2 - 28) / (y1 - y0)));
    tx = (W - (x1 - x0) * k) / 2 - x0 * k;
    ty = 28 + pad - y0 * k; // top-aligned so the overview starts right under the lane titles
    apply();
  }
  function centerOn(n, minK) {
    const { W, H } = size();
    if (minK && k < minK) k = minK;
    tx = W / 2 - (n.x + n.w / 2) * k;
    ty = H / 2 - n.y * k;
    apply();
  }
  function visible(n) {
    const { W, H } = size();
    const sx = tx + n.x * k, sy = ty + n.y * k;
    return sx > 0 && sx + n.w * k < W && sy > 30 && sy < H - 10;
  }

  // Pointer: drag to pan, two fingers to pinch, tap/click to select.
  const pts = new Map();
  let downNode = null, moved = false, pinch = null, last = null;
  svg.addEventListener("pointerdown", (ev) => {
    if (ev.button !== undefined && ev.button > 0) return;
    svg.setPointerCapture(ev.pointerId);
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 1) {
      moved = false;
      const g = ev.target.closest && ev.target.closest(".n");
      downNode = g ? byId[g.dataset.id] : null;
      last = { x: ev.clientX, y: ev.clientY };
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()];
      const r = svg.getBoundingClientRect();
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), k, cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top };
      moved = true;
    }
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!pts.has(ev.pointerId)) return;
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (pts.size === 2 && pinch) {
      const [a, b] = [...pts.values()];
      zoomAt(pinch.cx, pinch.cy, pinch.k * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d);
      return;
    }
    const dx = ev.clientX - last.x, dy = ev.clientY - last.y;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true;
    tx += dx; ty += dy; last = { x: ev.clientX, y: ev.clientY };
    frame.classList.add("dragging");
    apply();
  });
  const endPointer = (ev) => {
    if (!pts.has(ev.pointerId)) return;
    pts.delete(ev.pointerId);
    if (pts.size < 2) pinch = null;
    if (pts.size === 1) { last = [...pts.values()][0]; return; }
    frame.classList.remove("dragging");
    if (!moved && ev.type === "pointerup") select(downNode);
  };
  svg.addEventListener("pointerup", endPointer);
  svg.addEventListener("pointercancel", endPointer);
  svg.addEventListener("wheel", (ev) => {
    ev.preventDefault();
    const r = svg.getBoundingClientRect();
    const dy = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
    zoomAt(ev.clientX - r.left, ev.clientY - r.top, k * Math.exp(-dy * 0.0016));
    hideHint();
  }, { passive: false });
  svg.addEventListener("dblclick", (ev) => {
    const r = svg.getBoundingClientRect();
    zoomAt(ev.clientX - r.left, ev.clientY - r.top, k * 1.6);
  });
  svg.addEventListener("pointerover", (ev) => {
    if (ev.pointerType !== "mouse" || pts.size) return;
    const g = ev.target.closest && ev.target.closest(".n");
    if (g) { hovered = byId[g.dataset.id]; highlight(); }
  });
  svg.addEventListener("pointerout", (ev) => {
    if (ev.pointerType !== "mouse") return;
    const g = ev.target.closest && ev.target.closest(".n");
    if (g && (!ev.relatedTarget || !g.contains(ev.relatedTarget))) { hovered = null; highlight(); }
  });
  app.querySelector(".kg-zoom").addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const { W, H } = size();
    if (b.dataset.z === "fit") fit();
    else zoomAt(W / 2, H / 2, k * (b.dataset.z === "in" ? 1.3 : 1 / 1.3));
  });
  svg.addEventListener("keydown", (ev) => {
    const g = ev.target.closest && ev.target.closest(".n");
    const { W, H } = size();
    if ((ev.key === "Enter" || ev.key === " ") && g) { ev.preventDefault(); select(byId[g.dataset.id]); }
    else if (ev.key === "Escape") select(null);
    else if (ev.key === "+" || ev.key === "=") zoomAt(W / 2, H / 2, k * 1.25);
    else if (ev.key === "-" || ev.key === "_") zoomAt(W / 2, H / 2, k / 1.25);
    else if (ev.key === "0") fit();
    else if (ev.key.startsWith("Arrow")) {
      ev.preventDefault();
      const s = 80;
      if (ev.key === "ArrowLeft") tx += s; if (ev.key === "ArrowRight") tx -= s;
      if (ev.key === "ArrowUp") ty += s; if (ev.key === "ArrowDown") ty -= s;
      apply();
    } else return;
    hideHint();
  });
  svg.addEventListener("focusin", (ev) => {
    const g = ev.target.closest && ev.target.closest(".n");
    if (g && !pts.size) { const n = byId[g.dataset.id]; if (!visible(n)) centerOn(n, 0.8); }
  });
  const hint = app.querySelector("#kg-hint");
  function hideHint() { hint.classList.add("gone"); }

  // ---------- focus / highlight ----------
  let selected = null, hovered = null, pathMode = false;
  let lit = [];
  function prereqChain(n) {
    const ns = new Set([n]), es = new Set();
    const walk = (m, dir) => {
      (dir < 0 ? m.inn : m.out).forEach((e) => {
        if (e.r !== "先修" || e.S.type !== "concept" || e.T.type !== "concept") return;
        const o = dir < 0 ? e.S : e.T;
        es.add(e);
        if (!ns.has(o)) { ns.add(o); walk(o, dir); }
      });
    };
    walk(n, -1); walk(n, 1);
    return { ns, es };
  }
  function neighbourhood(n) {
    const ns = new Set([n]), es = new Set();
    n.out.concat(n.inn).forEach((e) => { es.add(e); ns.add(e.S); ns.add(e.T); });
    return { ns, es };
  }
  function highlight() {
    lit.forEach((el) => el.classList.remove("hl", "sel"));
    lit = [];
    const f = hovered || selected;
    svg.classList.toggle("focus", !!f);
    if (!f) return;
    const { ns, es } = pathMode && f === selected && f.type === "concept" ? prereqChain(f) : neighbourhood(f);
    ns.forEach((n) => { n.el.classList.add("hl"); lit.push(n.el); });
    es.forEach((e) => { e.el.classList.add("hl"); lit.push(e.el); });
    if (selected) { selected.el.classList.add("sel"); lit.push(selected.el); }
  }

  // ---------- side panel ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nodeBtn = (n) => `<button type="button" class="kg-link" data-go="${n.id}"><i style="background:${typeColor(n.type)}"></i>${esc(n.name)}</button>`;
  function trail(n) {
    const up = [];
    let cur = n;
    for (let guard = 0; guard < 6; guard++) {
      const p = cur.inn.find((e) => e.r === "包含");
      if (!p) break;
      if (p.S.type !== "course") up.unshift(p.S);
      cur = p.S;
    }
    return up;
  }
  function counts() {
    const c = {};
    nodes.forEach((n) => (c[n.type] = (c[n.type] || 0) + 1));
    return c;
  }
  function panelHome() {
    const relCount = {};
    edges.forEach((e) => (relCount[e.r] = (relCount[e.r] || 0) + 1));
    panel.innerHTML = `
      <h3>如何阅读这张图</h3>
      <p>从左到右依次是：<strong>课程 → 章 → 节 → 知识点</strong>，右侧三列是与知识点相连的<strong>案例与项目</strong>、<strong>方法与工具</strong>、<strong>能力与考核</strong>。</p>
      <p>默认只画出层级关系，避免连线过密。<strong>把鼠标移到或点击任一节点</strong>，就会显示它的全部关系；点击知识点后还可以查看完整的先修路径。</p>
      <h4>关系类型</h4>
      <ul class="kg-legend">${Object.keys(REL).map((r) => `<li><span style="background:${REL[r]}"></span><strong>${r}</strong> ${relCount[r] || 0} · <span class="muted">${REL_HELP[r]}</span></li>`).join("")}</ul>
      <p class="muted small">共 ${nodes.length} 个节点、${edges.length} 条关系。</p>`;
  }
  function panelNode(n) {
    const groups = {};
    const add = (key, label, m) => { (groups[key] = groups[key] || { label, items: [] }).items.push(m); };
    n.inn.forEach((e) => add("in" + e.r, IN_LABEL[e.r] || e.r, e.S));
    n.out.forEach((e) => add("out" + e.r, OUT_LABEL[e.r] || e.r, e.T));
    const order = ["in包含", "out包含", "in先修", "out先修", "in支撑", "out支撑", "out融合", "in融合", "out达成", "in达成", "out衔接", "in衔接", "out评价", "in评价"];
    const keys = Object.keys(groups).sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const t = trail(n);
    const link = LINKS[n.id];
    const chain = n.type === "concept" && n.inn.concat(n.out).some((e) => e.r === "先修" && e.S.type === "concept" && e.T.type === "concept");
    panel.innerHTML = `
      <button type="button" class="kg-close" aria-label="关闭详情">×</button>
      <div class="kg-type"><i style="background:${typeColor(n.type)}"></i>${esc(typeLabel(n.type))}${n.tag ? ` · ${esc(n.tag)}` : ""}</div>
      <h3>${esc(n.name)}</h3>
      ${t.length ? `<div class="kg-trail">${t.map((m) => `<button type="button" data-go="${m.id}">${esc(m.name)}</button>`).join(" › ")}</div>` : ""}
      <p>${esc(n.desc || "")}</p>
      ${link ? `<p><a class="btn" href="${base}${link[0]}">${link[1]} →</a></p>` : ""}
      ${chain ? `<label class="kg-check"><input type="checkbox" id="kg-path"${pathMode ? " checked" : ""}> 高亮完整的先修路径</label>` : ""}
      ${keys.map((key) => `<h4>${esc(groups[key].label)} <span class="muted">${groups[key].items.length}</span></h4><div class="kg-links">${groups[key].items.map(nodeBtn).join("")}</div>`).join("")}`;
    const p = panel.querySelector("#kg-path");
    if (p) p.addEventListener("change", () => { pathMode = p.checked; highlight(); });
  }
  panel.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-go]");
    if (b) { const n = byId[b.dataset.go]; select(n); if (!visible(n)) centerOn(n, 0.7); return; }
    if (ev.target.closest(".kg-close")) select(null);
  });
  function select(n) {
    if (n && n.el.classList.contains("off")) n = null;
    selected = n || null;
    if (!selected) pathMode = false;
    hovered = null;
    selected ? panelNode(selected) : panelHome();
    highlight();
    hideHint();
  }

  // ---------- filters ----------
  const hidden = new Set();
  const chips = app.querySelector("#kg-chips");
  const cnt = counts();
  const typeOrder = ["course", "ext", "chapter", "section", "concept", "xmod", "case", "proj", "tool", "res", "comp", "assess"].filter((t) => cnt[t]);
  chips.innerHTML = typeOrder.map((t) => `<button type="button" data-type="${t}" aria-pressed="true"><i style="background:${typeColor(t)}"></i>${esc(typeLabel(t))} <span>${cnt[t]}</span></button>`).join("");
  function applyFilters() {
    nodes.forEach((n) => n.el.classList.toggle("off", hidden.has(n.type)));
    edges.forEach((e) => e.el.classList.toggle("off", hidden.has(e.S.type) || hidden.has(e.T.type)));
    chips.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(!hidden.has(b.dataset.type))));
    if (selected && hidden.has(selected.type)) select(null);
  }
  chips.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    const t = b.dataset.type;
    hidden.has(t) ? hidden.delete(t) : hidden.add(t);
    setScopeButtons(null);
    applyFilters();
  });
  const STRUCTURE = ["course", "ext", "chapter", "section", "concept"];
  const scopeBtns = app.querySelectorAll("[data-scope]");
  function setScopeButtons(which) { scopeBtns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.scope === which))); }
  function setScope(which) {
    hidden.clear();
    if (which === "structure") typeOrder.forEach((t) => { if (!STRUCTURE.includes(t)) hidden.add(t); });
    setScopeButtons(which);
    applyFilters();
    if (which === "structure") fit(minX, minY, COLS[3].x + COLS[3].w + 30, maxY);
    else fit();
  }
  scopeBtns.forEach((b) => b.addEventListener("click", () => setScope(b.dataset.scope)));
  app.querySelector("#kg-all").addEventListener("change", (ev) => svg.classList.toggle("show-all", ev.target.checked));

  // ---------- search ----------
  const q = app.querySelector("#kg-q"), results = app.querySelector("#kg-results");
  let matches = [];
  function runSearch() {
    const s = q.value.trim().toLowerCase();
    nodes.forEach((n) => n.el.classList.remove("match"));
    if (!s) { results.hidden = true; matches = []; return; }
    matches = nodes.filter((n) => !hidden.has(n.type) && (n.name.toLowerCase().includes(s) || (n.desc || "").toLowerCase().includes(s)))
      .sort((a, b) => (b.name.toLowerCase().includes(s) - a.name.toLowerCase().includes(s)));
    matches.forEach((n) => n.el.classList.add("match"));
    results.innerHTML = matches.length
      ? matches.slice(0, 10).map((n, i) => `<button type="button" role="option" data-go="${n.id}"${i === 0 ? ' class="first"' : ""}><i style="background:${typeColor(n.type)}"></i>${esc(n.name)}<span>${esc(typeLabel(n.type))}</span></button>`).join("") +
        (matches.length > 10 ? `<div class="more">另有 ${matches.length - 10} 个结果，已在图中用红框标出</div>` : "")
      : `<div class="more">没有找到“${esc(q.value.trim())}”</div>`;
    results.hidden = false;
  }
  function goTo(n) {
    showTab("graph");
    select(n);
    centerOn(n, 0.85);
    results.hidden = true;
  }
  q.addEventListener("input", runSearch);
  q.addEventListener("keydown", (ev) => {
    if (ev.key === "Enter" && matches[0]) { ev.preventDefault(); goTo(matches[0]); }
    if (ev.key === "Escape") { q.value = ""; runSearch(); }
    if (ev.key === "ArrowDown") { const f = results.querySelector("button"); if (f) { ev.preventDefault(); f.focus(); } }
  });
  results.addEventListener("click", (ev) => { const b = ev.target.closest("[data-go]"); if (b) goTo(byId[b.dataset.go]); });
  results.addEventListener("keydown", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (ev.key === "ArrowDown" && b.nextElementSibling && b.nextElementSibling.tagName === "BUTTON") { ev.preventDefault(); b.nextElementSibling.focus(); }
    if (ev.key === "ArrowUp") { ev.preventDefault(); (b.previousElementSibling || q).focus(); }
    if (ev.key === "Escape") { results.hidden = true; q.focus(); }
  });
  document.addEventListener("click", (ev) => { if (!ev.target.closest(".kg-search")) results.hidden = true; });

  // ---------- outline view ----------
  const outline = app.querySelector("#kg-outline");
  const chip = (n) => `<button type="button" class="kg-chip-node t-${n.type}" data-go="${n.id}">${esc(n.name)}</button>`;
  const supportersOf = (concepts, type) => {
    const set = new Set();
    concepts.forEach((c) => c.inn.forEach((e) => { if (e.S.type === type) set.add(e.S); }));
    return [...set];
  };
  outline.innerHTML = `
    <p class="muted">按章节列出全部知识点，以及与每一章相连的案例和项目。点击任一条目，可以在图谱中定位它。</p>
    ${chapters.map((ch) => {
      const secs = children(ch, "section");
      const cons = secs.flatMap((s) => children(s, "concept"));
      const cases = supportersOf(cons, "case").concat(supportersOf(cons, "proj"));
      return `<section class="kg-ol-ch">
        <h3>${chip(ch)} <span class="muted small">${esc(ch.tag || "")}</span></h3>
        <p class="muted small">${esc(ch.desc || "")}</p>
        <ul>${secs.map((s) => `<li><div class="kg-ol-sec">${chip(s)}</div><div class="kg-ol-cons">${children(s, "concept").map(chip).join("")}</div></li>`).join("")}</ul>
        ${cases.length ? `<div class="kg-ol-cases"><span class="muted small">相关案例与项目：</span>${cases.map(chip).join("")}</div>` : ""}
      </section>`;
    }).join("")}
    <section class="kg-ol-ch"><h3>考核方式</h3>
      <ul>${orderGroup(nodes.filter((n) => n.type === "assess")).map((n) => `<li>${chip(n)} <span class="muted small">${esc(n.desc || "")}</span></li>`).join("")}</ul>
    </section>`;
  outline.addEventListener("click", (ev) => { const b = ev.target.closest("[data-go]"); if (b) goTo(byId[b.dataset.go]); });
  const body = app.querySelector(".kg-body");
  function showTab(which) {
    app.querySelectorAll("[data-tab]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tab === which)));
    outline.hidden = which !== "outline";
    body.hidden = which === "outline";
    chips.hidden = which === "outline";
    if (which === "graph" && !apply.done) { apply.done = true; }
  }
  app.querySelectorAll("[data-tab]").forEach((b) => b.addEventListener("click", () => {
    const wasHidden = body.hidden;
    showTab(b.dataset.tab);
    if (b.dataset.tab === "graph" && wasHidden) fit();
  }));

  // ---------- PNG export ----------
  app.querySelector("#kg-png").addEventListener("click", () => {
    const pad = 24, W = maxX - minX + pad * 2, H = maxY - minY + pad * 2, scale = 2;
    const clone = svg.cloneNode(true);
    clone.setAttribute("xmlns", NS);
    clone.setAttribute("width", W);
    clone.setAttribute("height", H);
    clone.setAttribute("viewBox", `0 0 ${W} ${H}`);
    clone.removeAttribute("class");
    if (svg.classList.contains("show-all")) clone.setAttribute("class", "show-all");
    const g = clone.querySelector("g");
    g.setAttribute("transform", `translate(${pad - minX},${pad - minY})`);
    const bg = document.createElementNS(NS, "rect");
    Object.entries({ x: 0, y: 0, width: W, height: H, fill: "#ffffff" }).forEach(([a, v]) => bg.setAttribute(a, v));
    clone.insertBefore(bg, g);
    // column titles
    COLS.forEach((c) => {
      const t = document.createElementNS(NS, "text");
      Object.entries({ x: c.x, y: minY + 6, "font-size": 15, "font-weight": 700, fill: "#1f3a5f" }).forEach(([a, v]) => t.setAttribute(a, v));
      t.textContent = c.title;
      g.appendChild(t);
    });
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml;charset=utf-8" }));
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas");
      cv.width = W * scale; cv.height = H * scale;
      const c2 = cv.getContext("2d");
      c2.scale(scale, scale);
      c2.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      cv.toBlob((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "课程知识图谱.png";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      });
    };
    img.src = url;
  });

  // ---------- start ----------
  panelHome();
  setTimeout(hideHint, 8000);
  const params = new URLSearchParams(location.search);
  requestAnimationFrame(() => {
    if (params.get("view") === "structure") setScope("structure"); else fit();
    if (k < 0.3) { // phone-sized frame: start readable at the top-left instead of a tiny overview
      k = 0.5; tx = 12 - minX * k; ty = 40 - minY * k; apply();
    }
    const focusId = params.get("node") || location.hash.slice(1);
    if (focusId && byId[focusId]) goTo(byId[focusId]);
  });
  let rt;
  window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(apply, 100); });
  window.KG_DEBUG = { nodes, edges, fit, select, get k() { return k; } };
})();
