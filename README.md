# Student Academic Performance Analyzer

**Dual-Role Academic Performance Monitoring Platform — Student & Professor Portals (Group 5 • MATH 018)**

A static, responsive web application serving both **Students** and **Professors** with direct role selection, personal score & GWA tracking, official professor grade publishing, class analytics, and printable/CSV reports. All data is stored locally in the browser using `window.localStorage` with zero backend server, zero database credentials, and zero login/registration requirements—ready to open directly or deploy on **GitHub Pages**.

---

## Features Overview

### 1. Direct Role Selection Landing Page
- Open the application directly to the **Student** and **Professor** role-selection cards—no login or registration required.
- Switch freely between the Student and Professor workspaces at any time using **Switch Role** in the sidebar.
- All user-created records persist automatically in the browser's `localStorage` (`sapa_local_store_v1`). New browsers start cleanly with zero pre-seeded records.

### 2. Student Portal
- **Dashboard:** Current GWA, Academic Standing, Enrolled Subjects, Recorded Assessments, Subject Grades Overview distinguishing **Official (Professor)** vs. **Estimated (Student)** grades, personal performance chart, and pending assessment categories.
- **My Subjects:** Personal subject list with credit units, academic periods, customizable assessment categories & weights (must total `100%`), estimated grades, and read-only official professor grades linked by Student ID or email.
- **My Scores & Assessments:** Record, edit, and delete individual Quizzes, Activities, Seatworks, Assignments, Projects, Laboratory Activities, Examinations, or Custom categories with `score / max`, date, optional item weight `%`, instant percentage calculation, per-category progress bars, and immediate subject grade updates.
- **GWA Calculator:** Automatically pulls Official Professor Grades and Student Estimated Grades, supports **Unit-Weighted Average** and **Simple Average**, provides a **100% user-configurable Grade Conversion Scale** (`1.00–5.00`, `4.00–0.00 GPA`, `0–100%`, or custom rows), allows manual subject/override entries, and explicitly lists excluded subjects with explanations.
- **Student Analytics:** Personal charts (subject-by-subject bar chart, assessment category averages, chronological score trend line chart, and areas needing improvement).
- **My Profile & Switch Role:** Update local student profile details (name, email, Student ID, course/section) and return to role selection.

### 3. Professor Portal
- **Dashboard:** Total students, total subjects, recorded grades, class average, highest & lowest grades, selected subject summary, and recent faculty updates.
- **Student Management:** Complete student directory with auto-generated Student IDs (`STU-001`, …), search & section filter, email/ID linking to the Student portal, full academic profile modal, and confirmation-guarded deletion.
- **Subject Management:** Add/edit/delete class subjects with credit units, academic periods, and customizable component weights totaling `100%` (defaulting to Quizzes 30%, Examinations 30%, Projects 40%).
- **Grade Management:** Enter component scores or granular professor assessments, preview weighted grades, optionally set an Official Grade Override & Remarks, and **Publish Official Grades** directly to the linked Student portal.
- **Analytics & Mathematics:** Filter by Academic Period, Subject, and Student; class averages, individual student comparison chart, category averages, cross-subject comparison, grade distribution brackets, and **Students Who May Need Academic Support** early-alert table.
- **Reports:** Generate printable (`Print / Save PDF`) and CSV-exportable Class Subject Grade Reports, Academic Support Reports, and Individual Student Reports.
- **My Profile & Switch Role:** Update professor profile details and return to role selection at any time.

---

## Project Structure

```text
.
├── index.html                      # Repository root entry point (GitHub Pages ready)
├── .nojekyll                       # Direct static serving on GitHub Pages
├── css/
│   └── style.css                   # Preserved Group 5 design system & responsive layouts
├── js/
│   ├── math-engine.js              # Pure weighted grade, matrix/column average, scale & GWA math engine
│   ├── api-client.js               # Browser LocalStorage data adapter (window.SAPA_API)
│   └── app.js                      # Role Selection, Student Portal & Professor Portal UI controller
├── assets/
│   └── favicon.svg
└── documentation/                  # Original MATH 018 LE2 documentation & screenshots
```

---

## Running Locally

No build step, backend server, or dependencies are required:

- Open `index.html` directly in any modern web browser, **or**
- Serve the folder with any static file server (e.g., `python3 -m http.server 8000` or VS Code Live Server).

> **Note:** Because records are stored locally in `window.localStorage`, changes persist across page refreshes in the same browser but do not synchronize across different devices or browsers.

---

## Hosting on GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose your `main` branch and `/ (root)` folder, and click **Save**.
4. All script, stylesheet, and asset paths in `index.html` are relative, so the site works out of the box at `https://<username>.github.io/<repository>/`.
