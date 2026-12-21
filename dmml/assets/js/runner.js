/* In-browser Python lab runner (Pyodide).
 * Renders window.LAB (from cells.js) into #lab: text cells + editable code cells.
 * All cells on a page share one Python session, like a Jupyter notebook. */
(function () {
  "use strict";
  const PYODIDE_VERSION = "314.0.8";
  const PYODIDE_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`;
  const PACKAGES = ["numpy", "pandas", "scikit-learn", "matplotlib"];

  const HELPER = `
import sys, io, ast, base64, json, traceback, warnings
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
plt.show = lambda *a, **k: None
warnings.filterwarnings("ignore", category=UserWarning, module="matplotlib")
_course_ns = {"__name__": "__main__"}

def _course_run(code):
    out = io.StringIO()
    res = {"stdout": "", "html": None, "images": [], "error": None}
    saved = sys.stdout, sys.stderr
    sys.stdout = sys.stderr = out
    try:
        tree = ast.parse(code)
        last = None
        if tree.body and isinstance(tree.body[-1], ast.Expr):
            last = ast.Expression(tree.body.pop().value)
        exec(compile(tree, "<cell>", "exec"), _course_ns)
        if last is not None:
            val = eval(compile(last, "<cell>", "eval"), _course_ns)
            if val is not None and not isinstance(val, matplotlib.artist.Artist) and not (
                    isinstance(val, list) and val and isinstance(val[0], matplotlib.artist.Artist)):
                if hasattr(val, "_repr_html_"):
                    res["html"] = val._repr_html_()
                else:
                    print(repr(val))
    except Exception as e:
        frames = [f for f in traceback.extract_tb(e.__traceback__) if f.filename == "<cell>"]
        where = f" (line {frames[-1].lineno})" if frames else ""
        res["error"] = f"{type(e).__name__}{where}: {e}"
    finally:
        sys.stdout, sys.stderr = saved
    for num in plt.get_fignums():
        buf = io.BytesIO()
        plt.figure(num).savefig(buf, format="png", dpi=96, bbox_inches="tight")
        res["images"].append(base64.b64encode(buf.getvalue()).decode())
    plt.close("all")
    res["stdout"] = out.getvalue()
    return json.dumps(res)

def _course_reset():
    _course_ns.clear()
    _course_ns["__name__"] = "__main__"
`;

  const ZH = document.body.dataset.lang === "zh";
  const L = ZH
    ? { starting: "正在启动 Python（首次约需 20 秒）…", loadingPkgs: "正在加载 pandas、scikit-learn、matplotlib…", ready: "Python 已就绪",
        failed: "Python 启动失败：", noNet: "无法从以下地址下载 Python：", checkNet: "请检查网络连接。", run: "▶ 运行", runTitle: "运行（Shift+Enter）",
        reset: "恢复代码", resetTitle: "恢复为原始代码", running: "运行中…", done: "✓ 完成（无输出）", restarted: "Python 已重启：变量已清空",
        chart: "图表输出", cell: "Python 代码单元" }
    : { starting: "Starting Python (first time takes ~20 s)…", loadingPkgs: "Loading pandas, scikit-learn, matplotlib…", ready: "Python ready",
        failed: "Python failed to start: ", noNet: "Could not download Python from ", checkNet: ". Check your internet connection.", run: "▶ Run", runTitle: "Run (Shift+Enter)",
        reset: "Reset code", resetTitle: "Restore the original code", running: "Running…", done: "✓ Done (no output)", restarted: "Python restarted: variables cleared",
        chart: "Chart output", cell: "Python code cell" };

  let pyodidePromise = null;
  const statusEl = () => document.getElementById("py-status");

  function setStatus(text, state) {
    const el = statusEl();
    if (!el) return;
    el.textContent = text;
    el.dataset.state = state;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error(L.noNet + src + (ZH ? "。" : "") + L.checkNet));
      document.head.appendChild(s);
    });
  }

  function getPython() {
    if (!pyodidePromise) {
      pyodidePromise = (async () => {
        setStatus(L.starting, "loading");
        if (!window.loadPyodide) await loadScript(PYODIDE_URL + "pyodide.js");
        const py = await window.loadPyodide({ indexURL: PYODIDE_URL });
        setStatus(L.loadingPkgs, "loading");
        await py.loadPackage(PACKAGES);
        for (const name of (window.LAB && window.LAB.datasets) || []) {
          const csv = window.COURSE_DATA && window.COURSE_DATA[name];
          if (csv) py.FS.writeFile(name, csv);
        }
        py.runPython(HELPER);
        setStatus(L.ready, "ready");
        return py;
      })().catch((err) => {
        pyodidePromise = null;
        setStatus(L.failed + err.message, "error");
        throw err;
      });
    }
    return pyodidePromise;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // Minimal markdown: headings, bold, italics, inline code, ordered/unordered lists, paragraphs.
  function markdown(src) {
    const inline = (t) => escapeHtml(t)
      .replace(/`([^`]+)`/g, "<code>$1</code>")
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*]+)\*/g, "<em>$1</em>");
    const html = [];
    let list = null;
    const closeList = () => { if (list) { html.push(`</${list}>`); list = null; } };
    let para = [];
    const flushPara = () => { if (para.length) { html.push(`<p>${inline(para.join(" "))}</p>`); para = []; } };
    for (const line of src.split("\n")) {
      let m;
      if ((m = line.match(/^(#{1,4})\s+(.*)/))) {
        flushPara(); closeList();
        const level = Math.min(m[1].length + 1, 5);
        html.push(`<h${level}>${inline(m[2])}</h${level}>`);
      } else if ((m = line.match(/^\s*(\d+\.|[-*])\s+(.*)/))) {
        flushPara();
        const tag = /\d/.test(m[1]) ? "ol" : "ul";
        if (list !== tag) { closeList(); html.push(`<${tag}>`); list = tag; }
        html.push(`<li>${inline(m[2])}</li>`);
      } else if (!line.trim()) {
        flushPara(); closeList();
      } else {
        closeList(); para.push(line.trim());
      }
    }
    flushPara(); closeList();
    return html.join("\n");
  }

  function autoSize(ta) {
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + 2 + "px";
  }

  function makeCodeCell(source, index) {
    const wrap = document.createElement("div");
    wrap.className = "cell code";
    wrap.innerHTML = `
      <div class="cell-bar">
        <span class="cell-label">In [${index}]</span>
        <button class="btn run" title="${L.runTitle}">${L.run}</button>
        <button class="btn ghost reset" title="${L.resetTitle}">${L.reset}</button>
      </div>
      <textarea spellcheck="false" aria-label="${L.cell} ${index}"></textarea>
      <div class="output" aria-live="polite"></div>`;
    const ta = wrap.querySelector("textarea");
    ta.value = source;
    const out = wrap.querySelector(".output");
    ta.addEventListener("input", () => autoSize(ta));
    ta.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && e.shiftKey) { e.preventDefault(); run(); }
      if (e.key === "Tab") {
        e.preventDefault();
        const { selectionStart: a, selectionEnd: b } = ta;
        ta.value = ta.value.slice(0, a) + "    " + ta.value.slice(b);
        ta.selectionStart = ta.selectionEnd = a + 4;
      }
    });
    wrap.querySelector(".reset").addEventListener("click", () => { ta.value = source; autoSize(ta); });

    async function run() {
      wrap.classList.add("running");
      out.innerHTML = `<div class="muted">${L.running}</div>`;
      try {
        const py = await getPython();
        const res = JSON.parse(py.globals.get("_course_run")(ta.value));
        let html = "";
        if (res.stdout) html += `<pre class="stdout">${escapeHtml(res.stdout)}</pre>`;
        if (res.html) html += `<div class="df">${res.html}</div>`;
        for (const img of res.images) html += `<img class="plot" alt="${L.chart}" src="data:image/png;base64,${img}">`;
        if (res.error) html += `<pre class="stderr">${escapeHtml(res.error)}</pre>`;
        out.innerHTML = html || `<div class="muted">${L.done}</div>`;
        wrap.classList.toggle("has-error", !!res.error);
        return !res.error;
      } catch (err) {
        out.innerHTML = `<pre class="stderr">${escapeHtml(String(err.message || err))}</pre>`;
        return false;
      } finally {
        wrap.classList.remove("running");
      }
    }
    wrap.run = run;
    requestAnimationFrame(() => autoSize(ta));
    return wrap;
  }

  function render() {
    const host = document.getElementById("lab");
    if (!host || !window.LAB) return;
    const codeCells = [];
    let n = 0;
    for (const cell of window.LAB.cells) {
      if (cell.type === "markdown") {
        const d = document.createElement("div");
        d.className = "cell text";
        d.innerHTML = markdown(cell.source);
        host.appendChild(d);
      } else {
        const c = makeCodeCell(cell.source, ++n);
        codeCells.push(c);
        host.appendChild(c);
      }
    }
    const runAll = document.getElementById("run-all");
    if (runAll) runAll.addEventListener("click", async () => {
      runAll.disabled = true;
      for (const c of codeCells) { if (!(await c.run())) break; }
      runAll.disabled = false;
    });
    const restart = document.getElementById("restart");
    if (restart) restart.addEventListener("click", async () => {
      const py = await getPython();
      py.runPython("_course_reset()");
      host.querySelectorAll(".output").forEach((o) => (o.innerHTML = ""));
      setStatus(L.restarted, "ready");
    });
    const start = document.getElementById("start-python");
    if (start) start.addEventListener("click", () => getPython().catch(() => {}));
  }

  document.addEventListener("DOMContentLoaded", render);
})();
