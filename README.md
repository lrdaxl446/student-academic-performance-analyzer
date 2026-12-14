# Student Academic Performance Analyzer

**MATH 018: Linear Algebra with Simulation Software — Long Examination 2 (LE2) Programming Project**

A clean, static, browser-based web application that demonstrates practical applications of **Linear Algebra**—including vectors, dot products, matrices, matrix-vector multiplication, and matrix column averages—in managing and analyzing student academic records.

---

## Project Overview

Academic grading naturally follows a vector-and-matrix model:
- Each student's assessment scores form a **row vector** $\mathbf{x} = [x_1, x_2, \dots, x_n]$.
- Each subject's percentage grading policy forms a **decimal weight vector** $\mathbf{w} = [w_1, w_2, \dots, w_n]^T$ where $\sum w_j = 1$.
- An individual student's weighted grade is computed using the **dot product**: $\text{Grade} = \mathbf{x} \cdot \mathbf{w}$.
- Multiple students' complete records form an $m \times n$ **score matrix** $\mathbf{X}$, and class-wide weighted grades are calculated simultaneously via **matrix-vector multiplication**: $\mathbf{g} = \mathbf{X}\mathbf{w}$.
- Assessment component averages are computed directly from the columns of $\mathbf{X}$: $\bar{x}_j = \frac{1}{m}\sum_{i=1}^{m} X_{i,j}$.

Every grade, KPI, chart, and step-by-step derivation in this application is computed live using pure JavaScript Linear Algebra functions—no hardcoded outputs, no external libraries, and no backend required.

---

## Features

1. **Dashboard**
   - Displays total students, total subjects, recorded grades (complete vs. incomplete), and live subject-scoped Class Average, Highest Student Grade, and Lowest Student Grade.
   - Includes a Selected Subject Summary table and Recent Academic Activity log.
2. **Student Management**
   - Add, edit, search (by name, ID, or section), and delete fictional student records (with confirmation modal and cascading grade cleanup).
   - Auto-generated internal Student IDs (`STU-001`, `STU-002`, …) and an Individual Student Record viewer modal.
3. **Subject Management**
   - Add, edit, and delete subjects with customizable assessment components and percentage weights.
   - Defaults to **Quizzes (30%)**, **Examinations (30%)**, and **Projects (40%)** with a one-click **Reset Default (30/30/40)** control.
   - Strictly enforces a `100%` total weight (within `1e-6` floating-point tolerance) and rejects invalid configurations with clear error messages.
4. **Grade Management**
   - Enter and update decimal scores between `0` and `100` with real-time dot product previews.
   - Prevents duplicate `(student, subject)` grade records by loading existing records into update mode.
   - Marks records with missing assessment scores as **Incomplete** without computing a final grade.
5. **Performance Analysis**
   - Live subject analysis displaying Class Average, Highest/Lowest grades, a pure SVG Bar Chart comparing complete student grades against a class-average reference line, component averages from matrix columns, ranked comparisons, and an explicit Incomplete Records exclusion table.
6. **Linear Algebra Computation & Explanation**
   - Interactive live showcase of all five concepts generated dynamically from actual stored records:
     - **A. Vectors** (`x` and `w`)
     - **B. Dot Product** (`Grade = x · w` with step-by-step substitution and products)
     - **C. Matrix Representation** (labeled $m \times n$ score matrix `X`)
     - **D. Matrix-Vector Multiplication** (`g = Xw` in bracket notation + row-by-row derivations)
     - **E. Matrix-Based Class Analysis** (column averages $\bar{\mathbf{x}}$)
7. **Settings & Data Controls**
   - **Load Demo Data** (includes fictional MATH 018 verification records and a multi-student CS 102 dataset).
   - **Reset All Data** (with confirmation dialog).

---

## Technologies Used

- **HTML5** — Semantic structure, accessible forms, modals, and 7 navigation views
- **CSS3** — Responsive desktop sidebar, mobile drawer, Flexbox/Grid layout, and mathematical matrix bracket styling
- **Vanilla JavaScript** — Pure Linear Algebra functions, validation, CRUD state management, and native SVG chart rendering
- **Browser `localStorage`** — Client-side JSON persistence (zero backend, zero database, zero external libraries)

---

## Project Structure

```text
.
├── index.html                              # Application entry point (repository root)
├── css/
│   └── style.css                           # Responsive minimalist academic dashboard styles
├── js/
│   └── app.js                              # Pure Linear Algebra engine, LocalStorage CRUD, UI controllers
├── assets/
│   └── favicon.svg                         # Vector matrix icon
├── documentation/
│   ├── PROJECT_DOCUMENTATION.md            # Complete 9-section Markdown documentation
│   ├── PROJECT_DOCUMENTATION.html          # Print-styled HTML documentation (editable placeholders)
│   ├── PROJECT_DOCUMENTATION.pdf           # Printable PDF submission document
│   └── screenshots/                        # Captured application interface screenshots
├── .gitignore
└── README.md
```

---

## How to Run Locally

No installation, build step, or development server is required:

1. Download or clone this repository to your computer.
2. Open **`index.html`** directly in any modern web browser (Google Chrome, Microsoft Edge, Firefox, or Safari) by double-clicking the file.
3. On first launch, fictional demonstration data is automatically loaded so you can explore the Dashboard, Performance Analysis charts, and Linear Algebra computations immediately.
4. Use **Settings → Reset All Data** to start from a clean slate, or **Settings → Load Demo Data** to restore the sample dataset at any time.

*(Optional: You may also serve the folder locally with `python3 -m http.server 8000` and open `http://localhost:8000`.)*

---

## How Application Data Is Stored

All student profiles, subjects, assessment weights, grade records, activity logs, and view preferences are stored locally in your browser's **`localStorage`** under the key `sapa_data_v1`.

- **Persistence:** Data remains saved after refreshing or closing and reopening the browser on the same device.
- **No Cloud Sync:** Browser `localStorage` is strictly local to the browser and device you are using. It does **not** synchronize across different devices, browsers, or accounts.
- **Privacy Notice:** Use **fictional demonstration records only**. Do not upload real student names, identification numbers, or actual academic grades to any public repository.

---

## How to Deploy Using GitHub Pages

This project is pre-configured for GitHub Pages (`index.html` is at the repository root and all CSS, JS, and asset references use relative paths):

1. Create a new public repository on GitHub (for example, `student-academic-performance-analyzer`).
2. Initialize Git in this project folder and push your files to the `main` branch:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Student Academic Performance Analyzer (MATH 018 LE2)"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo-name>.git
   git push -u origin main
   ```
3. In your GitHub repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Select branch **`main`** and folder **`/ (root)`**, then click **Save**.
6. Wait 1–2 minutes for GitHub Pages to publish your site. Your live application will be available at:
   ```text
   https://<your-username>.github.io/<your-repo-name>/
   ```

---

## Mathematical Verification Reference

With the default **MATH 018** verification dataset (`Quizzes 30%`, `Examinations 30%`, `Projects 40%`):
- **Student A:** `[85, 90, 78]` → Weighted Grade = **`83.70`**
- **Student B:** `[70, 75, 80]` → Weighted Grade = **`75.50`**
- **Student C:** `[88, missing, 91]` → **`Incomplete`** (excluded from matrix `X` and averages)
- **Class Average:** **`79.60`**
- **Component Averages:** Quizzes = **`77.50`**, Examinations = **`82.50`**, Projects = **`79.00`**

---

## Documentation

Complete 9-section MATH 018 LE2 documentation is located in the `documentation/` directory:
- [PROJECT_DOCUMENTATION.md](documentation/PROJECT_DOCUMENTATION.md)
- [PROJECT_DOCUMENTATION.html](documentation/PROJECT_DOCUMENTATION.html) *(open in a browser to customize group member names and re-print to PDF)*
- [PROJECT_DOCUMENTATION.pdf](documentation/PROJECT_DOCUMENTATION.pdf)
