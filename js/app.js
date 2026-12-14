/**
 * ============================================================================
 * Student Academic Performance Analyzer (SAPA) — Dual-Role Frontend Controller
 * Group 5 • MATH 018 Academic Platform
 * ============================================================================
 * Preserves the Group 5 UI/UX and existing Professor academic management
 * workflows with direct Student/Professor Role Selection, a Student Portal
 * (Subjects, Granular Assessments, Configurable GWA Calculator, Personal
 * Analytics), and Professor Analytics & Reports.
 *
 * All workspace records and UI preferences are stored locally in the browser
 * via window.localStorage with zero backend or authentication dependencies.
 */

(function (globalScope) {
  "use strict";

  const LA = globalScope.LinearAlgebra;
  const API = globalScope.SAPA_API;

  if (!LA || !API || typeof document === "undefined") {
    return;
  }

  /* ==========================================================================
     SECTION 1: APPLICATION STATE & METADATA
     ========================================================================== */

  const PREFS_KEY = "sapa_ui_prefs_v2"; // UI dropdown preferences
  const ACTIVE_ROLE_SESSION_KEY = "sapa_active_role";

  const STUDENT_VIEWS = [
    "stu-dashboard",
    "stu-subjects",
    "stu-assessments",
    "stu-gwa",
    "stu-analytics",
    "profile"
  ];

  const PROFESSOR_VIEWS = [
    "prof-dashboard",
    "students",
    "subjects",
    "grades",
    "analysis",
    "prof-reports",
    "profile"
  ];

  const VIEW_METADATA = {
    "stu-dashboard": {
      title: "Student Dashboard",
      subtitle: "Your personal GWA, subject grades, recent assessments, and pending items"
    },
    "stu-subjects": {
      title: "My Subjects",
      subtitle: "Manage your enrolled courses, credit units, and customizable grading weights"
    },
    "stu-assessments": {
      title: "My Scores & Assessments",
      subtitle: "Record quizzes, activities, projects, and exams with automatic grade estimation"
    },
    "stu-gwa": {
      title: "GWA Calculator",
      subtitle: "Calculate your General Weighted Average with configurable grading conversion scales"
    },
    "stu-analytics": {
      title: "Student Analytics",
      subtitle: "Private performance trends, subject strengths, and areas needing improvement"
    },
    "prof-dashboard": {
      title: "Professor Dashboard",
      subtitle: "Overview of student records, class averages, and recent grade updates"
    },
    students: {
      title: "Student Management",
      subtitle: "View, search, filter, register, and inspect student academic profiles"
    },
    subjects: {
      title: "Subject Management",
      subtitle: "Manage subjects, credit units, academic periods, and 100% assessment weights"
    },
    grades: {
      title: "Grade Management",
      subtitle: "Record assessments, compute weighted grades, and publish official student grades"
    },
    analysis: {
      title: "Analytics & Mathematics",
      subtitle: "Class-wide performance, category averages, distribution, and academic support insights"
    },
    "prof-reports": {
      title: "Academic Reports",
      subtitle: "Generate printable and CSV-exportable class and student performance reports"
    },
    profile: {
      title: "My Profile",
      subtitle: "Manage your local profile details and workspace settings"
    }
  };

  let currentUser = null;
  let activeView = "";
  let confirmCallback = null;

  let studentData = null;
  let profData = null;

  let stuSubjectDraftCategories = getDefaultComponents();
  let profSubjectDraftComponents = getDefaultComponents();
  let scaleDraftTiers = [];

  function getDefaultComponents() {
    return [
      { id: "comp_1", name: "Quizzes", weight: 30 },
      { id: "comp_2", name: "Examinations", weight: 30 },
      { id: "comp_3", name: "Projects", weight: 40 }
    ];
  }

  function loadUiPrefs() {
    try {
      const raw = window.localStorage.getItem(PREFS_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function saveUiPref(key, value) {
    try {
      const prefs = loadUiPrefs();
      prefs[key] = value;
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  /* ==========================================================================
     SECTION 2: FORMATTING & UTILITY HELPERS
     ========================================================================== */

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatGrade(num) {
    if (num === null || num === undefined || !Number.isFinite(Number(num))) return "—";
    return Number(num).toFixed(2);
  }

  function formatScore(num) {
    if (num === null || num === undefined || !Number.isFinite(Number(num))) return "—";
    const n = Number(num);
    if (Math.abs(n - Math.round(n)) < 1e-9) return String(Math.round(n));
    return parseFloat(n.toFixed(2)).toString();
  }

  function formatDecimalWeight(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return "0.00";
    if (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6) return n.toFixed(2);
    return parseFloat(n.toFixed(4)).toString();
  }

  function formatTimestamp(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return "";
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
  }

  function setLoading(isLoading, message) {
    const el = document.getElementById("global-loader");
    const txt = document.getElementById("global-loader-text");
    if (txt && message) txt.textContent = message;
    if (el) el.classList.toggle("hidden", !isLoading);
  }

  function showToast(message, type) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast toast-" + (type || "success");
    toast.setAttribute("role", "status");
    toast.textContent = message;
    container.appendChild(toast);
    window.setTimeout(function () {
      toast.remove();
    }, 3500);
  }

  function openConfirmDialog(title, message, confirmLabel, onConfirm) {
    const modal = document.getElementById("confirm-modal");
    document.getElementById("confirm-modal-title").textContent = title;
    document.getElementById("confirm-modal-message").textContent = message;
    const okBtn = document.getElementById("confirm-modal-ok");
    okBtn.textContent = confirmLabel || "Confirm";
    confirmCallback = onConfirm;
    modal.classList.remove("hidden");
    okBtn.focus();
  }

  function closeConfirmDialog() {
    document.getElementById("confirm-modal").classList.add("hidden");
    confirmCallback = null;
  }

  function closeSidebarMobile() {
    document.getElementById("sidebar").classList.remove("open");
    document.getElementById("sidebar-backdrop").classList.remove("visible");
  }

  function openSidebarMobile() {
    document.getElementById("sidebar").classList.add("open");
    document.getElementById("sidebar-backdrop").classList.add("visible");
  }

  /* ==========================================================================
     SECTION 3: PUBLIC LANDING, ROLE SELECTION & SHELL ROUTING
     ========================================================================== */

  function showLandingScreen() {
    document.getElementById("landing-screen").classList.remove("hidden");
    document.getElementById("app-shell").classList.add("hidden");
  }

  function updateSidebarIdentity(user) {
    const isStudent = user.role === "student";
    document.getElementById("sidebar-user-name").textContent = user.fullName;
    document.getElementById("sidebar-storage-meta").textContent = isStudent
      ? `${user.studentCode || "Student"}${user.sectionOrDept ? " • " + user.sectionOrDept : ""}`
      : `${user.sectionOrDept || "Faculty"} • LocalStorage`;
  }

  async function enterRolePortal(role) {
    const normalizedRole = role === "professor" ? "professor" : "student";
    const user = API.getProfileForRole(normalizedRole);
    currentUser = user;
    setLoading(true, "Loading your workspace...");

    try {
      if (normalizedRole === "student") {
        profData = null;
        studentData = await API.getStudentBootstrap();
      } else {
        studentData = null;
        profData = await API.getProfessorBootstrap();
      }

      try {
        window.sessionStorage.setItem(ACTIVE_ROLE_SESSION_KEY, normalizedRole);
      } catch (_) {}

      document.getElementById("landing-screen").classList.add("hidden");
      document.getElementById("app-shell").classList.remove("hidden");

      const isStudent = normalizedRole === "student";
      document.getElementById("nav-student").classList.toggle("hidden", !isStudent);
      document.getElementById("nav-professor").classList.toggle("hidden", isStudent);

      document.getElementById("sidebar-role-subtitle").textContent = isStudent
        ? "Student Portal • Group 5"
        : "Professor Portal • Group 5";
      updateSidebarIdentity(user);
      document.getElementById("topbar-role-pill").textContent = isStudent
        ? "Student Portal"
        : "Professor Portal";

      if (isStudent) {
        resetStuSubjectForm();
        resetStuAssessmentForm();
        switchView("stu-dashboard");
      } else {
        resetProfStudentForm();
        resetProfSubjectForm();
        switchView("prof-dashboard");
      }
    } catch (err) {
      showToast(err.message || "Failed to load workspace.", "error");
      handleSwitchRole(true);
    } finally {
      setLoading(false);
    }
  }

  function handleSwitchRole(silent) {
    try {
      window.sessionStorage.removeItem(ACTIVE_ROLE_SESSION_KEY);
    } catch (_) {}
    currentUser = null;
    studentData = null;
    profData = null;
    activeView = "";
    closeSidebarMobile();
    showLandingScreen();
    if (!silent) {
      showToast("Switched back to role selection.", "success");
    }
  }

  function switchView(viewName) {
    if (!currentUser) return;
    const allowed = currentUser.role === "professor" ? PROFESSOR_VIEWS : STUDENT_VIEWS;
    if (allowed.indexOf(viewName) === -1) {
      showToast("Access denied: You do not have permission to view that section.", "error");
      viewName = allowed[0];
    }

    activeView = viewName;
    document.querySelectorAll(".view-section").forEach(function (sec) {
      sec.classList.toggle("active", sec.id === "view-" + viewName);
    });

    const activeNavId = currentUser.role === "professor" ? "nav-professor" : "nav-student";
    document.querySelectorAll(`#${activeNavId} .nav-item`).forEach(function (btn) {
      const isAct = btn.dataset.view === viewName;
      btn.classList.toggle("active", isAct);
      if (isAct) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });

    const meta = VIEW_METADATA[viewName] || { title: "Workspace", subtitle: "" };
    document.getElementById("page-title").textContent = meta.title;
    document.getElementById("page-subtitle").textContent = meta.subtitle;

    closeSidebarMobile();
    renderActiveView();
  }

  function renderActiveView() {
    if (!currentUser) return;
    if (currentUser.role === "student") {
      switch (activeView) {
        case "stu-dashboard": renderStudentDashboard(); break;
        case "stu-subjects": renderStudentSubjectsView(); break;
        case "stu-assessments": renderStudentAssessmentsView(); break;
        case "stu-gwa": renderStudentGwaView(); break;
        case "stu-analytics": renderStudentAnalyticsView(); break;
        case "profile": renderProfileView(); break;
      }
    } else {
      switch (activeView) {
        case "prof-dashboard": renderProfDashboard(); break;
        case "students": renderProfStudentsView(); break;
        case "subjects": renderProfSubjectsView(); break;
        case "grades": renderProfGradesView(); break;
        case "analysis": renderProfAnalysisView(); break;
        case "prof-reports": renderProfReportsView(); break;
        case "profile": renderProfileView(); break;
      }
    }
  }

  /* ==========================================================================
     SECTION 4: REUSABLE SVG CHARTS (PRESERVED VISUAL STYLE)
     ========================================================================== */

  function buildBarChartSvg(items, avgReference, labelSubtitleKey) {
    const count = items.length;
    if (count === 0) {
      return '<div class="empty-state"><p>No calculated grades available to chart yet.</p></div>';
    }

    const svgWidth = Math.max(460, count * 92 + 90);
    const svgHeight = 295;
    const margin = { top: 38, right: 24, bottom: 58, left: 48 };
    const plotW = svgWidth - margin.left - margin.right;
    const plotH = svgHeight - margin.top - margin.bottom;

    function yPos(val) {
      return margin.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;
    }

    let highestVal = -Infinity;
    items.forEach(function (r) {
      if (r.value > highestVal) highestVal = r.value;
    });

    const gridLines = [0, 20, 40, 60, 80, 100]
      .map(function (tick) {
        const y = yPos(tick);
        return `
          <line x1="${margin.left}" y1="${y}" x2="${svgWidth - margin.right}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
          <text x="${margin.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${tick}</text>`;
      })
      .join("");

    const slotW = plotW / count;
    const barW = Math.min(54, Math.max(24, slotW * 0.56));

    const barRects = items
      .map(function (item, idx) {
        const x = margin.left + idx * slotW + (slotW - barW) / 2;
        const y = yPos(item.value);
        const h = margin.top + plotH - y;
        let fill = "#1d4ed8";
        if (Math.abs(item.value - highestVal) < 1e-9 && count > 1) {
          fill = "#047857";
        } else if (avgReference !== null && item.value < avgReference) {
          fill = "#64748b";
        }

        const shortLabel = item.label.length > 14 ? item.label.slice(0, 13) + "…" : item.label;
        const subText = labelSubtitleKey && item[labelSubtitleKey] ? item[labelSubtitleKey] : "";

        return `
          <g>
            <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(h, 1)}" rx="4" fill="${fill}">
              <title>${escapeHtml(item.label)}: ${formatGrade(item.value)}%</title>
            </rect>
            <text x="${x + barW / 2}" y="${margin.top + plotH + 18}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(shortLabel)}</text>
            <text x="${x + barW / 2}" y="${margin.top + plotH + 34}" text-anchor="middle" font-size="10" fill="#94a3b8">${escapeHtml(subText)}</text>
          </g>`;
      })
      .join("");

    const barLabels = items
      .map(function (item, idx) {
        const x = margin.left + idx * slotW + (slotW - barW) / 2;
        const y = yPos(item.value);
        return `<text x="${x + barW / 2}" y="${y - 7}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">${formatGrade(item.value)}</text>`;
      })
      .join("");

    let avgLine = "";
    let avgLegend = "";
    if (avgReference !== null && Number.isFinite(avgReference)) {
      const avgY = yPos(avgReference);
      avgLine = `
        <line x1="${margin.left}" y1="${avgY}" x2="${svgWidth - margin.right}" y2="${avgY}" stroke="#dc2626" stroke-width="1.75" stroke-dasharray="6 4"/>
        <rect x="${svgWidth - margin.right - 108}" y="4" width="106" height="20" rx="4" fill="#fef2f2" stroke="#fecaca"/>
        <text x="${svgWidth - margin.right - 55}" y="17.5" text-anchor="middle" font-size="10.5" font-weight="700" fill="#b91c1c">Avg: ${formatGrade(avgReference)}</text>`;
      avgLegend = `<span class="legend-item"><span class="legend-line-swatch"></span>Average (${formatGrade(avgReference)})</span>`;
    }

    return `
      <svg class="bar-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Performance bar chart">
        ${gridLines}
        <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="${margin.left}" y1="${margin.top + plotH}" x2="${svgWidth - margin.right}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        ${barRects}
        ${avgLine}
        ${barLabels}
      </svg>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#047857;"></span>Highest</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#1d4ed8;"></span>At / Above Average</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#64748b;"></span>Below Average</span>
        ${avgLegend}
      </div>`;
  }

  function buildTrendLineChartSvg(points) {
    if (!points || points.length === 0) {
      return '<div class="empty-state"><p>Record assessments with dates to view your score trend over time.</p></div>';
    }
    const svgWidth = Math.max(460, points.length * 64 + 90);
    const svgHeight = 250;
    const margin = { top: 28, right: 28, bottom: 48, left: 54 };
    const plotW = svgWidth - margin.left - margin.right;
    const plotH = svgHeight - margin.top - margin.bottom;
    const innerPadX = points.length > 1 ? 18 : 0;

    function yPos(val) {
      return margin.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;
    }

    const gridLines = [0, 25, 50, 75, 100]
      .map(function (t) {
        const y = yPos(t);
        return `<line x1="${margin.left}" y1="${y}" x2="${svgWidth - margin.right}" y2="${y}" stroke="#e2e8f0" stroke-width="1"/>
                <text x="${margin.left - 8}" y="${y + 4}" text-anchor="end" font-size="11" fill="#64748b">${t}%</text>`;
      })
      .join("");

    const coords = points.map(function (pt, idx) {
      const x = points.length === 1
        ? margin.left + plotW / 2
        : margin.left + innerPadX + (idx / (points.length - 1)) * (plotW - innerPadX * 2);
      return { x: x, y: yPos(pt.pct), pt: pt };
    });

    const polyline = coords.map(function (c) { return `${c.x.toFixed(1)},${c.y.toFixed(1)}`; }).join(" ");
    const dots = coords
      .map(function (c) {
        const shortDate = String(c.pt.date || "").slice(5);
        return `
          <g>
            <circle cx="${c.x}" cy="${c.y}" r="5" fill="#1d4ed8" stroke="#ffffff" stroke-width="2">
              <title>${escapeHtml(c.pt.label)} (${escapeHtml(c.pt.date)}): ${formatGrade(c.pt.pct)}%</title>
            </circle>
            <text x="${c.x}" y="${c.y - 10}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="3">${formatScore(c.pt.pct)}%</text>
            <text x="${c.x}" y="${margin.top + plotH + 18}" text-anchor="middle" font-size="10" fill="#64748b">${escapeHtml(shortDate)}</text>
          </g>`;
      })
      .join("");

    return `
      <svg class="bar-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Assessment score trend chart">
        ${gridLines}
        <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="${margin.left}" y1="${margin.top + plotH}" x2="${svgWidth - margin.right}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        ${points.length > 1 ? `<polyline fill="none" stroke="#1d4ed8" stroke-width="2.5" points="${polyline}"/>` : ""}
        ${dots}
      </svg>`;
  }

  /* ==========================================================================
     SECTION 5: STUDENT PORTAL — COMPUTATIONS & VIEW RENDERERS
     ========================================================================== */

  function getStudentBundle() {
    const subjects = (studentData && studentData.subjects) || [];
    const assessments = (studentData && studentData.assessments) || [];
    const officialGrades = (studentData && studentData.officialGrades) || [];
    const gwaSettings = (studentData && studentData.gwaSettings) || {
      calcMethod: "weighted",
      scalePreset: "ph_1_5",
      scaleConfig: LA.GRADE_SCALE_PRESETS.ph_1_5,
      manualEntries: []
    };

    const officialByCode = {};
    officialGrades.forEach(function (og) {
      officialByCode[String(og.subjectCode || "").trim().toLowerCase()] = og;
    });

    const summaries = subjects.map(function (sub) {
      const subAssessments = assessments.filter(function (a) {
        return Number(a.subjectId) === Number(sub.id);
      });
      const matchedOfficial = officialByCode[String(sub.code || "").trim().toLowerCase()] || null;
      return LA.computeStudentSubjectSummary(sub, subAssessments, matchedOfficial);
    });

    const gwaResult = LA.calculateStudentGWA(summaries, officialGrades, gwaSettings);

    return {
      subjects,
      assessments,
      officialGrades,
      gwaSettings,
      summaries,
      gwaResult
    };
  }

  function renderStudentDashboard() {
    const bundle = getStudentBundle();
    const gwa = bundle.gwaResult;
    const isPctScale = Boolean(gwa.scaleConfig && gwa.scaleConfig.directPercentage);

    document.getElementById("stu-kpi-gwa").textContent =
      gwa.gwa !== null ? formatGrade(gwa.gwa) + (isPctScale ? "%" : "") : "—";
    document.getElementById("stu-kpi-gwa-hint").textContent =
      gwa.calcMethod === "simple" ? "Simple average method" : "Unit-weighted average";
    document.getElementById("stu-kpi-standing").textContent = gwa.standing;
    document.getElementById("stu-kpi-scale-hint").textContent = gwa.scaleConfig.name || "Configurable scale";

    const totalPersonalUnits = bundle.subjects.reduce(function (acc, s) {
      return acc + Number(s.units || 0);
    }, 0);
    document.getElementById("stu-kpi-subjects").textContent = String(bundle.subjects.length);
    document.getElementById("stu-kpi-units-hint").textContent = `${formatScore(totalPersonalUnits)} total credit units`;
    document.getElementById("stu-kpi-assessments").textContent = String(bundle.assessments.length);
    document.getElementById("stu-kpi-official-hint").textContent =
      `${bundle.officialGrades.length} official grade(s) linked`;

    // Subject Grades Overview Table
    const subWrap = document.getElementById("stu-dashboard-subjects-wrap");
    const rows = [];
    const seenCodes = {};

    bundle.summaries.forEach(function (sum) {
      const norm = String(sum.subject.code || "").trim().toLowerCase();
      seenCodes[norm] = true;
      const officialPct = sum.officialPercentage;
      const estPct = sum.isCompleteEstimate ? sum.estimatedPercentage : sum.runningPercentage;
      const activePct = officialPct !== null ? officialPct : estPct;
      const conv = activePct !== null ? LA.convertPercentageWithScale(activePct, gwa.scaleConfig) : null;

      let sourceBadge = '<span class="badge badge-neutral">No Scores</span>';
      if (officialPct !== null) {
        sourceBadge = '<span class="badge badge-official">Official (Professor)</span>';
      } else if (sum.isCompleteEstimate) {
        sourceBadge = '<span class="badge badge-estimated">Estimated (Student)</span>';
      } else if (estPct !== null) {
        sourceBadge = `<span class="badge badge-incomplete">Running (${formatScore(sum.coveredWeightPercent)}%)</span>`;
      }

      rows.push(`
        <tr>
          <td><strong>${escapeHtml(sum.subject.code)}</strong> <span class="text-muted">(${formatScore(sum.subject.units)}u)</span><br><span class="text-muted" style="font-size:12px;">${escapeHtml(sum.subject.name)}</span></td>
          <td>${sourceBadge}</td>
          <td class="num" style="white-space:nowrap;"><strong>${activePct !== null ? formatGrade(activePct) + "%" : "—"}</strong>${conv && conv.gradePoint !== null ? `<br><span class="text-muted mono-text" style="font-size:12px;">Eq. ${formatGrade(conv.gradePoint)}</span>` : ""}</td>
        </tr>`);
    });

    bundle.officialGrades.forEach(function (og) {
      const norm = String(og.subjectCode || "").trim().toLowerCase();
      if (seenCodes[norm]) return;
      const pct = og.officialPercentage;
      const conv = pct !== null ? LA.convertPercentageWithScale(pct, gwa.scaleConfig) : null;
      rows.push(`
        <tr>
          <td><strong>${escapeHtml(og.subjectCode)}</strong> <span class="text-muted">(${formatScore(og.units)}u)</span><br><span class="text-muted" style="font-size:12px;">${escapeHtml(og.subjectName)}</span></td>
          <td><span class="badge badge-official">Official (Professor)</span></td>
          <td class="num" style="white-space:nowrap;"><strong>${pct !== null ? formatGrade(pct) + "%" : "—"}</strong>${conv && conv.gradePoint !== null ? `<br><span class="text-muted mono-text" style="font-size:12px;">Eq. ${formatGrade(conv.gradePoint)}</span>` : ""}</td>
        </tr>`);
    });

    if (rows.length === 0) {
      subWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Subjects Recorded Yet</h3>
          <p>Add your subjects in <strong>My Subjects</strong> and record scores to start tracking your GWA.</p>
          <button type="button" class="btn btn-primary btn-sm" data-navigate="stu-subjects">+ Add Subject</button>
        </div>`;
    } else {
      subWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Grade Source</th>
              <th class="num">Grade</th>
            </tr>
          </thead>
          <tbody>${rows.join("")}</tbody>
        </table>`;
    }

    // Recent Assessments
    const recentWrap = document.getElementById("stu-dashboard-recent");
    if (bundle.assessments.length === 0) {
      recentWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Assessments Logged Yet</h3>
          <p>Record quizzes, activities, projects, or exams in <strong>My Scores &amp; Assessments</strong>.</p>
        </div>`;
    } else {
      const subMap = {};
      bundle.subjects.forEach(function (s) { subMap[s.id] = s; });
      recentWrap.innerHTML = bundle.assessments
        .slice(0, 6)
        .map(function (a) {
          const pct = LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore);
          const sub = subMap[a.subjectId];
          return `
            <div class="activity-item">
              <div>
                <div class="activity-text"><strong>${escapeHtml(a.title)}</strong> <span class="text-muted">(${escapeHtml(sub ? sub.code : "")} • ${escapeHtml(a.categoryName)})</span></div>
                <div class="text-muted" style="font-size:12px;">Score: ${formatScore(a.scoreObtained)} / ${formatScore(a.maxScore)} • ${escapeHtml(a.assessmentDate)}</div>
              </div>
              <span class="badge ${pct >= 75 ? "badge-complete" : "badge-incomplete"}">${formatGrade(pct)}%</span>
            </div>`;
        })
        .join("");
    }

    // Subject Performance Chart
    const chartItems = [];
    bundle.summaries.forEach(function (sum) {
      const val = sum.officialPercentage !== null
        ? sum.officialPercentage
        : sum.isCompleteEstimate ? sum.estimatedPercentage : sum.runningPercentage;
      if (val !== null) {
        chartItems.push({ label: sum.subject.code, sub: sum.officialPercentage !== null ? "Official" : "Estimated", value: val });
      }
    });
    bundle.officialGrades.forEach(function (og) {
      const exists = chartItems.some(function (c) { return c.label.toLowerCase() === og.subjectCode.toLowerCase(); });
      if (!exists && og.officialPercentage !== null) {
        chartItems.push({ label: og.subjectCode, sub: "Official", value: og.officialPercentage });
      }
    });
    const avgPct = chartItems.length > 0
      ? chartItems.reduce(function (acc, c) { return acc + c.value; }, 0) / chartItems.length
      : null;
    document.getElementById("stu-dashboard-chart").innerHTML = buildBarChartSvg(chartItems, avgPct, "sub");

    // Incomplete / Pending Categories
    const pendingWrap = document.getElementById("stu-dashboard-incomplete");
    const pendingItems = [];
    bundle.summaries.forEach(function (sum) {
      sum.missingCategories.forEach(function (catName) {
        pendingItems.push({
          subjectCode: sum.subject.code,
          subjectName: sum.subject.name,
          category: catName
        });
      });
    });

    if (bundle.subjects.length === 0) {
      pendingWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Enrolled Subjects Yet</h3>
          <p>Add a subject in <strong>My Subjects</strong> to track pending assessment categories.</p>
        </div>`;
    } else if (pendingItems.length === 0) {
      pendingWrap.innerHTML = `
        <div class="empty-state">
          <h3>All Configured Categories Have Scores</h3>
          <p>Every assessment category in your enrolled subjects has at least one recorded score.</p>
        </div>`;
    } else {
      pendingWrap.innerHTML = pendingItems
        .map(function (p) {
          return `
            <div class="activity-item">
              <div>
                <div class="activity-text"><strong>${escapeHtml(p.subjectCode)}</strong> — Missing <strong>${escapeHtml(p.category)}</strong></div>
                <div class="text-muted" style="font-size:12px;">Add an assessment score under ${escapeHtml(p.category)} to complete your subject estimate.</div>
              </div>
              <span class="badge badge-incomplete">Pending</span>
            </div>`;
        })
        .join("");
    }
  }

  /* ---------------- STUDENT VIEW 2: MY SUBJECTS ---------------- */

  function renderStuSubjectCategoryInputs() {
    const container = document.getElementById("stu-sub-categories-list");
    container.innerHTML = stuSubjectDraftCategories
      .map(function (cat, idx) {
        const disabled = stuSubjectDraftCategories.length <= 1 ? " disabled" : "";
        return `
          <div class="component-row" data-stu-cat-index="${idx}">
            <input type="text" class="form-control stu-cat-name-input" data-stu-cat-index="${idx}" value="${escapeHtml(cat.name)}" placeholder="Category (e.g., Quizzes)" maxlength="40" required>
            <div class="weight-input-wrap">
              <input type="number" class="form-control stu-cat-weight-input" data-stu-cat-index="${idx}" value="${cat.weight !== "" && cat.weight != null ? escapeHtml(cat.weight) : ""}" min="0" max="100" step="0.01" required>
              <span class="weight-unit">%</span>
            </div>
            <button type="button" class="icon-btn btn-stu-remove-cat" data-stu-cat-index="${idx}" title="Remove category"${disabled}>&times;</button>
          </div>`;
      })
      .join("");
    updateStuSubjectWeightBadge();
  }

  function updateStuSubjectWeightBadge() {
    const badge = document.getElementById("stu-sub-weight-badge");
    const weights = stuSubjectDraftCategories.map(function (c) {
      return c.weight === "" ? NaN : Number(c.weight);
    });
    const rawSum = weights.reduce(function (a, b) { return a + (Number.isFinite(b) ? b : 0); }, 0);
    const check = LA.validateWeights(weights);
    badge.textContent = `Total: ${formatScore(rawSum)}%`;
    badge.className = "badge " + (check.valid ? "badge-complete" : "badge-error");
  }

  function resetStuSubjectForm() {
    document.getElementById("stu-sub-edit-id").value = "";
    document.getElementById("stu-sub-code").value = "";
    document.getElementById("stu-sub-name").value = "";
    document.getElementById("stu-sub-units").value = "3";
    document.getElementById("stu-sub-period").value = "1st Semester 2026-2027";
    document.getElementById("stu-sub-form-title").textContent = "Add Personal Subject";
    document.getElementById("stu-sub-submit").textContent = "Add Subject";
    document.getElementById("stu-sub-cancel").classList.add("hidden");
    document.getElementById("stu-sub-error").classList.add("hidden");
    stuSubjectDraftCategories = getDefaultComponents();
    renderStuSubjectCategoryInputs();
  }

  function startEditStuSubject(subjectId) {
    const sub = (studentData.subjects || []).find(function (s) { return Number(s.id) === Number(subjectId); });
    if (!sub) return;
    document.getElementById("stu-sub-edit-id").value = String(sub.id);
    document.getElementById("stu-sub-code").value = sub.code;
    document.getElementById("stu-sub-name").value = sub.name;
    document.getElementById("stu-sub-units").value = String(sub.units);
    document.getElementById("stu-sub-period").value = sub.academicPeriod || "1st Semester 2026-2027";
    document.getElementById("stu-sub-form-title").textContent = `Edit Subject (${sub.code})`;
    document.getElementById("stu-sub-submit").textContent = "Update Subject";
    document.getElementById("stu-sub-cancel").classList.remove("hidden");
    document.getElementById("stu-sub-error").classList.add("hidden");
    stuSubjectDraftCategories = (sub.categories || []).map(function (c) {
      return { id: c.id, name: c.name, weight: c.weight };
    });
    if (stuSubjectDraftCategories.length === 0) stuSubjectDraftCategories = getDefaultComponents();
    renderStuSubjectCategoryInputs();
    document.getElementById("stu-sub-code").focus();
  }

  async function handleStuSubjectSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("stu-sub-edit-id").value.trim();
    const code = document.getElementById("stu-sub-code").value.trim();
    const name = document.getElementById("stu-sub-name").value.trim();
    const units = Number(document.getElementById("stu-sub-units").value);
    const academicPeriod = document.getElementById("stu-sub-period").value.trim() || "1st Semester 2026-2027";
    const errBox = document.getElementById("stu-sub-error");

    if (!code || !name) {
      errBox.textContent = "Please enter both Subject Code and Subject Name.";
      errBox.classList.remove("hidden");
      return;
    }
    if (!Number.isFinite(units) || units <= 0 || units > 30) {
      errBox.textContent = "Credit units must be a positive number (e.g., 1 to 30).";
      errBox.classList.remove("hidden");
      return;
    }

    const cleanedCats = [];
    for (let i = 0; i < stuSubjectDraftCategories.length; i++) {
      const cname = String(stuSubjectDraftCategories[i].name || "").trim();
      const w = stuSubjectDraftCategories[i].weight === "" ? NaN : Number(stuSubjectDraftCategories[i].weight);
      if (!cname) {
        errBox.textContent = `Category #${i + 1} must have a name.`;
        errBox.classList.remove("hidden");
        return;
      }
      cleanedCats.push({ name: cname, weight: w });
    }

    const wCheck = LA.validateWeights(cleanedCats.map(function (c) { return c.weight; }));
    if (!wCheck.valid) {
      errBox.textContent = wCheck.error;
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");
    try {
      const payload = { code, name, units, academicPeriod, categories: cleanedCats };
      const res = editId
        ? await API.updateStudentSubject(Number(editId), payload)
        : await API.createStudentSubject(payload);
      studentData = res.data;
      showToast(editId ? `Updated ${code}.` : `Added subject ${code}.`, "success");
      resetStuSubjectForm();
      renderStudentSubjectsView();
    } catch (err) {
      errBox.textContent = err.message || "Unable to save subject.";
      errBox.classList.remove("hidden");
    }
  }

  function renderStudentSubjectsView() {
    const bundle = getStudentBundle();
    document.getElementById("stu-subjects-subtitle").textContent =
      `${bundle.subjects.length} personal subject(s) in your private workspace`;

    const wrap = document.getElementById("stu-subjects-list-wrap");
    if (bundle.subjects.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>No Personal Subjects Yet</h3>
          <p>Use the form on the left to add a subject with credit units and your professor's grading weights.</p>
        </div>`;
    } else {
      wrap.innerHTML = bundle.summaries
        .map(function (sum) {
          const sub = sum.subject;
          const chips = (sub.categories || [])
            .map(function (c) {
              return `<span class="weight-chip">${escapeHtml(c.name)}: <strong>${formatScore(c.weight)}%</strong></span>`;
            })
            .join("");

          let estBadge = '<span class="badge badge-neutral">No Scores Yet</span>';
          if (sum.isCompleteEstimate) {
            estBadge = `<span class="badge badge-estimated">Estimated: ${formatGrade(sum.estimatedPercentage)}%</span>`;
          } else if (sum.runningPercentage !== null) {
            estBadge = `<span class="badge badge-incomplete">Running Est.: ${formatGrade(sum.runningPercentage)}% (${formatScore(sum.coveredWeightPercent)}% graded)</span>`;
          }

          const officialPill = sum.officialPercentage !== null
            ? `<span class="badge badge-official">Official (Professor): ${formatGrade(sum.officialPercentage)}%</span>`
            : "";

          return `
            <div class="subject-item-card">
              <div class="subject-item-top">
                <div>
                  <span class="subject-code-tag">${escapeHtml(sub.code)}</span>
                  <span class="badge badge-neutral" style="margin-left:6px;">${formatScore(sub.units)} units</span>
                  <h3 class="subject-item-title">${escapeHtml(sub.name)}</h3>
                  <div class="text-muted" style="font-size:12px;">${escapeHtml(sub.academicPeriod || "")}</div>
                </div>
                <div class="table-actions">
                  <button type="button" class="btn btn-ghost btn-sm" data-stu-sub-action="scores" data-id="${sub.id}">Scores</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-stu-sub-action="edit" data-id="${sub.id}">Edit</button>
                  <button type="button" class="btn btn-danger-ghost btn-sm" data-stu-sub-action="delete" data-id="${sub.id}">Delete</button>
                </div>
              </div>
              <div class="subject-chips">${chips}</div>
              <div class="subject-item-meta" style="flex-wrap:wrap;">
                <span>${sum.assessmentCount} assessment(s) recorded</span>
                <div class="legend-pills">${estBadge}${officialPill}</div>
              </div>
            </div>`;
        })
        .join("");
    }

    // Official Professor Grades Card
    const offCard = document.getElementById("stu-official-grades-card");
    const offWrap = document.getElementById("stu-official-grades-wrap");
    if (bundle.officialGrades.length === 0) {
      offCard.classList.add("hidden");
    } else {
      offCard.classList.remove("hidden");
      offWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th class="num">Units</th>
              <th>Component Breakdown</th>
              <th class="num">Official Grade</th>
              <th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            ${bundle.officialGrades
              .map(function (og) {
                const breakdown = (og.components || [])
                  .map(function (c) {
                    const v = og.componentScores ? og.componentScores[c.id] : null;
                    return `${escapeHtml(c.name)} (${formatScore(c.weight)}%): <strong>${v == null ? "—" : formatScore(v)}</strong>`;
                  })
                  .join(" • ");
                return `
                  <tr>
                    <td><strong>${escapeHtml(og.subjectCode)}</strong><br><span class="text-muted">${escapeHtml(og.subjectName)}</span></td>
                    <td class="num">${formatScore(og.units)}</td>
                    <td style="font-size:12.5px;">${breakdown || "—"}</td>
                    <td class="num"><span class="badge badge-official">${og.officialPercentage !== null ? formatGrade(og.officialPercentage) + "%" : "Incomplete"}</span></td>
                    <td class="text-muted">${escapeHtml(og.remarks || "Published by " + og.professorName)}</td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }
  }

  /* ---------------- STUDENT VIEW 3: MY SCORES & ASSESSMENTS ---------------- */

  function getSelectedStudentSubjectId() {
    const subs = (studentData && studentData.subjects) || [];
    if (subs.length === 0) return null;
    const prefId = Number(loadUiPrefs().stuSelectedSubjectId);
    const match = subs.find(function (s) { return Number(s.id) === prefId; });
    return match ? match.id : subs[0].id;
  }

  function resetStuAssessmentForm() {
    document.getElementById("stu-ass-edit-id").value = "";
    document.getElementById("stu-ass-title").value = "";
    document.getElementById("stu-ass-score").value = "";
    document.getElementById("stu-ass-max").value = "";
    document.getElementById("stu-ass-date").value = todayIsoDate();
    document.getElementById("stu-ass-opt-weight").value = "";
    document.getElementById("stu-ass-custom-cat").value = "";
    document.getElementById("stu-ass-custom-cat-wrap").classList.add("hidden");
    document.getElementById("stu-ass-form-title").textContent = "Add Assessment Score";
    document.getElementById("stu-ass-submit").textContent = "Save Assessment";
    document.getElementById("stu-ass-cancel").classList.add("hidden");
    document.getElementById("stu-ass-error").classList.add("hidden");
    updateStuAssessmentPreview();
  }

  function updateStuAssessmentPreview() {
    const sRaw = document.getElementById("stu-ass-score").value;
    const mRaw = document.getElementById("stu-ass-max").value;
    const formulaEl = document.getElementById("stu-ass-pct-formula");
    const badgeEl = document.getElementById("stu-ass-pct-badge");

    if (sRaw.trim() === "" || mRaw.trim() === "") {
      formulaEl.textContent = "Enter score obtained and max score";
      badgeEl.innerHTML = '<span class="badge badge-neutral">—</span>';
      return;
    }
    const pct = LA.calculateAssessmentPercentage(Number(sRaw), Number(mRaw));
    if (pct === null) {
      formulaEl.textContent = "Score must be between 0 and Maximum Score (> 0)";
      badgeEl.innerHTML = '<span class="badge badge-error">Invalid</span>';
      return;
    }
    formulaEl.textContent = `(${formatScore(sRaw)} / ${formatScore(mRaw)}) × 100 = ${formatGrade(pct)}%`;
    badgeEl.innerHTML = `<span class="badge ${pct >= 75 ? "badge-complete" : "badge-incomplete"}">${formatGrade(pct)}%</span>`;
  }

  function populateStuCategorySelects(subject) {
    const catNames = [];
    const seen = {};
    (subject.categories || []).forEach(function (c) {
      const k = c.name.toLowerCase();
      if (!seen[k]) { seen[k] = true; catNames.push(c.name); }
    });
    LA.STANDARD_ASSESSMENT_CATEGORIES.forEach(function (std) {
      const k = std.toLowerCase();
      if (!seen[k]) { seen[k] = true; catNames.push(std); }
    });

    const formSel = document.getElementById("stu-ass-cat-select");
    const prevFormVal = formSel.value;
    formSel.innerHTML =
      catNames
        .map(function (name) { return `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`; })
        .join("") +
      '<option value="__custom__">Other (Custom Category)...</option>';
    if (prevFormVal && catNames.indexOf(prevFormVal) !== -1) {
      formSel.value = prevFormVal;
    }

    const filterSel = document.getElementById("stu-ass-category-filter");
    const prevFilter = filterSel.value || "all";
    const subItems = (studentData.assessments || []).filter(function (a) {
      return Number(a.subjectId) === Number(subject.id);
    });
    subItems.forEach(function (it) {
      const k = String(it.categoryName || "").toLowerCase();
      if (k && !seen[k]) { seen[k] = true; catNames.push(it.categoryName); }
    });
    filterSel.innerHTML =
      '<option value="all">All Categories</option>' +
      catNames
        .map(function (name) {
          const sel = prevFilter === name ? " selected" : "";
          return `<option value="${escapeHtml(name)}"${sel}>${escapeHtml(name)}</option>`;
        })
        .join("");
  }

  function renderStudentAssessmentsView() {
    const bundle = getStudentBundle();
    const prereq = document.getElementById("stu-ass-prereq");
    const workspace = document.getElementById("stu-ass-workspace");

    if (bundle.subjects.length === 0) {
      workspace.classList.add("hidden");
      prereq.classList.remove("hidden");
      prereq.innerHTML = `
        <div class="empty-state">
          <h3>Add a Subject First</h3>
          <p>Create at least one subject in <strong>My Subjects</strong> before recording your quizzes, activities, projects, or exams.</p>
          <button type="button" class="btn btn-primary" data-navigate="stu-subjects">Go to My Subjects</button>
        </div>`;
      return;
    }

    prereq.classList.add("hidden");
    workspace.classList.remove("hidden");

    const selectedSubId = getSelectedStudentSubjectId();
    const subSelect = document.getElementById("stu-ass-subject-filter");
    subSelect.innerHTML = bundle.subjects
      .map(function (s) {
        const sel = Number(s.id) === Number(selectedSubId) ? " selected" : "";
        return `<option value="${s.id}"${sel}>${escapeHtml(s.code)} — ${escapeHtml(s.name)} (${formatScore(s.units)} units)</option>`;
      })
      .join("");

    const activeSummary = bundle.summaries.find(function (s) {
      return Number(s.subject.id) === Number(selectedSubId);
    }) || bundle.summaries[0];

    populateStuCategorySelects(activeSummary.subject);

    // Live Subject Grade Summary Banner
    const scaleConfig = bundle.gwaSettings.scaleConfig;
    const estVal = activeSummary.isCompleteEstimate
      ? activeSummary.estimatedPercentage
      : activeSummary.runningPercentage;
    const estConv = estVal !== null ? LA.convertPercentageWithScale(estVal, scaleConfig) : null;
    const offVal = activeSummary.officialPercentage;

    const bannerEl = document.getElementById("stu-ass-summary-banner");
    bannerEl.innerHTML = `
      <div class="card-header card-header-wrap" style="margin-bottom:0;">
        <div>
          <span class="subject-code-tag">${escapeHtml(activeSummary.subject.code)}</span>
          <h2 class="card-title" style="display:inline;margin-left:8px;">${escapeHtml(activeSummary.subject.name)}</h2>
          <p class="card-subtitle" style="margin-top:4px;">
            ${
              activeSummary.isCompleteEstimate
                ? "All configured grading categories have recorded scores. Grade shown below is an <strong>estimate based on your student-entered scores</strong>."
                : activeSummary.runningPercentage !== null
                ? `Partial running estimate (${formatScore(activeSummary.coveredWeightPercent)}% of grading weights recorded). Missing: <strong>${escapeHtml(activeSummary.missingCategories.join(", "))}</strong>.`
                : "Record scores across your configured grading categories to estimate your subject grade."
            }
          </p>
        </div>
        <div class="legend-pills" style="align-items:center;">
          ${
            estVal !== null
              ? `<span class="badge ${activeSummary.isCompleteEstimate ? "badge-estimated" : "badge-incomplete"}" style="font-size:13.5px;padding:6px 12px;">
                   ${activeSummary.isCompleteEstimate ? "Estimated Grade" : "Running Est."}: ${formatGrade(estVal)}% (${estConv && estConv.gradePoint !== null ? formatGrade(estConv.gradePoint) : "—"})
                 </span>`
              : '<span class="badge badge-neutral">No Estimate Yet</span>'
          }
          ${
            offVal !== null
              ? `<span class="badge badge-official" style="font-size:13.5px;padding:6px 12px;">Official (Professor): ${formatGrade(offVal)}%</span>`
              : ""
          }
        </div>
      </div>`;

    // Category Performance Bars
    const barsWrap = document.getElementById("stu-ass-category-bars");
    barsWrap.innerHTML = activeSummary.categoryBreakdown
      .map(function (cb) {
        const pct = cb.percentage !== null ? cb.percentage : 0;
        const statusText = cb.percentage !== null
          ? `${formatGrade(cb.percentage)}% (${formatScore(cb.totalObtained)}/${formatScore(cb.totalMax)} • +${formatGrade(cb.weightedContribution)} pts)`
          : "No assessments yet";
        return `
          <div class="comp-bar-row">
            <div class="comp-bar-meta">
              <span class="comp-bar-name">${escapeHtml(cb.name)} <span class="text-muted">(${formatScore(cb.weight)}% weight • ${cb.itemCount} item${cb.itemCount === 1 ? "" : "s"})</span></span>
              <span class="comp-bar-val">${statusText}</span>
            </div>
            <div class="comp-bar-track">
              <div class="comp-bar-fill" style="width:${Math.max(0, Math.min(100, pct)).toFixed(2)}%;${cb.percentage === null ? "opacity:0.2;" : ""}"></div>
            </div>
          </div>`;
      })
      .join("");

    // Assessments Table
    const catFilter = document.getElementById("stu-ass-category-filter").value || "all";
    const subAssessments = bundle.assessments.filter(function (a) {
      if (Number(a.subjectId) !== Number(activeSummary.subject.id)) return false;
      if (catFilter !== "all" && a.categoryName !== catFilter) return false;
      return true;
    });

    document.getElementById("stu-ass-table-sub").textContent =
      `Showing ${subAssessments.length} assessment(s) in ${activeSummary.subject.code}`;

    const tableWrap = document.getElementById("stu-ass-table-wrap");
    if (subAssessments.length === 0) {
      tableWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Assessments Found</h3>
          <p>Add quizzes, activities, projects, or exams using the form on the left to compute your estimated grade immediately.</p>
        </div>`;
    } else {
      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Assessment</th>
              <th>Category</th>
              <th class="num">Score / Total</th>
              <th class="num">Percentage</th>
              <th>Date</th>
              <th class="actions-cell">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${subAssessments
              .map(function (a) {
                const pct = LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore);
                return `
                  <tr>
                    <td><strong>${escapeHtml(a.title)}</strong>${a.optionalWeight ? `<br><span class="text-muted" style="font-size:11.5px;">Item Weight: ${formatScore(a.optionalWeight)}%</span>` : ""}</td>
                    <td><span class="badge badge-neutral">${escapeHtml(a.categoryName)}</span></td>
                    <td class="num mono-text">${formatScore(a.scoreObtained)} / ${formatScore(a.maxScore)}</td>
                    <td class="num"><strong>${formatGrade(pct)}%</strong></td>
                    <td class="text-muted" style="white-space:nowrap;">${escapeHtml(a.assessmentDate)}</td>
                    <td class="actions-cell">
                      <div class="table-actions">
                        <button type="button" class="btn btn-secondary btn-sm" data-stu-ass-action="edit" data-id="${a.id}">Edit</button>
                        <button type="button" class="btn btn-danger-ghost btn-sm" data-stu-ass-action="delete" data-id="${a.id}">Delete</button>
                      </div>
                    </td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }
  }

  function startEditStuAssessment(assId) {
    const item = (studentData.assessments || []).find(function (a) { return Number(a.id) === Number(assId); });
    if (!item) return;

    document.getElementById("stu-ass-edit-id").value = String(item.id);
    document.getElementById("stu-ass-title").value = item.title;
    document.getElementById("stu-ass-score").value = String(item.scoreObtained);
    document.getElementById("stu-ass-max").value = String(item.maxScore);
    document.getElementById("stu-ass-date").value = item.assessmentDate || todayIsoDate();
    document.getElementById("stu-ass-opt-weight").value = item.optionalWeight != null ? String(item.optionalWeight) : "";

    const catSel = document.getElementById("stu-ass-cat-select");
    const hasOption = Array.from(catSel.options).some(function (o) { return o.value === item.categoryName; });
    if (hasOption) {
      catSel.value = item.categoryName;
      document.getElementById("stu-ass-custom-cat-wrap").classList.add("hidden");
    } else {
      catSel.value = "__custom__";
      document.getElementById("stu-ass-custom-cat-wrap").classList.remove("hidden");
      document.getElementById("stu-ass-custom-cat").value = item.categoryName;
    }

    document.getElementById("stu-ass-form-title").textContent = "Edit Assessment Record";
    document.getElementById("stu-ass-submit").textContent = "Update Assessment";
    document.getElementById("stu-ass-cancel").classList.remove("hidden");
    document.getElementById("stu-ass-error").classList.add("hidden");
    updateStuAssessmentPreview();
    document.getElementById("stu-ass-title").focus();
  }

  async function handleStuAssessmentSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("stu-ass-edit-id").value.trim();
    const subjectId = Number(document.getElementById("stu-ass-subject-filter").value);
    const title = document.getElementById("stu-ass-title").value.trim();
    const catSelectVal = document.getElementById("stu-ass-cat-select").value;
    const categoryName =
      catSelectVal === "__custom__"
        ? document.getElementById("stu-ass-custom-cat").value.trim()
        : catSelectVal;
    const scoreObtained = Number(document.getElementById("stu-ass-score").value);
    const maxScore = Number(document.getElementById("stu-ass-max").value);
    const assessmentDate = document.getElementById("stu-ass-date").value || todayIsoDate();
    const optWeightRaw = document.getElementById("stu-ass-opt-weight").value.trim();
    const optionalWeight = optWeightRaw === "" ? null : Number(optWeightRaw);
    const errBox = document.getElementById("stu-ass-error");

    if (!title || !categoryName) {
      errBox.textContent = "Please provide both an Assessment Name and Category.";
      errBox.classList.remove("hidden");
      return;
    }
    if (LA.calculateAssessmentPercentage(scoreObtained, maxScore) === null) {
      errBox.textContent = "Score obtained must be between 0 and Maximum Score (which must be > 0).";
      errBox.classList.remove("hidden");
      return;
    }
    if (optionalWeight !== null && (!Number.isFinite(optionalWeight) || optionalWeight <= 0 || optionalWeight > 100)) {
      errBox.textContent = "Optional weight must be greater than 0 and at most 100%.";
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");
    try {
      const payload = { subjectId, title, categoryName, scoreObtained, maxScore, assessmentDate, optionalWeight };
      const res = editId
        ? await API.updateStudentAssessment(Number(editId), payload)
        : await API.createStudentAssessment(payload);
      studentData = res.data;
      showToast(editId ? `Updated "${title}".` : `Recorded "${title}".`, "success");
      resetStuAssessmentForm();
      renderStudentAssessmentsView();
    } catch (err) {
      errBox.textContent = err.message || "Failed to save assessment.";
      errBox.classList.remove("hidden");
    }
  }

  /* ---------------- STUDENT VIEW 4: GWA CALCULATOR ---------------- */

  function renderStudentGwaView() {
    const bundle = getStudentBundle();
    const gwa = bundle.gwaResult;
    const settings = bundle.gwaSettings;
    const isPct = Boolean(gwa.scaleConfig && gwa.scaleConfig.directPercentage);

    document.getElementById("stu-gwa-method-select").value = settings.calcMethod || "weighted";
    document.getElementById("stu-gwa-preset-select").value = settings.scalePreset || "ph_1_5";

    document.getElementById("gwa-kpi-value").textContent =
      gwa.gwa !== null ? formatGrade(gwa.gwa) + (isPct ? "%" : "") : "—";
    document.getElementById("gwa-kpi-method-hint").textContent =
      gwa.calcMethod === "simple" ? "Simple Average" : "Unit-Weighted Average";
    document.getElementById("gwa-kpi-standing").textContent = gwa.standing;
    document.getElementById("gwa-kpi-scale-name").textContent = gwa.scaleConfig.name || "Custom Scale";
    document.getElementById("gwa-kpi-included").textContent = String(gwa.includedSubjects.length);
    document.getElementById("gwa-kpi-excluded-hint").textContent = `${gwa.excludedSubjects.length} excluded`;
    document.getElementById("gwa-kpi-units").textContent = formatScore(gwa.totalUnits);

    // Formula Box
    const formulaBox = document.getElementById("gwa-formula-box");
    if (gwa.includedSubjects.length === 0) {
      formulaBox.textContent =
        "No subjects currently have a complete grade available for GWA calculation. Record assessments or add a manual subject entry below.";
    } else if (gwa.calcMethod === "weighted") {
      const terms = gwa.includedSubjects
        .map(function (s) { return `(${formatScore(s.units)})(${formatGrade(s.gradePoint)})`; })
        .join(" + ");
      formulaBox.innerHTML =
        `<strong>Unit-Weighted Formula:</strong> GWA = &Sigma;(Units &times; Grade) / &Sigma;(Units)<br>` +
        `GWA = [ ${terms} ] / ${formatScore(gwa.totalUnits)} = ${formatGrade(gwa.numeratorSum)} / ${formatScore(gwa.totalUnits)} = <strong>${formatGrade(gwa.gwa)}${isPct ? "%" : ""}</strong>`;
    } else {
      const terms = gwa.includedSubjects.map(function (s) { return formatGrade(s.gradePoint); }).join(" + ");
      formulaBox.innerHTML =
        `<strong>Simple Average Formula:</strong> GWA = &Sigma;(Grade) / N<br>` +
        `GWA = ( ${terms} ) / ${gwa.includedSubjects.length} = ${formatGrade(gwa.numeratorSum)} / ${gwa.includedSubjects.length} = <strong>${formatGrade(gwa.gwa)}${isPct ? "%" : ""}</strong>`;
    }

    // Included Subjects Table
    const incWrap = document.getElementById("gwa-included-table-wrap");
    if (gwa.includedSubjects.length === 0) {
      incWrap.innerHTML = '<div class="empty-state"><p>No subjects included in the current GWA yet.</p></div>';
    } else {
      incWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Subject</th>
              <th>Source</th>
              <th class="num">Percentage</th>
              <th class="num">Converted Grade</th>
              <th class="num">Units</th>
              <th class="num">${gwa.calcMethod === "weighted" ? "Units × Grade" : "Contribution"}</th>
            </tr>
          </thead>
          <tbody>
            ${gwa.includedSubjects
              .map(function (s) {
                const badgeCls =
                  s.sourceType === "official"
                    ? "badge-official"
                    : s.sourceType === "estimated"
                    ? "badge-estimated"
                    : "badge-neutral";
                return `
                  <tr>
                    <td><strong>${escapeHtml(s.code)}</strong> — ${escapeHtml(s.name)}</td>
                    <td><span class="badge ${badgeCls}">${escapeHtml(s.sourceLabel)}</span></td>
                    <td class="num">${s.percentage !== null ? formatGrade(s.percentage) + "%" : "—"}</td>
                    <td class="num"><strong>${formatGrade(s.gradePoint)}</strong></td>
                    <td class="num">${formatScore(s.units)}</td>
                    <td class="num mono-text">${formatGrade(s.weightedProduct)}</td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }

    // Manual Entries List
    const manualList = settings.manualEntries || [];
    const manWrap = document.getElementById("gwa-manual-list-wrap");
    if (manualList.length === 0) {
      manWrap.innerHTML = "";
    } else {
      manWrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Manual Entry</th>
                <th class="num">Units</th>
                <th class="num">Value</th>
                <th class="actions-cell">Action</th>
              </tr>
            </thead>
            <tbody>
              ${manualList
                .map(function (m, idx) {
                  return `
                    <tr>
                      <td><strong>${escapeHtml(m.code)}</strong> — ${escapeHtml(m.name)}</td>
                      <td class="num">${formatScore(m.units)}</td>
                      <td class="num">${formatGrade(m.gradeValue)}${m.isPercent ? "%" : ""}</td>
                      <td class="actions-cell">
                        <button type="button" class="btn btn-danger-ghost btn-sm" data-gwa-remove-manual="${idx}">Remove</button>
                      </td>
                    </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>`;
    }

    // Excluded Subjects Explanation
    const exWrap = document.getElementById("gwa-excluded-wrap");
    if (gwa.excludedSubjects.length === 0) {
      exWrap.innerHTML = gwa.includedSubjects.length === 0
        ? `
        <div class="empty-state" style="padding:18px;">
          <h3>No Subjects Added Yet</h3>
          <p>Add subjects or manual entries to calculate your GWA.</p>
        </div>`
        : `
        <div class="empty-state" style="padding:18px;">
          <h3>No Excluded Subjects</h3>
          <p>All subjects with recorded data have sufficient grades and units to be included in your GWA.</p>
        </div>`;
    } else {
      exWrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Reason Excluded</th>
              </tr>
            </thead>
            <tbody>
              ${gwa.excludedSubjects
                .map(function (ex) {
                  return `
                    <tr>
                      <td><strong>${escapeHtml(ex.code)}</strong><br><span class="text-muted">${escapeHtml(ex.name)}</span></td>
                      <td><span class="badge badge-incomplete" style="margin-bottom:4px;">Excluded</span><br><span style="font-size:12.5px;">${escapeHtml(ex.reason)}</span></td>
                    </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>`;
    }
  }

  async function saveUpdatedGwaSettings(patch) {
    const current = studentData.gwaSettings || {
      calcMethod: "weighted",
      scalePreset: "ph_1_5",
      scaleConfig: LA.GRADE_SCALE_PRESETS.ph_1_5,
      manualEntries: []
    };
    const next = Object.assign({}, current, patch);
    try {
      const res = await API.saveStudentGwaSettings(next);
      studentData = res.data;
      renderStudentGwaView();
    } catch (err) {
      showToast(err.message || "Unable to save GWA settings.", "error");
    }
  }

  function openScaleEditorModal() {
    const cfg = (studentData.gwaSettings && studentData.gwaSettings.scaleConfig) || LA.GRADE_SCALE_PRESETS.ph_1_5;
    document.getElementById("scale-custom-name").value = cfg.name || "Custom Scale";
    document.getElementById("scale-custom-direction").value = cfg.direction || "lower_better";
    scaleDraftTiers = (cfg.tiers || []).map(function (t) {
      return { minPct: t.minPct, gradePoint: t.gradePoint, standing: t.standing };
    });
    renderScaleTiersTable();
    document.getElementById("scale-editor-error").classList.add("hidden");
    document.getElementById("scale-editor-modal").classList.remove("hidden");
  }

  function renderScaleTiersTable() {
    document.getElementById("scale-tiers-tbody").innerHTML = scaleDraftTiers
      .map(function (t, idx) {
        return `
          <tr>
            <td><input type="number" class="form-control mono-input scale-min-inp" data-tier-idx="${idx}" value="${escapeHtml(t.minPct)}" min="0" max="100" step="0.01"></td>
            <td><input type="number" class="form-control mono-input scale-gp-inp" data-tier-idx="${idx}" value="${escapeHtml(t.gradePoint)}" step="0.01"></td>
            <td><input type="text" class="form-control scale-stand-inp" data-tier-idx="${idx}" value="${escapeHtml(t.standing)}" maxlength="50"></td>
            <td class="actions-cell"><button type="button" class="icon-btn btn-remove-tier" data-tier-idx="${idx}">&times;</button></td>
          </tr>`;
      })
      .join("");
  }

  /* ---------------- STUDENT VIEW 5: PERSONAL STUDENT ANALYTICS ---------------- */

  function renderStudentAnalyticsView() {
    const bundle = getStudentBundle();
    const gwa = bundle.gwaResult;
    const isPct = Boolean(gwa.scaleConfig && gwa.scaleConfig.directPercentage);

    document.getElementById("stuan-kpi-gwa").textContent =
      gwa.gwa !== null ? formatGrade(gwa.gwa) + (isPct ? "%" : "") : "—";
    document.getElementById("stuan-kpi-standing").textContent = gwa.standing;

    // Collect subject percentage standings (only this student's subjects)
    const subjectPoints = [];
    const seen = {};
    bundle.summaries.forEach(function (sum) {
      seen[sum.subject.code.toLowerCase()] = true;
      const pct = sum.officialPercentage !== null
        ? sum.officialPercentage
        : sum.isCompleteEstimate ? sum.estimatedPercentage : sum.runningPercentage;
      if (pct !== null) {
        subjectPoints.push({
          label: sum.subject.code,
          fullName: sum.subject.name,
          sub: sum.officialPercentage !== null ? "Official" : "Estimated",
          value: pct
        });
      }
    });
    bundle.officialGrades.forEach(function (og) {
      if (!seen[og.subjectCode.toLowerCase()] && og.officialPercentage !== null) {
        subjectPoints.push({
          label: og.subjectCode,
          fullName: og.subjectName,
          sub: "Official",
          value: og.officialPercentage
        });
      }
    });

    if (subjectPoints.length > 0) {
      const sorted = subjectPoints.slice().sort(function (a, b) { return b.value - a.value; });
      document.getElementById("stuan-kpi-high").textContent = formatGrade(sorted[0].value) + "%";
      document.getElementById("stuan-kpi-high-name").textContent = `${sorted[0].label} — ${sorted[0].fullName}`;
      document.getElementById("stuan-kpi-low").textContent = formatGrade(sorted[sorted.length - 1].value) + "%";
      document.getElementById("stuan-kpi-low-name").textContent =
        `${sorted[sorted.length - 1].label} — ${sorted[sorted.length - 1].fullName}`;
    } else {
      document.getElementById("stuan-kpi-high").textContent = "—";
      document.getElementById("stuan-kpi-high-name").textContent = "No graded subjects yet";
      document.getElementById("stuan-kpi-low").textContent = "—";
      document.getElementById("stuan-kpi-low-name").textContent = "No graded subjects yet";
    }

    // Overall personal assessment average
    const assPcts = bundle.assessments
      .map(function (a) { return LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore); })
      .filter(function (p) { return p !== null; });
    document.getElementById("stuan-kpi-ass-avg").textContent =
      assPcts.length > 0
        ? formatGrade(assPcts.reduce(function (a, b) { return a + b; }, 0) / assPcts.length) + "%"
        : "—";
    document.getElementById("stuan-kpi-ass-count").textContent = `${bundle.assessments.length} assessment(s) logged`;

    // Subject Bar Chart
    const avgSubPct = subjectPoints.length > 0
      ? subjectPoints.reduce(function (acc, p) { return acc + p.value; }, 0) / subjectPoints.length
      : null;
    document.getElementById("stuan-subject-chart").innerHTML = buildBarChartSvg(subjectPoints, avgSubPct, "sub");

    // Category Performance Bars across all personal assessments
    const catTotals = {};
    bundle.assessments.forEach(function (a) {
      const cat = a.categoryName || "Other";
      if (!catTotals[cat]) catTotals[cat] = { name: cat, obtained: 0, max: 0, count: 0 };
      catTotals[cat].obtained += Number(a.scoreObtained);
      catTotals[cat].max += Number(a.maxScore);
      catTotals[cat].count += 1;
    });

    const catList = Object.values(catTotals).map(function (c) {
      return {
        name: c.name,
        count: c.count,
        avgPct: c.max > 0 ? (c.obtained / c.max) * 100 : 0
      };
    }).sort(function (a, b) { return b.avgPct - a.avgPct; });

    const catWrap = document.getElementById("stuan-category-bars");
    if (catList.length === 0) {
      catWrap.innerHTML = '<div class="empty-state"><p>Record assessments to see your strengths by category.</p></div>';
    } else {
      catWrap.innerHTML = catList
        .map(function (c) {
          return `
            <div class="comp-bar-row">
              <div class="comp-bar-meta">
                <span class="comp-bar-name">${escapeHtml(c.name)} <span class="text-muted">(${c.count} item${c.count === 1 ? "" : "s"})</span></span>
                <span class="comp-bar-val">${formatGrade(c.avgPct)}%</span>
              </div>
              <div class="comp-bar-track">
                <div class="comp-bar-fill" style="width:${Math.max(0, Math.min(100, c.avgPct)).toFixed(2)}%;"></div>
              </div>
            </div>`;
        })
        .join("");
    }

    // Chronological Trend Line Chart
    const chronoPoints = bundle.assessments
      .slice()
      .sort(function (a, b) { return String(a.assessmentDate).localeCompare(String(b.assessmentDate)); })
      .map(function (a) {
        return {
          label: a.title,
          date: a.assessmentDate,
          pct: LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore) || 0
        };
      });
    document.getElementById("stuan-trend-chart").innerHTML = buildTrendLineChartSvg(chronoPoints);

    // Areas Needing Improvement
    const improveList = [];
    subjectPoints.forEach(function (sp) {
      if (sp.value < 80) {
        improveList.push({
          title: `${sp.label} (${formatGrade(sp.value)}%)`,
          detail: sp.value < 75
            ? "Currently below the 75% passing threshold — prioritize upcoming assessments and review weak topics."
            : "Below 80% target — focusing on high-weight assessments can lift your overall GWA.",
          severity: sp.value < 75 ? "badge-error" : "badge-incomplete",
          tag: sp.value < 75 ? "High Priority" : "Focus Area"
        });
      }
    });
    catList.forEach(function (c) {
      if (c.avgPct < 80) {
        improveList.push({
          title: `${c.name} Category (${formatGrade(c.avgPct)}%)`,
          detail: `Your average across ${c.count} ${c.name.toLowerCase()} record(s) is below 80%.`,
          severity: "badge-incomplete",
          tag: "Category"
        });
      }
    });
    bundle.summaries.forEach(function (sum) {
      if (sum.missingCategories.length > 0) {
        improveList.push({
          title: `${sum.subject.code} — Incomplete Categories`,
          detail: `Missing scores in: ${sum.missingCategories.join(", ")}.`,
          severity: "badge-neutral",
          tag: "Pending"
        });
      }
    });

    const impWrap = document.getElementById("stuan-improvement-list");
    if (bundle.subjects.length === 0 && bundle.assessments.length === 0 && bundle.officialGrades.length === 0) {
      impWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Academic Records Yet</h3>
          <p>Add subjects and record assessment scores to view personalized improvement insights.</p>
        </div>`;
    } else if (improveList.length === 0) {
      impWrap.innerHTML = `
        <div class="empty-state">
          <h3>Strong Standing Across Recorded Areas</h3>
          <p>All your graded subjects and assessment categories are currently averaging 80% or higher.</p>
        </div>`;
    } else {
      impWrap.innerHTML = improveList
        .map(function (item) {
          return `
            <div class="activity-item">
              <div>
                <div class="activity-text"><strong>${escapeHtml(item.title)}</strong></div>
                <div class="text-muted" style="font-size:12.5px;">${escapeHtml(item.detail)}</div>
              </div>
              <span class="badge ${item.severity}">${escapeHtml(item.tag)}</span>
            </div>`;
        })
        .join("");
    }
  }

  /* ==========================================================================
     SECTION 6: PROFESSOR PORTAL — PRESERVED & UPGRADED WORKFLOWS
     ========================================================================== */

  function getProfSubjectById(id) {
    return ((profData && profData.subjects) || []).find(function (s) { return String(s.id) === String(id); }) || null;
  }

  function getProfStudentById(id) {
    return ((profData && profData.students) || []).find(function (s) { return String(s.id) === String(id); }) || null;
  }

  function findProfGrade(studentId, subjectId) {
    return ((profData && profData.grades) || []).find(function (g) {
      return String(g.studentId) === String(studentId) && String(g.subjectId) === String(subjectId);
    }) || null;
  }

  function getSelectedProfSubjectId() {
    const subs = (profData && profData.subjects) || [];
    if (subs.length === 0) return "";
    const pref = loadUiPrefs().profSelectedSubjectId;
    const found = subs.find(function (s) { return String(s.id) === String(pref); });
    return found ? String(found.id) : String(subs[0].id);
  }

  function populateProfSubjectSelect(selectEl, selectedId, subjectsList) {
    const list = subjectsList || (profData && profData.subjects) || [];
    if (!selectEl) return;
    if (list.length === 0) {
      selectEl.innerHTML = '<option value="">No subjects available</option>';
      selectEl.disabled = true;
      return;
    }
    selectEl.disabled = false;
    selectEl.innerHTML = list
      .map(function (sub) {
        const sel = String(sub.id) === String(selectedId) ? " selected" : "";
        return `<option value="${sub.id}"${sel}>${escapeHtml(sub.code)} — ${escapeHtml(sub.name)}</option>`;
      })
      .join("");
  }

  /* ---------------- PROFESSOR VIEW 1: DASHBOARD ---------------- */

  function renderProfDashboard() {
    const students = profData.students || [];
    const subjects = profData.subjects || [];
    const grades = profData.grades || [];
    const selectedSubjectId = getSelectedProfSubjectId();

    populateProfSubjectSelect(document.getElementById("dashboard-subject-select"), selectedSubjectId);

    let totalComplete = 0;
    let totalIncomplete = 0;
    subjects.forEach(function (sub) {
      const a = LA.analyzeSubjectPerformance(sub, students, grades);
      totalComplete += a.completeRecords.length;
      totalIncomplete += a.incompleteRecords.length;
    });

    document.getElementById("kpi-total-students").textContent = String(students.length);
    document.getElementById("kpi-total-subjects").textContent = String(subjects.length);
    document.getElementById("kpi-recorded-grades").textContent = String(totalComplete + totalIncomplete);
    document.getElementById("kpi-recorded-grades-hint").textContent =
      `${totalComplete} complete • ${totalIncomplete} incomplete`;

    const subject = getProfSubjectById(selectedSubjectId);
    const analysis = LA.analyzeSubjectPerformance(subject, students, grades);

    if (subject && analysis.completeRecords.length > 0) {
      document.getElementById("kpi-class-average").textContent = formatGrade(analysis.classAverage);
      document.getElementById("kpi-class-average-hint").textContent =
        `${subject.code} (${analysis.completeRecords.length} complete)`;
      document.getElementById("kpi-highest-grade").textContent = formatGrade(analysis.highest.weightedGrade);
      document.getElementById("kpi-highest-student").textContent = analysis.highest.student.name;
      document.getElementById("kpi-lowest-grade").textContent = formatGrade(analysis.lowest.weightedGrade);
      document.getElementById("kpi-lowest-student").textContent = analysis.lowest.student.name;
    } else {
      document.getElementById("kpi-class-average").textContent = "—";
      document.getElementById("kpi-class-average-hint").textContent = subject
        ? `No complete grades in ${subject.code}`
        : "Add a subject to calculate";
      document.getElementById("kpi-highest-grade").textContent = "—";
      document.getElementById("kpi-highest-student").textContent = "No complete grades yet";
      document.getElementById("kpi-lowest-grade").textContent = "—";
      document.getElementById("kpi-lowest-student").textContent = "No complete grades yet";
    }

    const summarySub = document.getElementById("dashboard-subject-summary-sub");
    const tableWrap = document.getElementById("dashboard-subject-table-wrap");

    if (!subject) {
      summarySub.textContent = "No subject selected";
      tableWrap.innerHTML = '<div class="empty-state"><h3>No Subjects Available</h3><p>Add a subject in Subject Management.</p></div>';
    } else if (analysis.completeRecords.length === 0 && analysis.incompleteRecords.length === 0) {
      summarySub.textContent = `${subject.code} — ${subject.name}`;
      tableWrap.innerHTML = `<div class="empty-state"><h3>No Recorded Grades in ${escapeHtml(subject.code)}</h3><p>Use Grade Management to enter assessment scores.</p></div>`;
    } else {
      summarySub.textContent = `${subject.code} — ${subject.name}`;
      const sorted = analysis.completeRecords.slice().sort(function (a, b) {
        return b.weightedGrade - a.weightedGrade;
      });
      const rowsHtml = sorted
        .map(function (item) {
          const badge = item.gradeRecord.isOfficial
            ? '<span class="badge badge-official">Official</span>'
            : '<span class="badge badge-complete">Draft</span>';
          return `
            <tr>
              <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.studentCode)}</span></td>
              <td>${badge}</td>
              <td class="num"><strong>${formatGrade(item.weightedGrade)}</strong></td>
            </tr>`;
        })
        .concat(
          analysis.incompleteRecords.map(function (item) {
            return `
              <tr>
                <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.studentCode)}</span></td>
                <td><span class="badge badge-incomplete">Incomplete</span></td>
                <td class="num text-muted">Excluded</td>
              </tr>`;
          })
        )
        .join("");

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Student</th><th>Status</th><th class="num">Weighted Grade</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>`;
    }

    const activitiesWrap = document.getElementById("dashboard-activities");
    const acts = profData.activities || [];
    if (acts.length === 0) {
      activitiesWrap.innerHTML = '<div class="empty-state"><h3>No Recent Activity</h3><p>Faculty updates will appear here.</p></div>';
    } else {
      activitiesWrap.innerHTML = acts
        .slice(0, 7)
        .map(function (act) {
          return `
            <div class="activity-item">
              <span class="activity-text">${escapeHtml(act.action)}</span>
              <span class="activity-time">${escapeHtml(formatTimestamp(act.timestamp))}</span>
            </div>`;
        })
        .join("");
    }
  }

  /* ---------------- PROFESSOR VIEW 2: STUDENT MANAGEMENT ---------------- */

  function resetProfStudentForm() {
    document.getElementById("student-edit-id").value = "";
    document.getElementById("student-id-display").value = (profData && profData.nextStudentCode) || "STU-001";
    document.getElementById("student-name-input").value = "";
    document.getElementById("student-email-input").value = "";
    document.getElementById("student-section-input").value = "";
    document.getElementById("student-period-input").value = "1st Semester 2026-2027";
    document.getElementById("student-form-title").textContent = "Add New Student";
    document.getElementById("student-submit-btn").textContent = "Add Student";
    document.getElementById("student-cancel-btn").classList.add("hidden");
    document.getElementById("student-form-error").classList.add("hidden");
  }

  function startEditProfStudent(studentId) {
    const stu = getProfStudentById(studentId);
    if (!stu) return;
    document.getElementById("student-edit-id").value = String(stu.id);
    document.getElementById("student-id-display").value = stu.studentCode;
    document.getElementById("student-name-input").value = stu.name;
    document.getElementById("student-email-input").value = stu.email || "";
    document.getElementById("student-section-input").value = stu.section || "";
    document.getElementById("student-period-input").value = stu.academicPeriod || "1st Semester 2026-2027";
    document.getElementById("student-form-title").textContent = "Edit Student Information";
    document.getElementById("student-submit-btn").textContent = "Update Student";
    document.getElementById("student-cancel-btn").classList.remove("hidden");
    document.getElementById("student-form-error").classList.add("hidden");
    document.getElementById("student-name-input").focus();
  }

  async function handleProfStudentSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("student-edit-id").value.trim();
    const name = document.getElementById("student-name-input").value.trim();
    const email = document.getElementById("student-email-input").value.trim();
    const section = document.getElementById("student-section-input").value.trim();
    const academicPeriod = document.getElementById("student-period-input").value.trim() || "1st Semester 2026-2027";
    const errBox = document.getElementById("student-form-error");

    if (!name) {
      errBox.textContent = "Please enter the student's full name.";
      errBox.classList.remove("hidden");
      return;
    }
    errBox.classList.add("hidden");

    try {
      const payload = {
        name,
        email,
        section,
        academicPeriod,
        studentCode: document.getElementById("student-id-display").value.trim()
      };
      const res = editId
        ? await API.updateProfessorStudent(Number(editId), payload)
        : await API.createProfessorStudent(payload);
      profData = res.data;
      showToast(editId ? `Updated ${name}.` : `Added student ${name}.`, "success");
      resetProfStudentForm();
      renderProfStudentsView();
    } catch (err) {
      errBox.textContent = err.message || "Unable to save student.";
      errBox.classList.remove("hidden");
    }
  }

  function openProfStudentRecordModal(studentId) {
    const student = getProfStudentById(studentId);
    if (!student) return;

    document.getElementById("record-modal-title").textContent = student.name;
    document.getElementById("record-modal-subtitle").textContent =
      `${student.studentCode}${student.section ? " • " + student.section : ""}${student.email ? " • " + student.email : ""}`;

    let completedCount = 0;
    let gradeSum = 0;

    const subjectRows = (profData.subjects || []).map(function (subject) {
      const rec = findProfGrade(student.id, subject.id);
      if (!rec) {
        return { subject, status: "none", breakdown: "No scores recorded", grade: null, isOfficial: false };
      }
      const rawScores = subject.components.map(function (c) {
        return rec.scores ? rec.scores[c.id] : null;
      });
      const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
      const computed = LA.calculateWeightedGrade(rawScores, weightsDec);
      const effective = rec.officialGradeOverride !== null && rec.officialGradeOverride !== undefined
        ? Number(rec.officialGradeOverride)
        : computed;

      const breakdown = subject.components
        .map(function (c, idx) {
          const val = rawScores[idx];
          return `${escapeHtml(c.name)} (${formatScore(c.weight)}%): <strong>${val == null ? "Missing" : formatScore(val)}</strong>`;
        })
        .join(" &bull; ");

      if (effective !== null) {
        completedCount += 1;
        gradeSum += effective;
        return { subject, status: "complete", breakdown, grade: effective, isOfficial: rec.isOfficial };
      }
      return { subject, status: "incomplete", breakdown, grade: null, isOfficial: false };
    });

    const studentAssessments = (profData.assessments || []).filter(function (a) {
      return Number(a.studentId) === Number(student.id);
    });

    const overallAvg = completedCount > 0 ? formatGrade(gradeSum / completedCount) : "—";
    const bodyEl = document.getElementById("student-record-modal-body");

    bodyEl.innerHTML = `
      <div class="student-modal-meta">
        <div class="meta-box">
          <span>Student ID &amp; Portal Link</span>
          <strong class="mono-text">${escapeHtml(student.studentCode)}</strong>
          <div style="margin-top:4px;">${student.linkedUserId ? '<span class="badge badge-official">Portal Account Linked</span>' : '<span class="badge badge-neutral">Not Linked Yet</span>'}</div>
        </div>
        <div class="meta-box">
          <span>Completed Subjects</span>
          <strong>${completedCount} of ${(profData.subjects || []).length}</strong>
        </div>
        <div class="meta-box">
          <span>Average Across Subjects</span>
          <strong>${overallAvg}</strong>
        </div>
      </div>

      <h3 style="font-size:14px;margin-bottom:8px;">Subject Grades</h3>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Subject</th><th>Component Scores</th><th>Status</th><th class="num">Grade</th></tr></thead>
          <tbody>
            ${subjectRows
              .map(function (r) {
                let badge = '<span class="badge badge-neutral">No Record</span>';
                if (r.status === "complete") {
                  badge = r.isOfficial
                    ? '<span class="badge badge-official">Official</span>'
                    : '<span class="badge badge-complete">Draft</span>';
                } else if (r.status === "incomplete") {
                  badge = '<span class="badge badge-incomplete">Incomplete</span>';
                }
                return `
                  <tr>
                    <td><strong>${escapeHtml(r.subject.code)}</strong><br><span class="text-muted">${escapeHtml(r.subject.name)}</span></td>
                    <td style="font-size:12.5px;">${r.breakdown}</td>
                    <td>${badge}</td>
                    <td class="num"><strong>${r.grade !== null ? formatGrade(r.grade) : "—"}</strong></td>
                  </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>
      ${
        studentAssessments.length > 0
          ? `<h3 style="font-size:14px;margin:16px 0 8px;">Recorded Professor Assessments (${studentAssessments.length})</h3>
             <div class="table-wrap">
               <table class="data-table">
                 <thead><tr><th>Title</th><th class="num">Score / Max</th><th class="num">Percentage</th><th>Date</th></tr></thead>
                 <tbody>
                   ${studentAssessments
                     .map(function (a) {
                       const pct = LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore);
                       return `<tr><td><strong>${escapeHtml(a.title)}</strong></td><td class="num mono-text">${formatScore(a.scoreObtained)} / ${formatScore(a.maxScore)}</td><td class="num">${formatGrade(pct)}%</td><td>${escapeHtml(a.assessmentDate)}</td></tr>`;
                     })
                     .join("")}
                 </tbody>
               </table>
             </div>`
          : ""
      }`;

    document.getElementById("student-record-modal").classList.remove("hidden");
  }

  function renderProfStudentsView() {
    if (!document.getElementById("student-edit-id").value) {
      document.getElementById("student-id-display").value = profData.nextStudentCode || "STU-001";
    }

    const students = profData.students || [];
    const secFilterEl = document.getElementById("student-section-filter");
    const prevSec = secFilterEl.value || "all";
    const uniqueSections = Array.from(
      new Set(students.map(function (s) { return s.section; }).filter(Boolean))
    ).sort();
    secFilterEl.innerHTML =
      '<option value="all">All Sections</option>' +
      uniqueSections
        .map(function (sec) {
          return `<option value="${escapeHtml(sec)}"${sec === prevSec ? " selected" : ""}>${escapeHtml(sec)}</option>`;
        })
        .join("");

    const query = (document.getElementById("student-search-input").value || "").trim().toLowerCase();
    const activeSec = secFilterEl.value || "all";

    const filtered = students.filter(function (s) {
      if (activeSec !== "all" && s.section !== activeSec) return false;
      if (!query) return true;
      return (
        s.name.toLowerCase().indexOf(query) !== -1 ||
        s.studentCode.toLowerCase().indexOf(query) !== -1 ||
        (s.email && s.email.toLowerCase().indexOf(query) !== -1) ||
        (s.section && s.section.toLowerCase().indexOf(query) !== -1)
      );
    });

    document.getElementById("student-count-subtitle").textContent =
      query || activeSec !== "all"
        ? `Showing ${filtered.length} of ${students.length} student(s)`
        : `${students.length} student(s) enrolled`;

    const wrap = document.getElementById("students-table-wrap");
    if (students.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><h3>No Students Enrolled</h3><p>Add your first student using the form on the left.</p></div>';
      return;
    }
    if (filtered.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><h3>No Matching Students</h3><p>Try adjusting your search or section filter.</p></div>';
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Student ID</th>
            <th>Student Name</th>
            <th>Section</th>
            <th>Portal Link</th>
            <th class="actions-cell">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${filtered
            .map(function (student) {
              return `
                <tr>
                  <td class="mono-text" style="white-space:nowrap;"><strong>${escapeHtml(student.studentCode)}</strong></td>
                  <td><strong>${escapeHtml(student.name)}</strong>${student.email ? `<br><span class="text-muted" style="font-size:12px;">${escapeHtml(student.email)}</span>` : ""}</td>
                  <td style="white-space:nowrap;">${student.section ? escapeHtml(student.section) : '<span class="text-muted">—</span>'}</td>
                  <td>${student.linkedUserId ? '<span class="badge badge-official">Linked</span>' : '<span class="badge badge-neutral">Roster Only</span>'}</td>
                  <td class="actions-cell">
                    <div class="table-actions">
                      <button type="button" class="btn btn-ghost btn-sm" data-student-action="view" data-id="${student.id}">Record</button>
                      <button type="button" class="btn btn-secondary btn-sm" data-student-action="edit" data-id="${student.id}">Edit</button>
                      <button type="button" class="btn btn-danger-ghost btn-sm" data-student-action="delete" data-id="${student.id}">Delete</button>
                    </div>
                  </td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
  }

  /* ---------------- PROFESSOR VIEW 3: SUBJECT MANAGEMENT ---------------- */

  function renderProfSubjectComponentInputs() {
    const container = document.getElementById("subject-components-list");
    container.innerHTML = profSubjectDraftComponents
      .map(function (comp, index) {
        const disableRemove = profSubjectDraftComponents.length <= 1 ? " disabled" : "";
        return `
          <div class="component-row" data-comp-index="${index}">
            <input type="text" class="form-control comp-name-input" placeholder="Component name" value="${escapeHtml(comp.name)}" data-comp-index="${index}" maxlength="40" required>
            <div class="weight-input-wrap">
              <input type="number" class="form-control comp-weight-input" value="${comp.weight !== "" && comp.weight != null ? escapeHtml(comp.weight) : ""}" data-comp-index="${index}" min="0" max="100" step="0.01" required>
              <span class="weight-unit">%</span>
            </div>
            <button type="button" class="icon-btn btn-remove-comp" data-comp-index="${index}" title="Remove component"${disableRemove}>&times;</button>
          </div>`;
      })
      .join("");
    updateProfSubjectWeightBadge();
  }

  function updateProfSubjectWeightBadge() {
    const badge = document.getElementById("subject-weight-total-badge");
    const weights = profSubjectDraftComponents.map(function (c) {
      return c.weight === "" ? NaN : Number(c.weight);
    });
    const rawSum = weights.reduce(function (a, b) { return a + (Number.isFinite(b) ? b : 0); }, 0);
    const check = LA.validateWeights(weights);
    badge.textContent = `Total: ${formatScore(rawSum)}%`;
    badge.className = "badge " + (check.valid ? "badge-complete" : "badge-error");
  }

  function resetProfSubjectForm() {
    document.getElementById("subject-edit-id").value = "";
    document.getElementById("subject-code-input").value = "";
    document.getElementById("subject-name-input").value = "";
    document.getElementById("subject-units-input").value = "3";
    document.getElementById("subject-period-input").value = "1st Semester 2026-2027";
    document.getElementById("subject-form-title").textContent = "Add New Subject";
    document.getElementById("subject-submit-btn").textContent = "Add Subject";
    document.getElementById("subject-cancel-btn").classList.add("hidden");
    document.getElementById("subject-form-error").classList.add("hidden");
    profSubjectDraftComponents = getDefaultComponents();
    renderProfSubjectComponentInputs();
  }

  function startEditProfSubject(subjectId) {
    const sub = getProfSubjectById(subjectId);
    if (!sub) return;
    document.getElementById("subject-edit-id").value = String(sub.id);
    document.getElementById("subject-code-input").value = sub.code;
    document.getElementById("subject-name-input").value = sub.name;
    document.getElementById("subject-units-input").value = String(sub.units || 3);
    document.getElementById("subject-period-input").value = sub.academicPeriod || "1st Semester 2026-2027";
    document.getElementById("subject-form-title").textContent = `Edit Subject (${sub.code})`;
    document.getElementById("subject-submit-btn").textContent = "Update Subject";
    document.getElementById("subject-cancel-btn").classList.remove("hidden");
    document.getElementById("subject-form-error").classList.add("hidden");
    profSubjectDraftComponents = sub.components.map(function (c) {
      return { id: c.id, name: c.name, weight: c.weight };
    });
    renderProfSubjectComponentInputs();
    document.getElementById("subject-code-input").focus();
  }

  async function handleProfSubjectSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("subject-edit-id").value.trim();
    const code = document.getElementById("subject-code-input").value.trim();
    const name = document.getElementById("subject-name-input").value.trim();
    const units = Number(document.getElementById("subject-units-input").value);
    const academicPeriod = document.getElementById("subject-period-input").value.trim() || "1st Semester 2026-2027";
    const errBox = document.getElementById("subject-form-error");

    if (!code || !name) {
      errBox.textContent = "Please enter both Subject Code and Subject Name.";
      errBox.classList.remove("hidden");
      return;
    }

    const cleanedComponents = [];
    for (let i = 0; i < profSubjectDraftComponents.length; i++) {
      const compName = String(profSubjectDraftComponents[i].name || "").trim();
      const numericWeight = profSubjectDraftComponents[i].weight === "" ? NaN : Number(profSubjectDraftComponents[i].weight);
      if (!compName) {
        errBox.textContent = `Assessment component #${i + 1} must have a name.`;
        errBox.classList.remove("hidden");
        return;
      }
      cleanedComponents.push({
        id: profSubjectDraftComponents[i].id || `comp_${i + 1}`,
        name: compName,
        weight: numericWeight
      });
    }

    const wCheck = LA.validateWeights(cleanedComponents.map(function (c) { return c.weight; }));
    if (!wCheck.valid) {
      errBox.textContent = wCheck.error;
      errBox.classList.remove("hidden");
      return;
    }
    errBox.classList.add("hidden");

    try {
      const payload = { code, name, units, academicPeriod, components: cleanedComponents };
      const res = editId
        ? await API.updateProfessorSubject(Number(editId), payload)
        : await API.createProfessorSubject(payload);
      profData = res.data;
      showToast(editId ? `Updated ${code}.` : `Added subject ${code}.`, "success");
      resetProfSubjectForm();
      renderProfSubjectsView();
    } catch (err) {
      errBox.textContent = err.message || "Unable to save subject.";
      errBox.classList.remove("hidden");
    }
  }

  function renderProfSubjectsView() {
    const subjects = profData.subjects || [];
    document.getElementById("subject-count-subtitle").textContent = `${subjects.length} subject(s) configured`;
    const wrap = document.getElementById("subjects-list-wrap");
    if (subjects.length === 0) {
      wrap.innerHTML = '<div class="empty-state"><h3>No Subjects Available</h3><p>Add your first subject on the left.</p></div>';
      return;
    }

    wrap.innerHTML = subjects
      .map(function (subject) {
        const analysis = LA.analyzeSubjectPerformance(subject, profData.students || [], profData.grades || []);
        const chips = subject.components
          .map(function (c) {
            return `<span class="weight-chip">${escapeHtml(c.name)}: <strong>${formatScore(c.weight)}%</strong></span>`;
          })
          .join("");

        return `
          <div class="subject-item-card">
            <div class="subject-item-top">
              <div>
                <span class="subject-code-tag">${escapeHtml(subject.code)}</span>
                <span class="badge badge-neutral" style="margin-left:6px;">${formatScore(subject.units)} units</span>
                <h3 class="subject-item-title">${escapeHtml(subject.name)}</h3>
                <div class="text-muted" style="font-size:12px;">${escapeHtml(subject.academicPeriod || "")}</div>
              </div>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-subject-action="edit" data-id="${subject.id}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-subject-action="delete" data-id="${subject.id}">Delete</button>
              </div>
            </div>
            <div class="subject-chips">${chips}</div>
            <div class="subject-item-meta">
              <span>${analysis.completeRecords.length} complete &bull; ${analysis.incompleteRecords.length} incomplete</span>
              <span>Class Avg: <strong>${analysis.classAverage !== null ? formatGrade(analysis.classAverage) : "—"}</strong></span>
            </div>
          </div>`;
      })
      .join("");
  }

  /* ---------------- PROFESSOR VIEW 4: GRADE MANAGEMENT ---------------- */

  function renderProfGradesView() {
    const prereq = document.getElementById("grades-prereq-empty");
    const workspace = document.getElementById("grades-workspace");
    const subjects = profData.subjects || [];
    const students = profData.students || [];

    if (subjects.length === 0 || students.length === 0) {
      workspace.classList.add("hidden");
      prereq.classList.remove("hidden");
      prereq.innerHTML = `
        <div class="empty-state">
          <h3>Setup Required</h3>
          <p>Add at least one student and one subject before recording official grades.</p>
          <button type="button" class="btn btn-primary" data-navigate="${students.length === 0 ? "students" : "subjects"}">
            Go to ${students.length === 0 ? "Student Management" : "Subject Management"}
          </button>
        </div>`;
      return;
    }

    prereq.classList.add("hidden");
    workspace.classList.remove("hidden");

    const selectedSubjectId = getSelectedProfSubjectId();
    populateProfSubjectSelect(document.getElementById("grade-subject-select"), selectedSubjectId);

    const stuSel = document.getElementById("grade-student-select");
    const curStuId = stuSel.value && getProfStudentById(stuSel.value) ? stuSel.value : String(students[0].id);
    stuSel.innerHTML = students
      .map(function (s) {
        const sel = String(s.id) === String(curStuId) ? " selected" : "";
        return `<option value="${s.id}"${sel}>${escapeHtml(s.studentCode)} — ${escapeHtml(s.name)}</option>`;
      })
      .join("");

    document.getElementById("prof-ass-date").value = todayIsoDate();
    renderProfGradeInputs(selectedSubjectId, curStuId);
    renderProfAssessmentsForSelection(selectedSubjectId, curStuId);
    renderProfGradebookTable(selectedSubjectId);
  }

  function renderProfGradeInputs(subjectId, studentId) {
    const subject = getProfSubjectById(subjectId);
    const container = document.getElementById("grade-score-inputs");
    const notice = document.getElementById("grade-duplicate-notice");
    const errBox = document.getElementById("grade-form-error");
    errBox.classList.add("hidden");
    if (!subject) return;

    const existing = findProfGrade(studentId, subjectId);
    notice.classList.toggle("hidden", !existing);
    document.getElementById("grade-override-input").value =
      existing && existing.officialGradeOverride !== null && existing.officialGradeOverride !== undefined
        ? String(existing.officialGradeOverride)
        : "";
    document.getElementById("grade-remarks-input").value = existing ? existing.remarks || "" : "";
    document.getElementById("grade-is-official-check").checked = existing ? Boolean(existing.isOfficial) : true;

    container.innerHTML = subject.components
      .map(function (comp) {
        const savedVal = existing && existing.scores ? existing.scores[comp.id] : null;
        return `
          <div class="score-card-input">
            <div class="score-card-label">
              <label for="score-input-${escapeHtml(comp.id)}">${escapeHtml(comp.name)}</label>
              <span class="score-weight-pill">${formatScore(comp.weight)}%</span>
            </div>
            <input type="number" id="score-input-${escapeHtml(comp.id)}" class="form-control grade-score-field mono-input"
              data-comp-id="${escapeHtml(comp.id)}" min="0" max="100" step="0.01" placeholder="0 – 100 (or blank)"
              value="${savedVal !== null && savedVal !== undefined ? escapeHtml(savedVal) : ""}">
          </div>`;
      })
      .join("");

    // Populate granular assessment category dropdown
    const compSel = document.getElementById("prof-ass-comp");
    compSel.innerHTML = subject.components
      .map(function (c) { return `<option value="${escapeHtml(c.id)}">${escapeHtml(c.name)} (${formatScore(c.weight)}%)</option>`; })
      .join("");

    updateProfGradeLivePreview();
  }

  function updateProfGradeLivePreview() {
    const subjectId = document.getElementById("grade-subject-select").value;
    const subject = getProfSubjectById(subjectId);
    const formulaEl = document.getElementById("grade-preview-formula");
    const resultEl = document.getElementById("grade-preview-result");
    if (!subject) return;

    const rawValues = subject.components.map(function (c) {
      const inp = document.querySelector(`.grade-score-field[data-comp-id="${c.id}"]`);
      return inp ? inp.value : "";
    });
    const check = LA.validateScores(rawValues);
    const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
    const overrideRaw = document.getElementById("grade-override-input").value.trim();

    if (overrideRaw !== "") {
      const ov = Number(overrideRaw);
      if (!Number.isFinite(ov) || ov < 0 || ov > 100) {
        formulaEl.textContent = "Official grade override must be between 0 and 100.";
        resultEl.innerHTML = '<span class="badge badge-error">Invalid</span>';
        return;
      }
      formulaEl.textContent = `Official professor override active: ${formatGrade(ov)}%`;
      resultEl.innerHTML = `<span class="badge badge-official" style="font-size:15px;padding:5px 12px;">${formatGrade(ov)}%</span>`;
      return;
    }

    if (!check.valid) {
      formulaEl.textContent = check.error;
      resultEl.innerHTML = '<span class="badge badge-error">Invalid Score</span>';
      return;
    }
    if (!check.isComplete) {
      formulaEl.textContent = "Missing required component score(s) — saved as Incomplete";
      resultEl.innerHTML = '<span class="badge badge-incomplete">Incomplete</span>';
      return;
    }

    const weighted = LA.calculateWeightedGrade(check.numericScores, weightsDec);
    const expr = check.numericScores
      .map(function (s, idx) { return `(${formatScore(s)})(${formatDecimalWeight(weightsDec[idx])})`; })
      .join(" + ");
    formulaEl.textContent = `${expr} = ${formatGrade(weighted)}`;
    resultEl.innerHTML = `<span class="badge badge-official" style="font-size:15px;padding:5px 12px;">${formatGrade(weighted)}</span>`;
  }

  async function handleProfGradeSubmit(event) {
    event.preventDefault();
    const subjectId = Number(document.getElementById("grade-subject-select").value);
    const studentId = Number(document.getElementById("grade-student-select").value);
    const subject = getProfSubjectById(subjectId);
    const errBox = document.getElementById("grade-form-error");
    if (!subject) return;

    const scoresObj = {};
    const rawValues = [];
    subject.components.forEach(function (c) {
      const inp = document.querySelector(`.grade-score-field[data-comp-id="${c.id}"]`);
      const val = inp ? inp.value.trim() : "";
      rawValues.push(val);
      scoresObj[c.id] = val === "" ? null : Number(val);
    });

    const check = LA.validateScores(rawValues);
    if (!check.valid) {
      errBox.textContent = check.error;
      errBox.classList.remove("hidden");
      return;
    }

    const overrideRaw = document.getElementById("grade-override-input").value.trim();
    const officialGradeOverride = overrideRaw === "" ? null : Number(overrideRaw);
    if (officialGradeOverride !== null && (!Number.isFinite(officialGradeOverride) || officialGradeOverride < 0 || officialGradeOverride > 100)) {
      errBox.textContent = "Official grade override must be between 0 and 100.";
      errBox.classList.remove("hidden");
      return;
    }

    const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
    const computedPercentage = check.isComplete ? LA.calculateWeightedGrade(check.numericScores, weightsDec) : null;
    const isOfficial = document.getElementById("grade-is-official-check").checked;
    const remarks = document.getElementById("grade-remarks-input").value.trim();

    errBox.classList.add("hidden");
    try {
      const res = await API.saveProfessorGrade({
        subjectId,
        studentId,
        scores: scoresObj,
        computedPercentage,
        officialGradeOverride,
        isOfficial,
        remarks
      });
      profData = res.data;
      showToast(isOfficial ? "Official grade saved and published!" : "Draft grade saved.", "success");
      renderProfGradeInputs(subjectId, studentId);
      renderProfGradebookTable(subjectId);
    } catch (err) {
      errBox.textContent = err.message || "Failed to save grade.";
      errBox.classList.remove("hidden");
    }
  }

  function renderProfAssessmentsForSelection(subjectId, studentId) {
    const subject = getProfSubjectById(subjectId);
    const wrap = document.getElementById("prof-assessments-table-wrap");
    if (!subject) return;

    const compNameMap = {};
    subject.components.forEach(function (c) { compNameMap[c.id] = c.name; });

    const items = (profData.assessments || []).filter(function (a) {
      return Number(a.subjectId) === Number(subjectId) && Number(a.studentId) === Number(studentId);
    });

    if (items.length === 0) {
      wrap.innerHTML = '<div class="empty-state" style="padding:16px;"><p style="margin:0;">No individual professor assessment items logged for this student yet.</p></div>';
      return;
    }

    wrap.innerHTML = `
      <table class="data-table">
        <thead><tr><th>Title</th><th>Category</th><th class="num">Score / Max</th><th class="num">%</th><th>Date</th><th class="actions-cell">Action</th></tr></thead>
        <tbody>
          ${items
            .map(function (a) {
              const pct = LA.calculateAssessmentPercentage(a.scoreObtained, a.maxScore);
              return `
                <tr>
                  <td><strong>${escapeHtml(a.title)}</strong></td>
                  <td><span class="badge badge-neutral">${escapeHtml(compNameMap[a.componentKey] || a.componentKey)}</span></td>
                  <td class="num mono-text">${formatScore(a.scoreObtained)} / ${formatScore(a.maxScore)}</td>
                  <td class="num"><strong>${formatGrade(pct)}%</strong></td>
                  <td class="text-muted">${escapeHtml(a.assessmentDate)}</td>
                  <td class="actions-cell">
                    <button type="button" class="btn btn-danger-ghost btn-sm" data-prof-ass-delete="${a.id}">Delete</button>
                  </td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;
  }

  function renderProfGradebookTable(subjectId) {
    const subject = getProfSubjectById(subjectId);
    const wrap = document.getElementById("gradebook-table-wrap");
    if (!subject) return;

    document.getElementById("gradebook-title").textContent = `${subject.code} Gradebook`;
    document.getElementById("gradebook-subtitle").textContent =
      `${subject.name} — Showing all ${(profData.students || []).length} enrolled student(s)`;

    const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
    const compHeaders = subject.components
      .map(function (c) {
        return `<th class="num">${escapeHtml(c.name)}<br><span style="font-weight:500;text-transform:none;">(${formatScore(c.weight)}%)</span></th>`;
      })
      .join("");

    const rowsHtml = (profData.students || [])
      .map(function (student) {
        const rec = findProfGrade(student.id, subject.id);
        let statusBadge = '<span class="badge badge-neutral">No Record</span>';
        let weightedDisplay = '<span class="text-muted">—</span>';

        const scoreCells = subject.components
          .map(function (comp) {
            const val = rec && rec.scores ? rec.scores[comp.id] : null;
            return val == null ? '<td class="num text-muted">—</td>' : `<td class="num">${formatScore(val)}</td>`;
          })
          .join("");

        if (rec) {
          const rawScores = subject.components.map(function (c) { return rec.scores ? rec.scores[c.id] : null; });
          const computed = LA.calculateWeightedGrade(rawScores, weightsDec);
          const effective = rec.officialGradeOverride !== null && rec.officialGradeOverride !== undefined
            ? Number(rec.officialGradeOverride)
            : computed;

          if (effective !== null) {
            statusBadge = rec.isOfficial
              ? '<span class="badge badge-official">Official</span>'
              : '<span class="badge badge-complete">Draft</span>';
            weightedDisplay = `<strong>${formatGrade(effective)}</strong>`;
          } else {
            statusBadge = '<span class="badge badge-incomplete">Incomplete</span>';
            weightedDisplay = '<span class="text-muted">Incomplete</span>';
          }
        }

        const deleteBtn = rec
          ? `<button type="button" class="btn btn-danger-ghost btn-sm" data-grade-action="delete" data-student-id="${student.id}" data-subject-id="${subject.id}">Remove</button>`
          : "";

        return `
          <tr>
            <td class="mono-text">${escapeHtml(student.studentCode)}</td>
            <td><strong>${escapeHtml(student.name)}</strong></td>
            ${scoreCells}
            <td>${statusBadge}</td>
            <td class="num">${weightedDisplay}</td>
            <td class="actions-cell">
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-grade-action="edit" data-student-id="${student.id}">${rec ? "Edit" : "Enter"}</button>
                ${deleteBtn}
              </div>
            </td>
          </tr>`;
      })
      .join("");

    wrap.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Student ID</th>
            <th>Student Name</th>
            ${compHeaders}
            <th>Status</th>
            <th class="num">Weighted Grade</th>
            <th class="actions-cell">Actions</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;
  }

  /* ---------------- PROFESSOR VIEW 5: ANALYTICS & MATHEMATICS ---------------- */

  function renderProfAnalysisView() {
    const allSubjects = profData.subjects || [];
    const allStudents = profData.students || [];
    const allGrades = profData.grades || [];

    // Populate Period Filter
    const periodEl = document.getElementById("analysis-period-select");
    const prevPeriod = periodEl.value || "all";
    const periods = Array.from(
      new Set(allSubjects.map(function (s) { return s.academicPeriod; }).filter(Boolean))
    );
    periodEl.innerHTML =
      '<option value="all">All Periods</option>' +
      periods.map(function (p) {
        return `<option value="${escapeHtml(p)}"${p === prevPeriod ? " selected" : ""}>${escapeHtml(p)}</option>`;
      }).join("");

    const activePeriod = periodEl.value || "all";
    const filteredSubjects = activePeriod === "all"
      ? allSubjects
      : allSubjects.filter(function (s) { return s.academicPeriod === activePeriod; });

    const selectedSubjectId = filteredSubjects.some(function (s) { return String(s.id) === getSelectedProfSubjectId(); })
      ? getSelectedProfSubjectId()
      : filteredSubjects[0] ? String(filteredSubjects[0].id) : "";

    populateProfSubjectSelect(document.getElementById("analysis-subject-select"), selectedSubjectId, filteredSubjects);

    const stuFilterEl = document.getElementById("analysis-student-filter");
    const prevStuFilter = stuFilterEl.value || "all";
    stuFilterEl.innerHTML =
      '<option value="all">All Students</option>' +
      allStudents.map(function (s) {
        return `<option value="${s.id}"${String(s.id) === String(prevStuFilter) ? " selected" : ""}>${escapeHtml(s.studentCode)} — ${escapeHtml(s.name)}</option>`;
      }).join("");
    const activeStuFilter = stuFilterEl.value || "all";

    const subject = getProfSubjectById(selectedSubjectId);
    const emptyEl = document.getElementById("analysis-empty-state");
    const contentEl = document.getElementById("analysis-content");

    if (!subject) {
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      emptyEl.innerHTML = '<div class="empty-state"><h3>No Subject Available</h3><p>Add subjects and grades to view class analytics.</p></div>';
      return;
    }

    const filteredStudents = activeStuFilter === "all"
      ? allStudents
      : allStudents.filter(function (s) { return String(s.id) === String(activeStuFilter); });

    const analysis = LA.analyzeSubjectPerformance(subject, filteredStudents, allGrades);

    if (analysis.completeRecords.length === 0) {
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      emptyEl.innerHTML = `
        <div class="empty-state">
          <h3>No Complete Grade Records Matching Current Filter</h3>
          <p>Enter complete scores in Grade Management or adjust your student/period filters.</p>
          <button type="button" class="btn btn-primary" data-navigate="grades">Manage Grades</button>
        </div>`;
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");

    const supportStudents = analysis.completeRecords
      .filter(function (r) { return r.weightedGrade < 75; })
      .map(function (r) {
        return { student: r.student, reason: `Weighted grade below passing (${formatGrade(r.weightedGrade)}%)`, badge: "badge-error", tag: "Below 75%" };
      })
      .concat(
        analysis.incompleteRecords.map(function (r) {
          return { student: r.student, reason: `Missing required score(s): ${r.missingComponents.join(", ")}`, badge: "badge-incomplete", tag: "Incomplete" };
        })
      );

    document.getElementById("analysis-class-avg").textContent = formatGrade(analysis.classAverage);
    document.getElementById("analysis-complete-count").textContent = `Based on ${analysis.completeRecords.length} complete record(s)`;
    document.getElementById("analysis-highest").textContent = formatGrade(analysis.highest.weightedGrade);
    document.getElementById("analysis-highest-name").textContent = analysis.highest.student.name;
    document.getElementById("analysis-lowest").textContent = formatGrade(analysis.lowest.weightedGrade);
    document.getElementById("analysis-lowest-name").textContent = analysis.lowest.student.name;
    document.getElementById("analysis-support-count").textContent = String(supportStudents.length);
    document.getElementById("analysis-incomplete-hint").textContent = `${analysis.incompleteRecords.length} incomplete • ${supportStudents.length - analysis.incompleteRecords.length} below 75%`;

    // Student Bar Chart
    document.getElementById("analysis-bar-chart").innerHTML = buildBarChartSvg(
      analysis.completeRecords.map(function (r) {
        return { label: r.student.name, sub: r.student.studentCode, value: r.weightedGrade };
      }),
      analysis.classAverage,
      "sub"
    );

    // Component Averages Bars & Table
    document.getElementById("analysis-component-bars").innerHTML = subject.components
      .map(function (comp, idx) {
        const avg = analysis.columnAverages[idx];
        return `
          <div class="comp-bar-row">
            <div class="comp-bar-meta">
              <span class="comp-bar-name">${escapeHtml(comp.name)} <span class="text-muted">(${formatScore(comp.weight)}%)</span></span>
              <span class="comp-bar-val">${formatGrade(avg)}</span>
            </div>
            <div class="comp-bar-track"><div class="comp-bar-fill" style="width:${Math.max(0, Math.min(100, avg)).toFixed(2)}%;"></div></div>
          </div>`;
      })
      .join("");

    document.getElementById("analysis-component-table-wrap").innerHTML = `
      <table class="data-table">
        <thead><tr><th>Assessment Category</th><th class="num">Weight</th><th class="num">Class Average</th></tr></thead>
        <tbody>
          ${subject.components
            .map(function (comp, idx) {
              return `<tr><td><strong>${escapeHtml(comp.name)}</strong></td><td class="num">${formatScore(comp.weight)}%</td><td class="num"><strong>${formatGrade(analysis.columnAverages[idx])}</strong></td></tr>`;
            })
            .join("")}
        </tbody>
      </table>`;

    // Cross-Subject Comparison
    document.getElementById("analysis-subject-comparison").innerHTML = filteredSubjects
      .map(function (sub) {
        const subAn = LA.analyzeSubjectPerformance(sub, allStudents, allGrades);
        const avg = subAn.classAverage;
        return `
          <div class="comp-bar-row">
            <div class="comp-bar-meta">
              <span class="comp-bar-name">${escapeHtml(sub.code)} — ${escapeHtml(sub.name)}</span>
              <span class="comp-bar-val">${avg !== null ? formatGrade(avg) + "%" : "No Data"}</span>
            </div>
            <div class="comp-bar-track"><div class="comp-bar-fill" style="width:${avg !== null ? Math.max(0, Math.min(100, avg)).toFixed(2) : 0}%;"></div></div>
          </div>`;
      })
      .join("");

    // Grade Distribution
    const dist = LA.buildGradeDistribution(analysis.completeRecords.map(function (r) { return r.weightedGrade; }));
    const maxBucket = Math.max(1, analysis.completeRecords.length);
    document.getElementById("analysis-distribution").innerHTML = dist
      .map(function (b) {
        const pct = (b.count / maxBucket) * 100;
        return `
          <div class="comp-bar-row">
            <div class="comp-bar-meta">
              <span class="comp-bar-name">${escapeHtml(b.label)}</span>
              <span class="comp-bar-val" style="color:${b.color};">${b.count} student(s) (${pct.toFixed(0)}%)</span>
            </div>
            <div class="comp-bar-track"><div class="comp-bar-fill" style="width:${pct.toFixed(1)}%;background:${b.color};"></div></div>
          </div>`;
      })
      .join("");

    // Academic Support Card
    const supportCard = document.getElementById("analysis-support-card");
    if (supportStudents.length === 0) {
      supportCard.classList.add("hidden");
    } else {
      supportCard.classList.remove("hidden");
      document.getElementById("analysis-support-table-wrap").innerHTML = `
        <table class="data-table">
          <thead><tr><th>Student ID</th><th>Student Name</th><th>Section</th><th>Reason</th><th>Priority</th></tr></thead>
          <tbody>
            ${supportStudents
              .map(function (s) {
                return `<tr>
                  <td class="mono-text">${escapeHtml(s.student.studentCode)}</td>
                  <td><strong>${escapeHtml(s.student.name)}</strong></td>
                  <td>${escapeHtml(s.student.section || "—")}</td>
                  <td>${escapeHtml(s.reason)}</td>
                  <td><span class="badge ${s.badge}">${escapeHtml(s.tag)}</span></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }

    // Ranked Comparison Table
    const ranked = analysis.completeRecords.slice().sort(function (a, b) { return b.weightedGrade - a.weightedGrade; });
    const compHeaders = subject.components.map(function (c) { return `<th class="num">${escapeHtml(c.name)}</th>`; }).join("");
    document.getElementById("analysis-comparison-table-wrap").innerHTML = `
      <table class="data-table">
        <thead>
          <tr><th>Rank</th><th>Student</th>${compHeaders}<th class="num">Weighted Grade</th><th class="num">vs. Class Avg</th><th>Status</th></tr>
        </thead>
        <tbody>
          ${ranked
            .map(function (item, idx) {
              const diff = item.weightedGrade - analysis.classAverage;
              const diffSign = diff >= 0 ? "+" : "";
              const diffCls = diff >= 0 ? "delta-pos" : "delta-neg";
              const scoreCols = item.scores.map(function (sc) { return `<td class="num">${formatScore(sc)}</td>`; }).join("");
              return `
                <tr>
                  <td><strong>#${idx + 1}</strong></td>
                  <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.studentCode)}</span></td>
                  ${scoreCols}
                  <td class="num"><strong>${formatGrade(item.weightedGrade)}</strong></td>
                  <td class="num ${diffCls}">${diffSign}${formatGrade(diff)}</td>
                  <td>${item.gradeRecord.isOfficial ? '<span class="badge badge-official">Official</span>' : '<span class="badge badge-complete">Complete</span>'}</td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;

    // Incomplete Records Card
    const incCard = document.getElementById("analysis-incomplete-card");
    if (analysis.incompleteRecords.length === 0) {
      incCard.classList.add("hidden");
    } else {
      incCard.classList.remove("hidden");
      document.getElementById("analysis-incomplete-table-wrap").innerHTML = `
        <table class="data-table">
          <thead><tr><th>Student ID</th><th>Student Name</th><th>Missing Component(s)</th><th>Status</th></tr></thead>
          <tbody>
            ${analysis.incompleteRecords
              .map(function (item) {
                return `<tr>
                  <td class="mono-text">${escapeHtml(item.student.studentCode)}</td>
                  <td><strong>${escapeHtml(item.student.name)}</strong></td>
                  <td>${escapeHtml(item.missingComponents.join(", "))}</td>
                  <td><span class="badge badge-incomplete">Incomplete (Excluded)</span></td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>`;
    }
  }

  /* ---------------- PROFESSOR VIEW 6: REPORTS ---------------- */

  let lastReportCsv = { filename: "report.csv", content: "" };

  function renderProfReportsView() {
    const type = document.getElementById("report-type-select").value;
    const subjects = profData.subjects || [];
    const students = profData.students || [];

    const subField = document.getElementById("report-subject-field");
    const stuField = document.getElementById("report-student-field");
    subField.classList.toggle("hidden", type === "student_individual");
    stuField.classList.toggle("hidden", type !== "student_individual");

    populateProfSubjectSelect(document.getElementById("report-subject-select"), getSelectedProfSubjectId());
    const stuSel = document.getElementById("report-student-select");
    if (students.length === 0) {
      stuSel.innerHTML = '<option value="">No students available</option>';
      stuSel.disabled = true;
    } else {
      stuSel.disabled = false;
      const prevStu = stuSel.value && getProfStudentById(stuSel.value) ? stuSel.value : String(students[0].id);
      stuSel.innerHTML = students.map(function (s) {
        return `<option value="${s.id}"${String(s.id) === String(prevStu) ? " selected" : ""}>${escapeHtml(s.studentCode)} — ${escapeHtml(s.name)}</option>`;
      }).join("");
    }

    const card = document.getElementById("report-preview-card");
    const generatedAt = new Date().toLocaleString();

    if (type === "student_individual") {
      const stu = getProfStudentById(stuSel.value);
      if (!stu) {
        lastReportCsv = { filename: "report.csv", content: "" };
        card.innerHTML = '<div class="empty-state"><p>No students available.</p></div>';
        return;
      }
      const csvRows = [["Student ID", "Student Name", "Subject Code", "Subject Name", "Status", "Weighted Grade"]];
      const htmlRows = subjects
        .map(function (sub) {
          const rec = findProfGrade(stu.id, sub.id);
          const weightsDec = LA.percentagesToDecimals(sub.components.map(function (c) { return c.weight; }));
          const rawScores = rec ? sub.components.map(function (c) { return rec.scores ? rec.scores[c.id] : null; }) : [];
          const computed = rec ? LA.calculateWeightedGrade(rawScores, weightsDec) : null;
          const eff = rec && rec.officialGradeOverride != null ? Number(rec.officialGradeOverride) : computed;
          const status = !rec ? "No Record" : eff !== null ? (rec.isOfficial ? "Official" : "Draft") : "Incomplete";
          csvRows.push([stu.studentCode, stu.name, sub.code, sub.name, status, eff !== null ? formatGrade(eff) : ""]);
          return `<tr><td><strong>${escapeHtml(sub.code)}</strong></td><td>${escapeHtml(sub.name)}</td><td>${status}</td><td class="num"><strong>${eff !== null ? formatGrade(eff) : "—"}</strong></td></tr>`;
        })
        .join("");

      lastReportCsv = {
        filename: `${stu.studentCode}_performance_report.csv`,
        content: csvRows.map(function (r) { return r.map(csvCell).join(","); }).join("\n")
      };

      card.innerHTML = `
        <div class="report-header">
          <div>
            <h2>Individual Student Academic Report</h2>
            <p class="card-subtitle">${escapeHtml(stu.name)} (${escapeHtml(stu.studentCode)}) • ${escapeHtml(stu.section || "No Section")}</p>
          </div>
          <div class="text-muted" style="font-size:12px;">Prepared by ${escapeHtml(currentUser.fullName)}<br>${escapeHtml(generatedAt)}</div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Subject Code</th><th>Subject Name</th><th>Status</th><th class="num">Final Grade</th></tr></thead>
            <tbody>${htmlRows}</tbody>
          </table>
        </div>`;
      return;
    }

    const sub = getProfSubjectById(document.getElementById("report-subject-select").value);
    if (!sub) {
      lastReportCsv = { filename: "report.csv", content: "" };
      card.innerHTML = '<div class="empty-state"><p>No subjects configured.</p></div>';
      return;
    }
    const analysis = LA.analyzeSubjectPerformance(sub, students, profData.grades || []);

    if (type === "support_alert") {
      const flagged = analysis.completeRecords
        .filter(function (r) { return r.weightedGrade < 75; })
        .map(function (r) { return { stu: r.student, status: "Below 75%", grade: formatGrade(r.weightedGrade), note: "Needs Academic Support" }; })
        .concat(
          analysis.incompleteRecords.map(function (r) {
            return { stu: r.student, status: "Incomplete", grade: "—", note: "Missing: " + r.missingComponents.join(", ") };
          })
        );
      const csvRows = [["Student ID", "Student Name", "Section", "Status", "Grade", "Details"]];
      flagged.forEach(function (f) { csvRows.push([f.stu.studentCode, f.stu.name, f.stu.section, f.status, f.grade, f.note]); });
      lastReportCsv = {
        filename: `${sub.code.replace(/\s+/g, "_")}_academic_support_report.csv`,
        content: csvRows.map(function (r) { return r.map(csvCell).join(","); }).join("\n")
      };

      card.innerHTML = `
        <div class="report-header">
          <div>
            <h2>Academic Support &amp; Incomplete Report — ${escapeHtml(sub.code)}</h2>
            <p class="card-subtitle">${escapeHtml(sub.name)} (${escapeHtml(sub.academicPeriod || "")})</p>
          </div>
          <div class="text-muted" style="font-size:12px;">Prepared by ${escapeHtml(currentUser.fullName)}<br>${escapeHtml(generatedAt)}</div>
        </div>
        ${
          flagged.length === 0
            ? '<div class="empty-state"><h3>No Flagged Students</h3><p>All recorded students in this subject are passing with complete scores.</p></div>'
            : `<div class="table-wrap"><table class="data-table">
                 <thead><tr><th>Student ID</th><th>Student Name</th><th>Section</th><th>Flag</th><th class="num">Grade</th><th>Notes</th></tr></thead>
                 <tbody>${flagged.map(function (f) {
                   return `<tr><td class="mono-text">${escapeHtml(f.stu.studentCode)}</td><td><strong>${escapeHtml(f.stu.name)}</strong></td><td>${escapeHtml(f.stu.section || "—")}</td><td>${escapeHtml(f.status)}</td><td class="num">${escapeHtml(f.grade)}</td><td>${escapeHtml(f.note)}</td></tr>`;
                 }).join("")}</tbody>
               </table></div>`
        }`;
      return;
    }

    // Default: Class Summary Report
    const csvRows = [["Student ID", "Student Name", "Section"].concat(sub.components.map(function (c) { return c.name; })).concat(["Weighted Grade", "Status"])];
    const rows = analysis.completeRecords
      .slice()
      .sort(function (a, b) { return b.weightedGrade - a.weightedGrade; })
      .map(function (r) {
        csvRows.push([r.student.studentCode, r.student.name, r.student.section].concat(r.scores.map(formatScore)).concat([formatGrade(r.weightedGrade), r.gradeRecord.isOfficial ? "Official" : "Complete"]));
        return `<tr>
          <td class="mono-text">${escapeHtml(r.student.studentCode)}</td>
          <td><strong>${escapeHtml(r.student.name)}</strong></td>
          ${r.scores.map(function (sc) { return `<td class="num">${formatScore(sc)}</td>`; }).join("")}
          <td class="num"><strong>${formatGrade(r.weightedGrade)}</strong></td>
          <td>${r.gradeRecord.isOfficial ? '<span class="badge badge-official">Official</span>' : '<span class="badge badge-complete">Complete</span>'}</td>
        </tr>`;
      })
      .concat(
        analysis.incompleteRecords.map(function (r) {
          csvRows.push([r.student.studentCode, r.student.name, r.student.section].concat(sub.components.map(function () { return ""; })).concat(["Incomplete", "Excluded"]));
          return `<tr>
            <td class="mono-text">${escapeHtml(r.student.studentCode)}</td>
            <td><strong>${escapeHtml(r.student.name)}</strong></td>
            ${sub.components.map(function () { return '<td class="num text-muted">—</td>'; }).join("")}
            <td class="num text-muted">Incomplete</td>
            <td><span class="badge badge-incomplete">Excluded</span></td>
          </tr>`;
        })
      );

    lastReportCsv = {
      filename: `${sub.code.replace(/\s+/g, "_")}_class_grade_report.csv`,
      content: csvRows.map(function (r) { return r.map(csvCell).join(","); }).join("\n")
    };

    card.innerHTML = `
      <div class="report-header">
        <div>
          <h2>Class Subject Grade Report — ${escapeHtml(sub.code)}</h2>
          <p class="card-subtitle">${escapeHtml(sub.name)} • Class Average: <strong>${analysis.classAverage !== null ? formatGrade(analysis.classAverage) : "—"}</strong></p>
        </div>
        <div class="text-muted" style="font-size:12px;">Prepared by ${escapeHtml(currentUser.fullName)}<br>${escapeHtml(generatedAt)}</div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Student Name</th>
              ${sub.components.map(function (c) { return `<th class="num">${escapeHtml(c.name)} (${formatScore(c.weight)}%)</th>`; }).join("")}
              <th class="num">Weighted Grade</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>${rows.join("") || '<tr><td colspan="6" class="text-center text-muted">No recorded grades yet.</td></tr>'}</tbody>
        </table>
      </div>`;
  }

  function csvCell(val) {
    const str = String(val == null ? "" : val);
    return `"${str.replace(/"/g, '""')}"`;
  }

  function downloadCsvReport() {
    if (!lastReportCsv.content) {
      showToast("No report data available to export yet.", "warning");
      return;
    }
    const blob = new Blob([lastReportCsv.content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = lastReportCsv.filename || "report.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${lastReportCsv.filename}`, "success");
  }

  /* ==========================================================================
     SECTION 7: SHARED PROFILE VIEW
     ========================================================================== */

  function renderProfileView() {
    const isProf = currentUser.role === "professor";
    document.getElementById("profile-role-badge").textContent = isProf ? "Professor" : "Student";
    document.getElementById("profile-email").value = currentUser.email || "";
    document.getElementById("profile-fullname").value = currentUser.fullName || "";
    document.getElementById("profile-section").value = currentUser.sectionOrDept || "";
    document.getElementById("profile-section-label").textContent = isProf ? "Department / Faculty" : "Course / Section";
    document.getElementById("profile-student-code-group").classList.toggle("hidden", isProf);
    document.getElementById("profile-student-code").value = currentUser.studentCode || "";
    document.getElementById("profile-form-error").classList.add("hidden");
  }

  /* ==========================================================================
     SECTION 8: EVENT WIRING & INITIALIZATION
     ========================================================================== */

  function bindEvents() {
    // Landing Role Cards — direct entry without login/registration
    document.querySelectorAll("[data-select-role]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        enterRolePortal(btn.dataset.selectRole);
      });
    });

    // Sidebar Nav & Global Delegated Actions
    document.querySelectorAll(".nav-item[data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchView(btn.dataset.view);
      });
    });

    document.body.addEventListener("click", function (event) {
      const switchRoleBtn = event.target.closest('[data-action="switch-role"]');
      if (switchRoleBtn) {
        handleSwitchRole(false);
        return;
      }
      const navTrigger = event.target.closest("[data-navigate]");
      if (navTrigger) {
        switchView(navTrigger.dataset.navigate);
        return;
      }
      const closeModalBtn = event.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        document.getElementById(closeModalBtn.dataset.closeModal).classList.add("hidden");
        return;
      }
    });

    // Mobile Sidebar
    document.getElementById("sidebar-open-btn").addEventListener("click", openSidebarMobile);
    document.getElementById("sidebar-close-btn").addEventListener("click", closeSidebarMobile);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeSidebarMobile);

    // Confirmation Modal
    document.getElementById("confirm-modal-cancel").addEventListener("click", closeConfirmDialog);
    document.getElementById("confirm-modal-close").addEventListener("click", closeConfirmDialog);
    document.getElementById("confirm-modal-ok").addEventListener("click", function () {
      const cb = confirmCallback;
      closeConfirmDialog();
      if (typeof cb === "function") cb();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeConfirmDialog();
        document.getElementById("student-record-modal").classList.add("hidden");
        document.getElementById("scale-editor-modal").classList.add("hidden");
        closeSidebarMobile();
      }
    });

    // ---------------- STUDENT EVENTS ----------------
    document.getElementById("stu-subject-form").addEventListener("submit", handleStuSubjectSubmit);
    document.getElementById("stu-sub-cancel").addEventListener("click", resetStuSubjectForm);

    document.getElementById("stu-sub-categories-list").addEventListener("input", function (event) {
      const idx = Number(event.target.dataset.stuCatIndex);
      if (!Number.isInteger(idx) || !stuSubjectDraftCategories[idx]) return;
      if (event.target.classList.contains("stu-cat-name-input")) {
        stuSubjectDraftCategories[idx].name = event.target.value;
      } else if (event.target.classList.contains("stu-cat-weight-input")) {
        stuSubjectDraftCategories[idx].weight = event.target.value;
        updateStuSubjectWeightBadge();
      }
    });

    document.getElementById("stu-sub-categories-list").addEventListener("click", function (event) {
      const rem = event.target.closest(".btn-stu-remove-cat");
      if (!rem || stuSubjectDraftCategories.length <= 1) return;
      stuSubjectDraftCategories.splice(Number(rem.dataset.stuCatIndex), 1);
      renderStuSubjectCategoryInputs();
    });

    document.getElementById("btn-stu-add-cat").addEventListener("click", function () {
      stuSubjectDraftCategories.push({ name: "Activities", weight: 0 });
      renderStuSubjectCategoryInputs();
    });

    document.getElementById("btn-stu-reset-cat").addEventListener("click", function () {
      stuSubjectDraftCategories = getDefaultComponents();
      renderStuSubjectCategoryInputs();
    });

    document.getElementById("stu-subjects-list-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-stu-sub-action]");
      if (!btn) return;
      const action = btn.dataset.stuSubAction;
      const id = Number(btn.dataset.id);
      if (action === "scores") {
        saveUiPref("stuSelectedSubjectId", id);
        switchView("stu-assessments");
      } else if (action === "edit") {
        startEditStuSubject(id);
      } else if (action === "delete") {
        openConfirmDialog("Delete Subject", "Delete this subject and all its personal assessments?", "Delete", async function () {
          try {
            const res = await API.deleteStudentSubject(id);
            studentData = res.data;
            showToast("Subject deleted.", "warning");
            resetStuSubjectForm();
            renderStudentSubjectsView();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    });

    // Student Assessments
    document.getElementById("stu-ass-subject-filter").addEventListener("change", function (e) {
      saveUiPref("stuSelectedSubjectId", Number(e.target.value));
      document.getElementById("stu-ass-category-filter").value = "all";
      resetStuAssessmentForm();
      renderStudentAssessmentsView();
    });

    document.getElementById("stu-ass-category-filter").addEventListener("change", renderStudentAssessmentsView);

    document.getElementById("stu-ass-cat-select").addEventListener("change", function (e) {
      document.getElementById("stu-ass-custom-cat-wrap").classList.toggle("hidden", e.target.value !== "__custom__");
    });

    document.getElementById("stu-ass-score").addEventListener("input", updateStuAssessmentPreview);
    document.getElementById("stu-ass-max").addEventListener("input", updateStuAssessmentPreview);
    document.getElementById("stu-assessment-form").addEventListener("submit", handleStuAssessmentSubmit);
    document.getElementById("stu-ass-cancel").addEventListener("click", resetStuAssessmentForm);

    document.getElementById("stu-ass-table-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-stu-ass-action]");
      if (!btn) return;
      const action = btn.dataset.stuAssAction;
      const id = Number(btn.dataset.id);
      if (action === "edit") {
        startEditStuAssessment(id);
      } else if (action === "delete") {
        openConfirmDialog("Delete Assessment", "Delete this assessment score? Your subject grade will recalculate immediately.", "Delete", async function () {
          try {
            const res = await API.deleteStudentAssessment(id);
            studentData = res.data;
            showToast("Assessment deleted.", "warning");
            renderStudentAssessmentsView();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    });

    // Student GWA Calculator
    document.getElementById("stu-gwa-method-select").addEventListener("change", function (e) {
      saveUpdatedGwaSettings({ calcMethod: e.target.value });
    });

    document.getElementById("stu-gwa-preset-select").addEventListener("change", function (e) {
      const presetKey = e.target.value;
      if (presetKey === "custom") {
        openScaleEditorModal();
        return;
      }
      const preset = LA.GRADE_SCALE_PRESETS[presetKey];
      if (preset) {
        saveUpdatedGwaSettings({ scalePreset: presetKey, scaleConfig: preset });
      }
    });

    document.getElementById("btn-open-scale-modal").addEventListener("click", openScaleEditorModal);

    document.getElementById("scale-tiers-tbody").addEventListener("input", function (e) {
      const idx = Number(e.target.dataset.tierIdx);
      if (!scaleDraftTiers[idx]) return;
      if (e.target.classList.contains("scale-min-inp")) scaleDraftTiers[idx].minPct = Number(e.target.value);
      if (e.target.classList.contains("scale-gp-inp")) scaleDraftTiers[idx].gradePoint = Number(e.target.value);
      if (e.target.classList.contains("scale-stand-inp")) scaleDraftTiers[idx].standing = e.target.value;
    });

    document.getElementById("scale-tiers-tbody").addEventListener("click", function (e) {
      const rem = e.target.closest(".btn-remove-tier");
      if (!rem || scaleDraftTiers.length <= 1) return;
      scaleDraftTiers.splice(Number(rem.dataset.tierIdx), 1);
      renderScaleTiersTable();
    });

    document.getElementById("btn-add-scale-tier").addEventListener("click", function () {
      scaleDraftTiers.push({ minPct: 70, gradePoint: 3.0, standing: "Passing" });
      renderScaleTiersTable();
    });

    document.getElementById("btn-save-scale-config").addEventListener("click", async function () {
      const name = document.getElementById("scale-custom-name").value.trim() || "Custom Scale";
      const direction = document.getElementById("scale-custom-direction").value;
      const errBox = document.getElementById("scale-editor-error");
      if (scaleDraftTiers.length === 0) {
        errBox.textContent = "At least one grade tier is required.";
        errBox.classList.remove("hidden");
        return;
      }
      const sorted = scaleDraftTiers.slice().sort(function (a, b) { return Number(b.minPct) - Number(a.minPct); });
      document.getElementById("scale-editor-modal").classList.add("hidden");
      await saveUpdatedGwaSettings({
        scalePreset: "custom",
        scaleConfig: {
          preset: "custom",
          name,
          direction,
          passingGradePoint: direction === "lower_better" ? 3.0 : 2.0,
          directPercentage: false,
          tiers: sorted
        }
      });
      showToast("Custom grade conversion scale saved.", "success");
    });

    document.getElementById("gwa-manual-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      const code = document.getElementById("gwa-man-code").value.trim();
      const name = document.getElementById("gwa-man-name").value.trim();
      const units = Number(document.getElementById("gwa-man-units").value);
      const isPercent = document.getElementById("gwa-man-type").value === "percent";
      const gradeValue = Number(document.getElementById("gwa-man-grade").value);
      const errBox = document.getElementById("gwa-man-error");

      if (!code || !name || !Number.isFinite(units) || units <= 0 || !Number.isFinite(gradeValue)) {
        errBox.textContent = "Please fill in valid subject code, name, credit units, and grade value.";
        errBox.classList.remove("hidden");
        return;
      }
      if (isPercent && (gradeValue < 0 || gradeValue > 100)) {
        errBox.textContent = "Percentage score must be between 0 and 100.";
        errBox.classList.remove("hidden");
        return;
      }
      errBox.classList.add("hidden");

      const currentManual = (studentData.gwaSettings && studentData.gwaSettings.manualEntries) || [];
      const nextManual = currentManual.concat([{ id: Date.now(), code, name, units, isPercent, gradeValue }]);
      await saveUpdatedGwaSettings({ manualEntries: nextManual });
      document.getElementById("gwa-manual-form").reset();
      document.getElementById("gwa-man-units").value = "3";
      showToast(`Added ${code} to GWA calculation.`, "success");
    });

    document.getElementById("gwa-manual-list-wrap").addEventListener("click", async function (e) {
      const btn = e.target.closest("[data-gwa-remove-manual]");
      if (!btn) return;
      const idx = Number(btn.dataset.gwaRemoveManual);
      const currentManual = ((studentData.gwaSettings && studentData.gwaSettings.manualEntries) || []).slice();
      currentManual.splice(idx, 1);
      await saveUpdatedGwaSettings({ manualEntries: currentManual });
      showToast("Removed manual GWA entry.", "warning");
    });

    // ---------------- PROFESSOR EVENTS ----------------
    document.getElementById("dashboard-subject-select").addEventListener("change", function (e) {
      saveUiPref("profSelectedSubjectId", e.target.value);
      renderProfDashboard();
    });

    document.getElementById("student-form").addEventListener("submit", handleProfStudentSubmit);
    document.getElementById("student-cancel-btn").addEventListener("click", resetProfStudentForm);
    document.getElementById("student-search-input").addEventListener("input", renderProfStudentsView);
    document.getElementById("student-section-filter").addEventListener("change", renderProfStudentsView);

    document.getElementById("students-table-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-student-action]");
      if (!btn) return;
      const action = btn.dataset.studentAction;
      const id = Number(btn.dataset.id);
      if (action === "view") openProfStudentRecordModal(id);
      if (action === "edit") startEditProfStudent(id);
      if (action === "delete") {
        const stu = getProfStudentById(id);
        openConfirmDialog("Delete Student", `Permanently delete "${stu ? stu.name : ""}" and all associated grades?`, "Delete Student", async function () {
          try {
            const res = await API.deleteProfessorStudent(id);
            profData = res.data;
            showToast("Student deleted.", "warning");
            resetProfStudentForm();
            renderProfStudentsView();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    });

    document.getElementById("subject-form").addEventListener("submit", handleProfSubjectSubmit);
    document.getElementById("subject-cancel-btn").addEventListener("click", resetProfSubjectForm);

    document.getElementById("subject-components-list").addEventListener("input", function (event) {
      const idx = Number(event.target.dataset.compIndex);
      if (!Number.isInteger(idx) || !profSubjectDraftComponents[idx]) return;
      if (event.target.classList.contains("comp-name-input")) {
        profSubjectDraftComponents[idx].name = event.target.value;
      } else if (event.target.classList.contains("comp-weight-input")) {
        profSubjectDraftComponents[idx].weight = event.target.value;
        updateProfSubjectWeightBadge();
      }
    });

    document.getElementById("subject-components-list").addEventListener("click", function (event) {
      const rem = event.target.closest(".btn-remove-comp");
      if (!rem || profSubjectDraftComponents.length <= 1) return;
      profSubjectDraftComponents.splice(Number(rem.dataset.compIndex), 1);
      renderProfSubjectComponentInputs();
    });

    document.getElementById("btn-add-component").addEventListener("click", function () {
      const n = profSubjectDraftComponents.length + 1;
      profSubjectDraftComponents.push({ id: `comp_${n}_${Date.now()}`, name: `Component ${n}`, weight: 0 });
      renderProfSubjectComponentInputs();
    });

    document.getElementById("btn-reset-components").addEventListener("click", function () {
      profSubjectDraftComponents = getDefaultComponents();
      renderProfSubjectComponentInputs();
      showToast("Reset to default weights (30% / 30% / 40%).", "success");
    });

    document.getElementById("subjects-list-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-subject-action]");
      if (!btn) return;
      const action = btn.dataset.subjectAction;
      const id = Number(btn.dataset.id);
      if (action === "edit") startEditProfSubject(id);
      if (action === "delete") {
        const sub = getProfSubjectById(id);
        openConfirmDialog("Delete Subject", `Delete "${sub ? sub.code : ""}" and its recorded grades?`, "Delete Subject", async function () {
          try {
            const res = await API.deleteProfessorSubject(id);
            profData = res.data;
            showToast("Subject deleted.", "warning");
            resetProfSubjectForm();
            renderProfSubjectsView();
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    });

    // Professor Grade Management
    document.getElementById("grade-subject-select").addEventListener("change", function (e) {
      saveUiPref("profSelectedSubjectId", e.target.value);
      const stuId = document.getElementById("grade-student-select").value;
      renderProfGradeInputs(e.target.value, stuId);
      renderProfAssessmentsForSelection(e.target.value, stuId);
      renderProfGradebookTable(e.target.value);
    });

    document.getElementById("grade-student-select").addEventListener("change", function (e) {
      const subId = document.getElementById("grade-subject-select").value;
      renderProfGradeInputs(subId, e.target.value);
      renderProfAssessmentsForSelection(subId, e.target.value);
    });

    document.getElementById("grade-score-inputs").addEventListener("input", updateProfGradeLivePreview);
    document.getElementById("grade-override-input").addEventListener("input", updateProfGradeLivePreview);
    document.getElementById("grade-form").addEventListener("submit", handleProfGradeSubmit);

    document.getElementById("grade-clear-btn").addEventListener("click", function () {
      document.querySelectorAll(".grade-score-field").forEach(function (inp) { inp.value = ""; });
      document.getElementById("grade-override-input").value = "";
      document.getElementById("grade-remarks-input").value = "";
      document.getElementById("grade-form-error").classList.add("hidden");
      updateProfGradeLivePreview();
    });

    document.getElementById("prof-assessment-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      const subjectId = Number(document.getElementById("grade-subject-select").value);
      const studentId = Number(document.getElementById("grade-student-select").value);
      const componentKey = document.getElementById("prof-ass-comp").value;
      const title = document.getElementById("prof-ass-title").value.trim();
      const scoreObtained = Number(document.getElementById("prof-ass-score").value);
      const maxScore = Number(document.getElementById("prof-ass-max").value);
      const assessmentDate = document.getElementById("prof-ass-date").value || todayIsoDate();
      const errBox = document.getElementById("prof-ass-error");

      if (!title || LA.calculateAssessmentPercentage(scoreObtained, maxScore) === null) {
        errBox.textContent = "Enter a valid title and score (0 <= score <= max score).";
        errBox.classList.remove("hidden");
        return;
      }
      errBox.classList.add("hidden");

      try {
        const res = await API.createProfessorAssessment({
          subjectId,
          studentId,
          componentKey,
          title,
          scoreObtained,
          maxScore,
          assessmentDate
        });
        profData = res.data;
        document.getElementById("prof-ass-title").value = "";
        document.getElementById("prof-ass-score").value = "";
        document.getElementById("prof-ass-max").value = "";
        showToast("Assessment recorded & component score updated.", "success");
        renderProfGradeInputs(subjectId, studentId);
        renderProfAssessmentsForSelection(subjectId, studentId);
        renderProfGradebookTable(subjectId);
      } catch (err) {
        errBox.textContent = err.message || "Failed to add assessment.";
        errBox.classList.remove("hidden");
      }
    });

    document.getElementById("prof-assessments-table-wrap").addEventListener("click", async function (e) {
      const btn = e.target.closest("[data-prof-ass-delete]");
      if (!btn) return;
      const id = Number(btn.dataset.profAssDelete);
      const subId = document.getElementById("grade-subject-select").value;
      const stuId = document.getElementById("grade-student-select").value;
      try {
        const res = await API.deleteProfessorAssessment(id);
        profData = res.data;
        showToast("Assessment item removed.", "warning");
        renderProfGradeInputs(subId, stuId);
        renderProfAssessmentsForSelection(subId, stuId);
        renderProfGradebookTable(subId);
      } catch (err) {
        showToast(err.message, "error");
      }
    });

    document.getElementById("gradebook-table-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-grade-action]");
      if (!btn) return;
      const action = btn.dataset.gradeAction;
      const studentId = btn.dataset.studentId;
      const subjectId = document.getElementById("grade-subject-select").value;
      if (action === "edit") {
        document.getElementById("grade-student-select").value = studentId;
        renderProfGradeInputs(subjectId, studentId);
        renderProfAssessmentsForSelection(subjectId, studentId);
        document.getElementById("grade-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else if (action === "delete") {
        openConfirmDialog("Remove Grade Record", "Remove this student's grade record for the selected subject?", "Remove", async function () {
          try {
            const res = await API.deleteProfessorGrade(subjectId, studentId);
            profData = res.data;
            showToast("Grade record removed.", "warning");
            renderProfGradeInputs(subjectId, document.getElementById("grade-student-select").value);
            renderProfGradebookTable(subjectId);
          } catch (err) {
            showToast(err.message, "error");
          }
        });
      }
    });

    // Professor Analytics Filters
    document.getElementById("analysis-period-select").addEventListener("change", renderProfAnalysisView);
    document.getElementById("analysis-subject-select").addEventListener("change", function (e) {
      saveUiPref("profSelectedSubjectId", e.target.value);
      renderProfAnalysisView();
    });
    document.getElementById("analysis-student-filter").addEventListener("change", renderProfAnalysisView);

    // Professor Reports
    document.getElementById("report-type-select").addEventListener("change", renderProfReportsView);
    document.getElementById("report-subject-select").addEventListener("change", renderProfReportsView);
    document.getElementById("report-student-select").addEventListener("change", renderProfReportsView);
    document.getElementById("btn-export-csv").addEventListener("click", downloadCsvReport);
    document.getElementById("btn-print-report").addEventListener("click", function () { window.print(); });

    // Shared Profile
    document.getElementById("profile-form").addEventListener("submit", async function (e) {
      e.preventDefault();
      if (!currentUser) return;
      const fullName = document.getElementById("profile-fullname").value.trim();
      const sectionOrDept = document.getElementById("profile-section").value.trim();
      const email = document.getElementById("profile-email").value.trim();
      const studentCode = document.getElementById("profile-student-code").value.trim();
      const errBox = document.getElementById("profile-form-error");
      if (!fullName) {
        errBox.textContent = "Full name is required.";
        errBox.classList.remove("hidden");
        return;
      }
      errBox.classList.add("hidden");
      try {
        const payload = { fullName, sectionOrDept, email };
        if (currentUser.role === "student") {
          payload.studentCode = studentCode;
        }
        const res = await API.updateProfile(currentUser.role, payload);
        currentUser = res.user;
        updateSidebarIdentity(currentUser);
        if (currentUser.role === "student") {
          studentData = await API.getStudentBootstrap();
        } else {
          profData = await API.getProfessorBootstrap();
        }
        renderProfileView();
        showToast("Profile updated successfully.", "success");
      } catch (err) {
        errBox.textContent = err.message || "Update failed.";
        errBox.classList.remove("hidden");
      }
    });
  }

  async function init() {
    bindEvents();
    let savedRole = "";
    try {
      savedRole = window.sessionStorage.getItem(ACTIVE_ROLE_SESSION_KEY) || "";
    } catch (_) {}

    if (savedRole === "student" || savedRole === "professor") {
      await enterRolePortal(savedRole);
    } else {
      showLandingScreen();
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(typeof window !== "undefined" ? window : globalThis);
