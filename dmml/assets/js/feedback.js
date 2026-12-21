/* Student feedback form. Sends to Formspree (id set in feedback/config.js).
 * Works without JavaScript too: the form then posts normally and Formspree shows its own thank-you page. */
(function () {
  "use strict";
  const form = document.getElementById("feedback-form");
  if (!form) return;
  const ZH = document.body.dataset.lang === "zh";
  const T = ZH ? {
    notOpen: "反馈表尚未开放。（教师：请在 feedback/config.js 中填写 Formspree 表单 ID。）",
    sending: "正在提交…", send: "提交反馈",
    thanks: "谢谢！你的反馈已提交给任课教师。",
    another: "再提交一条反馈",
    empty: "请至少选择一个评分，或写下一些意见。",
    failed: "提交没有成功：", offline: "无法连接到表单服务。请检查网络后重试，或稍后再提交。",
    limit: "提交太频繁，请过一分钟再试。",
    general: "整门课程", competition: "课程竞赛", kg: "课程知识图谱", site: "网站或技术问题", module: "模块",
  } : {
    notOpen: "The feedback form is not open yet. (Instructor: add your Formspree form ID in feedback/config.js.)",
    sending: "Sending…", send: "Send feedback",
    thanks: "Thank you! Your feedback has been sent to the instructor.",
    another: "Send another response",
    empty: "Please choose a rating or write a comment.",
    failed: "Your feedback was not sent: ", offline: "Could not reach the form service. Check your connection and try again.",
    limit: "Too many submissions just now. Please try again in a minute.",
    general: "The course overall", competition: "Class competition", kg: "Course knowledge graph", site: "Website or technical problem", module: "Module",
  };

  // Topic list: course, each module, competition, knowledge graph, website.
  const about = form.querySelector("#fb-about");
  const opts = [["general", T.general]]
    .concat((window.COURSE_MODULES || []).map((m) => [m.slug, `${T.module} ${m.n}: ${ZH ? m.zh : m.title}`]))
    .concat([["competition", T.competition], ["knowledge-graph", T.kg], ["website", T.site]]);
  opts.forEach(([v, label]) => { const o = document.createElement("option"); o.value = v; o.textContent = label; about.appendChild(o); });
  const want = new URLSearchParams(location.search).get("about");
  if (want && opts.some((o) => o[0] === want)) about.value = want;

  const status = document.getElementById("fb-status");
  const show = (cls, text) => { status.className = "fb-status " + cls; status.textContent = text; status.hidden = false; };
  const button = form.querySelector("button[type=submit]");
  const fields = form.querySelector("fieldset");

  let id = String((window.FEEDBACK && window.FEEDBACK.formspreeId) || "").trim();
  const m = id.match(/formspree\.io\/f\/([A-Za-z0-9]+)/);
  if (m) id = m[1];
  if (!/^[A-Za-z0-9]+$/.test(id)) {
    fields.disabled = true;
    button.disabled = true;
    show("info", T.notOpen);
    return;
  }
  form.action = "https://formspree.io/f/" + id;
  form.querySelector("[name=page]").value = location.href.split("?")[0];

  form.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const data = new FormData(form);
    const text = ["helpful", "improve"].map((k) => String(data.get(k) || "").trim()).join("");
    if (!data.get("rating") && !text) { show("err", T.empty); return; }
    const topic = about.options[about.selectedIndex].textContent;
    data.set("_subject", (ZH ? "课程反馈：" : "Course feedback: ") + topic);
    data.set("topic", topic);
    button.disabled = true;
    button.textContent = T.sending;
    status.hidden = true;
    try {
      const res = await fetch(form.action, { method: "POST", body: data, headers: { Accept: "application/json" } });
      if (res.ok) {
        form.reset();
        if (want) about.value = want;
        fields.hidden = true;
        button.hidden = true;
        show("ok", T.thanks);
        const again = document.createElement("button");
        again.type = "button"; again.className = "btn ghost"; again.textContent = T.another;
        again.addEventListener("click", () => { fields.hidden = false; button.hidden = false; again.remove(); status.hidden = true; });
        status.after(again);
      } else if (res.status === 429) {
        show("err", T.limit);
      } else {
        let msg = "HTTP " + res.status;
        try { const j = await res.json(); if (j.errors && j.errors.length) msg = j.errors.map((e) => e.message).join("; "); else if (j.error) msg = j.error; } catch (e) { /* not JSON */ }
        show("err", T.failed + msg);
      }
    } catch (e) {
      show("err", T.offline);
    } finally {
      button.disabled = false;
      button.textContent = T.send;
    }
  });
})();
