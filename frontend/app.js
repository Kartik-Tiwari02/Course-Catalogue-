/* Graphic Era – Course Information Catalogue
   One script shared by every page. Each feature runs only if its markup exists. */
(() => {
  "use strict";

  const courses = window.COURSES || [];
  const programmes = window.PROGRAMMES || [];
  const params = new URLSearchParams(location.search);
  const page = document.body.dataset.page;

  /* ---------- helpers ---------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) =>
    String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const typeLabel = (t) => (t === "Core" ? "Compulsory" : "Elective");
  const badge = (t) => `<span class="badge badge-${t === "Core" ? "core" : "elective"}">${typeLabel(t)}</span>`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const courseById = (id) => id ? courses.find((c) => c.id === id || c.legacyId === id) : undefined;
  const programmeById = (id) => programmes.find((p) => p.id === id);
  const byCode = (a, b) => a.id.localeCompare(b.id, undefined, { numeric: true });
  const sum = (list, key) => list.some((c) => c[key] == null)
    ? "—" : list.reduce((t, c) => t + Number(c[key]), 0);
  const creditValue = (c) => c.credits == null ? "—" : c.credits;

  const store = {
    get(area, key, fallback) {
      try {
        const raw = window[area].getItem(key);
        return raw === null ? fallback : raw;
      } catch {
        return fallback;
      }
    },
    set(area, key, value) {
      try {
        window[area].setItem(key, value);
      } catch {
        /* storage unavailable – ignore */
      }
    },
  };

  /* ---------- theme ---------- */
  const themeButton = $(".theme-toggle");
  const applyTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    if (!themeButton) return;
    themeButton.textContent = theme === "dark" ? "Light mode" : "Dark mode";
    themeButton.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
  };
  applyTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  themeButton?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    store.set("localStorage", "catalogue-theme", next);
    applyTheme(next);
  });

  /* ---------- mobile menu ---------- */
  const menuButton = $(".menu-toggle");
  const navLinks = $("#site-nav");
  const setMenu = (open) => {
    navLinks.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", String(open));
    menuButton.textContent = open ? "Close" : "Menu";
  };
  menuButton?.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navLinks?.classList.contains("open")) {
      setMenu(false);
      menuButton.focus();
    }
  });

  /* ---------- compare store (max 3, kept for the browser tab) ---------- */
  const MAX_COMPARE = 3;
  const compare = {
    ids() {
      try {
        return JSON.parse(store.get("sessionStorage", "compareCourses", "[]")).filter(courseById);
      } catch {
        return [];
      }
    },
    save(ids) {
      store.set("sessionStorage", "compareCourses", JSON.stringify(ids));
      document.dispatchEvent(new CustomEvent("compare:change"));
    },
    has: (id) => compare.ids().includes(id),
    add(id) {
      const ids = compare.ids();
      if (ids.includes(id)) return "exists";
      if (ids.length >= MAX_COMPARE) return "full";
      compare.save([...ids, id]);
      return "added";
    },
    remove(id) {
      compare.save(compare.ids().filter((x) => x !== id));
    },
    clear: () => compare.save([]),
  };

  function initTray() {
    const tray = $("#compare-tray");
    if (!tray) return;
    const render = () => {
      const ids = compare.ids();
      tray.classList.toggle("show", ids.length > 0);
      document.body.classList.toggle("tray-open", ids.length > 0);
      tray.inert = ids.length === 0;
      $("#tray-label").textContent = `Compare (${ids.length}/${MAX_COMPARE})`;
      $("#tray-items").innerHTML = ids
        .map((id) => {
          const c = courseById(id);
          return `<span class="tray-chip">${esc(c.id)} · ${esc(c.short)}<button type="button" data-tray-remove="${esc(id)}" aria-label="Remove ${esc(c.title)} from comparison">×</button></span>`;
        })
        .join("");
      const go = $("#tray-go");
      go.textContent = ids.length < 2 ? "Add one more to compare" : `Compare ${ids.length} courses`;
      go.setAttribute("aria-disabled", String(ids.length < 2));
      go.style.opacity = ids.length < 2 ? ".7" : "1";
      go.tabIndex = 0;
    };
    $("#tray-items").addEventListener("click", (e) => {
      const b = e.target.closest("[data-tray-remove]");
      if (b) compare.remove(b.dataset.trayRemove);
    });
    $("#tray-clear").addEventListener("click", compare.clear);
    $("#tray-go").addEventListener("click", (e) => {
      if (compare.ids().length < 2) {
        e.preventDefault();
        $("#tray-label").textContent = "Select at least 2 courses to compare";
      }
    });
    document.addEventListener("compare:change", render);
    render();
  }

  function syncCompareButtons(root = document) {
    $$("[data-compare]", root).forEach((btn) => {
      const on = compare.has(btn.dataset.compare);
      btn.setAttribute("aria-pressed", String(on));
      btn.textContent = on ? "Added" : "Compare";
    });
  }
  document.addEventListener("compare:change", () => syncCompareButtons());
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-compare]");
    if (!btn) return;
    const id = btn.dataset.compare;
    if (compare.has(id)) return compare.remove(id);
    if (compare.add(id) === "full") {
      btn.textContent = "Max 3 courses";
      setTimeout(() => syncCompareButtons(), 1800);
    }
  });

  /* ---------- shared renderers ---------- */
  function courseCard(c) {
    return `<article class="course-card">
      <a class="course-image" href="course.html?id=${esc(c.id)}" style="background-image:url('${esc(c.image)}')" aria-hidden="true" tabindex="-1">${badge(c.type)}</a>
      <div class="course-card-body">
        <div class="course-meta"><span>${esc(c.id)}</span><span>Semester ${c.semester}</span></div>
        <h2><a href="course.html?id=${esc(c.id)}">${esc(c.title)}</a></h2>
        <p class="course-programme">${esc(c.programName)}</p>
        <p class="course-objective">${esc(c.objective)}</p>
        <ul class="chips" aria-label="Topics">${c.topics.slice(0, 3).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        <div class="course-card-bottom">
          <span><b>${creditValue(c)}</b> credits</span>
          <div class="card-actions">
            <button class="compare-toggle" type="button" data-compare="${esc(c.id)}" aria-pressed="false">Compare</button>
            <a class="details-link" href="course.html?id=${esc(c.id)}">Details<span class="visually-hidden"> for ${esc(c.title)}</span></a>
          </div>
        </div>
      </div>
    </article>`;
  }

  function courseTable(list, caption) {
    const rows = [...list]
      .sort((a, b) => a.semester - b.semester || byCode(a, b))
      .map(
        (c) => `<tr>
          <th scope="row"><a href="course.html?id=${esc(c.id)}">${esc(c.id)}</a></th>
          <td>${esc(c.title)}</td>
          <td>${esc(c.programName)}</td>
          <td class="num">${c.semester}</td>
          <td class="num">${creditValue(c)}</td>
        </tr>`
      )
      .join("");
    return `<div class="table-wrap" tabindex="0" role="region" aria-label="${esc(caption)}">
      <table class="data-table">
        <caption>${esc(caption)}</caption>
        <thead><tr><th scope="col">Code</th><th scope="col">Course</th><th scope="col">Programme</th><th scope="col" class="num">Semester</th><th scope="col" class="num">Credits</th></tr></thead>
        <tbody>${rows || `<tr><td colspan="5">No courses in this selection.</td></tr>`}</tbody>
      </table></div>`;
  }

  const programmeStats = (p) => {
    const own = courses.filter((c) => c.program === p.id);
    return {
      own,
      total: own.length,
      core: own.filter((c) => c.type === "Core").length,
      elective: own.filter((c) => c.type === "Elective").length,
      credits: sum(own, "credits"),
    };
  };

  /* ---------- home: slideshow, stats, programme cards ---------- */
  function initHome() {
    const slides = $$(".hero-slide");
    if (slides.length) {
      let current = 0;
      let playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
      let timer;
      const counter = $(".slide-counter");
      const pauseBtn = $(".slide-pause");
      const show = (i) => {
        current = (i + slides.length) % slides.length;
        slides.forEach((s, n) => s.classList.toggle("current", n === current));
        counter.textContent = `${String(current + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      };
      const schedule = () => {
        clearInterval(timer);
        if (playing) timer = setInterval(() => show(current + 1), 6000);
        pauseBtn.textContent = playing ? "Pause" : "Play";
        pauseBtn.setAttribute("aria-label", playing ? "Pause slideshow" : "Play slideshow");
      };
      $(".slide-prev").addEventListener("click", () => { show(current - 1); schedule(); });
      $(".slide-next").addEventListener("click", () => { show(current + 1); schedule(); });
      pauseBtn.addEventListener("click", () => { playing = !playing; schedule(); });
      show(0);
      schedule();
    }

    const stats = $("#home-stats");
    if (stats) {
      const items = [
        [programmes.length, "Programmes"],
        [courses.length, "Courses listed"],
        [courses.filter((c) => c.type === "Core").length, "Compulsory courses"],
        [courses.filter((c) => c.type === "Elective").length, "Elective courses"],
      ];
      stats.innerHTML = items.map(([n, label]) => `<div class="stat"><b>${n}</b><span>${label}</span></div>`).join("");
    }

    const cards = $("#home-programmes");
    if (cards) {
      cards.innerHTML = programmes
        .map((p) => {
          const s = programmeStats(p);
          return `<a class="programme-card" href="programmes.html?program=${esc(p.id)}">
            <span class="degree">${esc(p.abbr)}</span>
            <h3>${esc(p.name)}</h3>
            <span class="count">${plural(s.total, "course")} · ${p.semesters} semesters</span>
          </a>`;
        })
        .join("");
    }
  }

  /* ---------- courses page ---------- */
  function initCourseList() {
    const search = $("#course-search");
    if (!search) return;
    const program = $("#program-filter");
    const semester = $("#semester-filter");
    const type = $("#type-filter");
    const sort = $("#sort-by");
    const list = $("#course-list");
    const maxSem = Math.max(...programmes.map((p) => p.semesters));

    program.innerHTML =
      '<option value="">All programmes</option>' +
      programmes.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    semester.innerHTML =
      '<option value="">All semesters</option>' +
      Array.from({ length: maxSem }, (_, i) => `<option value="${i + 1}">Semester ${i + 1}</option>`).join("");

    program.value = programmeById(params.get("program")) ? params.get("program") : "";
    semester.value = params.get("semester") || "";
    type.value = ["Core", "Elective"].includes(params.get("type")) ? params.get("type") : "";
    search.value = params.get("q") || "";

    const progOrder = (c) => programmes.findIndex((p) => p.id === c.program);
    const sorters = {
      programme: (a, b) => progOrder(a) - progOrder(b) || a.semester - b.semester || byCode(a, b),
      semester: (a, b) => a.semester - b.semester || byCode(a, b),
      code: byCode,
      title: (a, b) => a.title.localeCompare(b.title),
      credits: (a, b) => b.credits - a.credits || byCode(a, b),
    };

    const render = () => {
      const q = search.value.trim().toLowerCase();
      const found = courses
        .filter(
          (c) =>
            (!program.value || c.program === program.value) &&
            (!semester.value || c.semester === Number(semester.value)) &&
            (!type.value || c.type === type.value) &&
            (!q || [c.id, c.title, c.short, c.programName, ...c.topics].join(" ").toLowerCase().includes(q))
        )
        .sort(sorters[sort.value]);
      const filtered = q || program.value || semester.value || type.value;
      $("#result-count").innerHTML = `Showing <strong>${found.length}</strong> of ${courses.length} courses`;
      $("#reset-top").hidden = !filtered;
      $("#no-results").hidden = found.length > 0;
      list.hidden = found.length === 0;
      list.innerHTML = found.map(courseCard).join("");
      syncCompareButtons(list);
    };

    const reset = () => {
      search.value = "";
      program.value = semester.value = type.value = "";
      sort.value = "programme";
      render();
      search.focus();
    };
    [search].forEach((el) => el.addEventListener("input", render));
    [program, semester, type, sort].forEach((el) => el.addEventListener("change", render));
    $("#reset-filters").addEventListener("click", reset);
    $("#reset-top").addEventListener("click", reset);
    document.addEventListener("keydown", (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if ((e.key === "/" && !typing) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) {
        e.preventDefault();
        search.focus();
      }
    });
    render();
  }

  /* ---------- course detail ---------- */
  function initDetail() {
    const root = $("#course-detail");
    if (!root) return;
    const c = courseById(params.get("id"));
    if (!c) {
      document.title = "Course not found | Graphic Era Course Catalogue";
      root.innerHTML = `<section class="section"><div class="wrap">
        <h1>Course not found</h1>
        <p class="lead">We could not find a course with that code. It may have been mistyped.</p>
        <p><a class="button button-primary" href="courses.html">Return to all courses</a></p></div></section>`;
      return;
    }
    document.title = `${c.title} | Graphic Era Course Catalogue`;

    const prereqCourse = courseById(c.prerequisiteId);
    const prereq =
      c.prerequisites === "None"
        ? `<div class="callout"><p>No prerequisites are listed for this course.</p></div>`
        : `<div class="callout"><p>${
            prereqCourse
              ? c.publishedPrerequisite
                ? `<a href="course.html?id=${esc(prereqCourse.id)}">${esc(c.prerequisites)}</a>`
                : `Recommended preparation includes <a href="course.html?id=${esc(prereqCourse.id)}">${esc(prereqCourse.title)}</a>. Formal prerequisites are not specified in the source listing.`
              : esc(c.prerequisites)
          }</p></div>`;

    const related = courses
      .filter((x) => x.program === c.program && x.semester === c.semester && x.id !== c.id)
      .sort(byCode)
      .slice(0, 4);

    const record = [
      ["Course code", esc(c.sourceCode || c.id)],
      ["Credits", creditValue(c)],
      ["Semester", c.semester],
      ["Course type", badge(c.type)],
      ["Programme", esc(c.programName)],
    ]
      .map(([k, v]) => `<div class="record-row"><span>${k}</span><b>${v}</b></div>`)
      .join("");

    root.innerHTML = `
      <section class="detail-hero" style="--detail-photo:url('${esc(c.detailImage)}')">
        <div class="wrap">
          <nav class="breadcrumb" aria-label="Breadcrumb"><a href="index.html">Catalogue home</a><span aria-hidden="true">/</span><a href="courses.html">Courses</a><span aria-hidden="true">/</span><span aria-current="page">${esc(c.id)}</span></nav>
          <span class="course-code">${esc(c.id)} · ${esc(c.programName)}</span>
          <h1>${esc(c.title)}</h1>
          <p>${esc(c.objective)}</p>
        </div>
      </section>
      <section class="section">
        <div class="wrap detail-layout">
          <article>
            <h2>Course objectives</h2>
            <p class="lead">${esc(c.objective)}</p>
            <h2>Topics covered</h2>
            <ul class="check-list topic-list">${c.topics.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
            <h2>Learning outcomes</h2>
            <ul class="check-list">${c.outcomes.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
            <h2>Assessment</h2>
            <p>${esc(c.assessment)}.</p>
            <h2>Prerequisites</h2>
            ${prereq}
            ${
              related.length
                ? `<div class="related"><h2 style="margin-top:0">Also in semester ${c.semester}</h2>
                   <ul class="related-list">${related
                     .map((r) => `<li><a href="course.html?id=${esc(r.id)}"><b>${esc(r.title)}</b><small>${esc(r.id)} · ${creditValue(r)} credits · ${typeLabel(r.type)}</small></a></li>`)
                     .join("")}</ul></div>`
                : ""
            }
          </article>
          <aside class="detail-aside" aria-label="Course record">
            <h2>At a glance</h2>
            ${record}
            <div class="aside-actions">
              <button class="button button-outline" type="button" data-compare="${esc(c.id)}" aria-pressed="false">Compare</button>
              <a class="button button-primary" href="enquiry.html?course=${esc(c.id)}">Ask about this course</a>
              <a class="link-arrow" href="courses.html">← Back to all courses</a>
            </div>
            <p class="record-note">${c.offering ? `Offered within ${esc(c.offering)}. ` : ""}<a href="${esc(c.source)}">GEU course listing</a>${c.schemeUrl ? ` · <a href="${esc(c.schemeUrl)}">Teaching scheme</a>` : ""}. Study summaries and suggested preparation are editorial. Published prerequisites are shown where available. Catalogue IDs are used where codes are unavailable.</p>
          </aside>
        </div>
      </section>`;
    syncCompareButtons(root);
  }

  /* ---------- programmes page ---------- */
  function initProgrammes() {
    const totals = $("#totals-wrap");
    if (!totals) return;

    let selected = programmeById(params.get("program")) ? params.get("program") : programmes[0].id;
    let view = params.get("view") === "semester" ? "semester" : "programme";

    const renderTotals = () => {
      const rows = programmes
        .map((p) => {
          const s = programmeStats(p);
          return `<tr class="${p.id === selected ? "is-selected" : ""}">
            <th scope="row">${esc(p.name)}<br><span class="muted" style="font-weight:400;font-size:.875rem">${esc(p.abbr)}</span></th>
            <td class="num">${p.semesters}</td>
            <td class="num"><b>${s.total}</b></td>
            <td class="num">${s.core}</td>
            <td class="num">${s.elective}</td>
            <td class="num">${s.credits}</td>
            <td><a href="programmes.html?program=${esc(p.id)}" data-pick="${esc(p.id)}">View courses<span class="visually-hidden"> in ${esc(p.name)}</span></a></td>
          </tr>`;
        })
        .join("");
      totals.innerHTML = `<table class="data-table">
        <caption>Number of courses in each programme</caption>
        <thead><tr><th scope="col">Programme</th><th scope="col" class="num">Semesters</th><th scope="col" class="num">Total courses</th><th scope="col" class="num">Compulsory</th><th scope="col" class="num">Elective</th><th scope="col" class="num">Total credits</th><th scope="col"><span class="visually-hidden">Action</span></th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><th scope="row">All programmes</th><td></td><td class="num">${courses.length}</td><td class="num">${courses.filter((c) => c.type === "Core").length}</td><td class="num">${courses.filter((c) => c.type === "Elective").length}</td><td class="num">${sum(courses, "credits")}</td><td></td></tr></tfoot>
      </table>`;
    };

    const renderTabs = () => {
      $("#programme-switch").innerHTML = programmes
        .map(
          (p) =>
            `<button class="programme-tab" type="button" role="tab" id="tab-${esc(p.id)}" data-program="${esc(p.id)}" aria-selected="${p.id === selected}" aria-controls="programme-panel" tabindex="${p.id === selected ? 0 : -1}"><b>${esc(p.id)}</b><span>${plural(programmeStats(p).total, "course")}</span></button>`
        )
        .join("");
    };

    const renderPanel = () => {
      const p = programmeById(selected);
      const s = programmeStats(p);
      $("#programme-panel").setAttribute("aria-labelledby", `tab-${selected}`);
      const cards = Array.from({ length: p.semesters }, (_, i) => i + 1)
        .filter((n) => s.own.some((c) => c.semester === n))
        .map((n) => {
          const group = s.own.filter((c) => c.semester === n).sort(byCode);
          return `<section class="semester-card" aria-labelledby="sem-${n}">
            <div class="semester-head"><h3 id="sem-${n}">Semester ${n}</h3><span>${plural(group.length, "course")} · ${sum(group, "credits")} credits</span></div>
            <ul class="semester-courses">${group
              .map(
                (c) => `<li><a href="course.html?id=${esc(c.id)}"><span class="title">${esc(c.title)}</span>${badge(c.type)}<small>${esc(c.id)} · ${creditValue(c)} credits</small></a></li>`
              )
              .join("")}</ul></section>`;
        })
        .join("");
      const covered = new Set(s.own.map((c) => c.semester)).size;
      $("#programme-panel").innerHTML = `
        <div class="panel-head">
          <div><h2>${esc(p.name)}</h2><p>${esc(p.description)}</p></div>
          <p><strong>${plural(s.total, "course")}</strong> · ${s.core} compulsory · ${s.elective} elective · ${p.semesters} semesters</p>
        </div>
        <div class="semester-grid">${cards}</div>
        <p class="hint" style="margin-top:16px">Showing ${plural(covered, "semester")} out of ${p.semesters}. Elective options are listed alongside compulsory courses.</p>`;
    };

    const renderSemesterView = () => {
      const maxSem = Math.max(...programmes.map((p) => p.semesters));
      $("#view-semester").innerHTML = Array.from({ length: maxSem }, (_, i) => i + 1)
        .filter((n) => courses.some((c) => c.semester === n))
        .map((n) => {
          const group = courses.filter((c) => c.semester === n).sort((a, b) => a.program.localeCompare(b.program) || byCode(a, b));
          const rows = group
            .map((c) => `<tr><th scope="row"><a href="course.html?id=${esc(c.id)}">${esc(c.id)}</a></th><td>${esc(c.title)}</td><td>${esc(c.programName)}</td><td>${badge(c.type)}</td><td class="num">${c.credits}</td></tr>`)
            .join("");
          return `<section class="semester-block"><div class="table-wrap" tabindex="0" role="region" aria-label="Semester ${n} courses"><table class="data-table">
            <caption>Semester ${n} · ${plural(group.length, "course")}</caption>
            <thead><tr><th scope="col">Code</th><th scope="col">Course</th><th scope="col">Programme</th><th scope="col">Type</th><th scope="col" class="num">Credits</th></tr></thead>
            <tbody>${rows}</tbody></table></div></section>`;
        })
        .join("");
    };

    const setView = (v) => {
      view = v;
      $("#view-programme").hidden = v !== "programme";
      $("#view-semester").hidden = v !== "semester";
      $$(".segmented button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === v)));
    };

    const select = (id, focusTab = false) => {
      selected = id;
      renderTotals();
      renderTabs();
      renderPanel();
      if (focusTab) $(`#tab-${id}`).focus();
    };

    totals.addEventListener("click", (e) => {
      const a = e.target.closest("[data-pick]");
      if (!a) return;
      e.preventDefault();
      setView("programme");
      select(a.dataset.pick);
      $("#programme-switch").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("#programme-switch").addEventListener("click", (e) => {
      const b = e.target.closest("[data-program]");
      if (b) select(b.dataset.program);
    });
    $("#programme-switch").addEventListener("keydown", (e) => {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys)) return;
      e.preventDefault();
      const i = programmes.findIndex((p) => p.id === selected);
      select(programmes[(i + keys[e.key] + programmes.length) % programmes.length].id, true);
    });
    $$(".segmented button").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

    renderSemesterView();
    select(selected);
    setView(view);
  }

  /* ---------- core & elective page ---------- */
  function initTypes() {
    const summary = $("#type-summary");
    if (!summary) return;
    const filter = $("#type-programme");
    filter.innerHTML =
      '<option value="">All programmes</option>' +
      programmes.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join("");
    if (programmeById(params.get("program"))) filter.value = params.get("program");

    const render = () => {
      const pool = courses.filter((c) => !filter.value || c.program === filter.value);
      const core = pool.filter((c) => c.type === "Core");
      const elective = pool.filter((c) => c.type === "Elective");
      summary.innerHTML = `
        <div class="type-card core"><h2>Compulsory (core) courses</h2><b>${core.length}</b><p>Required for the degree. Every student in the programme takes these.</p></div>
        <div class="type-card elective"><h2>Elective courses</h2><b>${elective.length}</b><p>Chosen from the available options to suit your interests and goals.</p></div>`;
      $("#core-block").innerHTML = courseTable(core, `Compulsory courses (${core.length})`);
      $("#elective-block").innerHTML = elective.length
        ? courseTable(elective, `Elective courses (${elective.length})`)
        : `<div class="empty-state"><h2>No electives listed</h2><p>This programme has no elective courses in the sample records.</p></div>`;
    };
    filter.addEventListener("change", render);
    render();
  }

  /* ---------- compare page ---------- */
  function initCompare() {
    const root = $("#comparison");
    const select = $("#compare-select");
    if (!root || !select) return;
    const status = $("#compare-status");

    select.innerHTML =
      '<option value="">Select a course…</option>' +
      programmes
        .map((p) => {
          const own = courses.filter((c) => c.program === p.id).sort(byCode);
          return own.length
            ? `<optgroup label="${esc(p.name)}">${own.map((c) => `<option value="${esc(c.id)}">${esc(c.id)} – ${esc(c.title)}</option>`).join("")}</optgroup>`
            : "";
        })
        .join("");

    const render = () => {
      const picked = compare.ids().map(courseById);
      if (picked.length < 2) {
        root.innerHTML = `<div class="empty-state">
          <h2>${picked.length ? "Add one more course" : "No courses selected yet"}</h2>
          <p>Choose at least two courses to compare, using the menu above or the “Compare” button on any course card.</p>
          <a class="button button-primary" href="courses.html">Browse courses</a></div>`;
        if (!picked.length) return;
      }
      const row = (label, fn) => `<tr><th scope="row">${label}</th>${picked.map((c) => `<td>${fn(c)}</td>`).join("")}</tr>`;
      const table = `<div class="table-wrap" tabindex="0" role="region" aria-label="Course comparison table">
        <table class="data-table compare-table">
          <caption>Comparing ${plural(picked.length, "course")}</caption>
          <thead><tr><th scope="col"><span class="visually-hidden">Field</span></th>${picked
            .map((c) => `<th scope="col"><span class="compare-head-code">${esc(c.id)}</span><span class="compare-head-title">${esc(c.title)}</span><button class="remove-compare" type="button" data-remove="${esc(c.id)}">Remove<span class="visually-hidden"> ${esc(c.title)}</span></button></th>`)
            .join("")}</tr></thead>
          <tbody>
            ${row("Programme", (c) => esc(c.programName))}
            ${row("Semester", (c) => c.semester)}
          ${row("Credits", (c) => creditValue(c))}
            ${row("Course type", (c) => badge(c.type))}
            ${row("Prerequisites", (c) => esc(c.prerequisites))}
            ${row("Objective", (c) => esc(c.objective))}
            ${row("Topics", (c) => `<ul>${c.topics.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`)}
            ${row("Assessment", (c) => esc(c.assessment))}
            ${row("Full details", (c) => `<a href="course.html?id=${esc(c.id)}">View ${esc(c.id)}</a>`)}
          </tbody></table></div>
        <p style="margin-top:20px"><button class="button button-outline" id="compare-clear" type="button">Clear comparison</button></p>`;
      if (picked.length >= 2) root.innerHTML = table;
      else root.insertAdjacentHTML("beforeend", `<p style="margin-top:20px"><button class="button button-outline" id="compare-clear" type="button">Clear selection</button></p>`);
    };

    $("#compare-add-btn").addEventListener("click", () => {
      if (!select.value) {
        status.textContent = "Select a course first.";
        return;
      }
      const result = compare.add(select.value);
      const c = courseById(select.value);
      status.textContent =
        result === "added" ? `${c.title} added.` : result === "exists" ? `${c.title} is already in the comparison.` : `You can compare up to ${MAX_COMPARE} courses. Remove one to add another.`;
      select.value = "";
    });
    root.addEventListener("click", (e) => {
      const r = e.target.closest("[data-remove]");
      if (r) compare.remove(r.dataset.remove);
      if (e.target.closest("#compare-clear")) compare.clear();
    });
    document.addEventListener("compare:change", render);
    render();
  }

  /* ---------- enquiry form ---------- */
  function initEnquiry() {
    const form = $("#enquiry-form");
    if (!form) return;
    const select = $("#subject");
    programmes.forEach((p) => {
      const own = courses.filter((c) => c.program === p.id).sort(byCode);
      if (!own.length) return;
      select.insertAdjacentHTML(
        "beforeend",
        `<optgroup label="${esc(p.name)}">${own.map((c) => `<option value="${esc(c.id)}">${esc(c.title)} (${esc(c.id)})</option>`).join("")}</optgroup>`
      );
    });
    const pre = params.get("course") || params.get("subject");
    if (courseById(pre)) select.value = pre;

    const summary = $("#form-summary");
    const fields = {
      name: { el: $("#name"), check: (v) => (v.length < 2 ? "Enter your name (at least 2 characters)." : "") },
      email: {
        el: $("#email"),
        check: (v) => (!v ? "Enter your email address." : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "Enter a valid email address, for example you@example.com." : ""),
      },
      message: { el: $("#message"), check: (v) => (v.length < 10 ? "Enter your question (at least 10 characters)." : "") },
    };
    const validate = (key) => {
      const f = fields[key];
      const msg = f.check(f.el.value.trim());
      $(`#${key}-error`).textContent = msg;
      f.el.setAttribute("aria-invalid", String(Boolean(msg)));
      return msg;
    };
    Object.keys(fields).forEach((k) => {
      fields[k].el.addEventListener("blur", () => validate(k));
      fields[k].el.addEventListener("input", () => fields[k].el.getAttribute("aria-invalid") === "true" && validate(k));
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const errors = Object.keys(fields).map((k) => [k, validate(k)]).filter(([, m]) => m);
      if (errors.length) {
        summary.hidden = false;
        summary.textContent = `Please fix ${plural(errors.length, "field")} before sending.`;
        fields[errors[0][0]].el.focus();
        return;
      }
      summary.hidden = true;
      const name = fields.name.el.value.trim();
      const email = fields.email.el.value.trim();
      const message = fields.message.el.value.trim();
      const course = courseById(select.value);
      const subject = "Course enquiry" + (course ? ` - ${course.title}` : "");
      const body = `Name: ${name}\nEmail: ${email}\nCourse: ${course ? `${course.title} (${course.id})` : "Not selected"}\n\n${message}`;
      const href = `mailto:enquiry@geu.ac.in?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

      const done = $("#form-success");
      done.innerHTML = `<h2>Your enquiry is ready</h2>
        <p>Your email app should open with the message below. If it does not, <a href="${href}">open the email manually</a> or write to enquiry@geu.ac.in.</p>
        <dl><dt>From</dt><dd>${esc(name)} (${esc(email)})</dd><dt>Course</dt><dd>${esc(course ? `${course.title} (${course.id})` : "Not selected")}</dd><dt>Question</dt><dd>${esc(message)}</dd></dl>
        <button class="button button-outline" id="enquiry-again" type="button">Write another enquiry</button>`;
      form.hidden = true;
      done.hidden = false;
      done.focus();
      $("#enquiry-again").addEventListener("click", () => {
        form.reset();
        form.hidden = false;
        done.hidden = true;
        $("#name").focus();
      });
      location.href = href;
    });
  }

  /* ---------- run ---------- */
  initTray();
  initHome();
  initCourseList();
  initDetail();
  initProgrammes();
  initTypes();
  initCompare();
  initEnquiry();
})();
