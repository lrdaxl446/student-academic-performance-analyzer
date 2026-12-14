/**
 * ============================================================================
 * Student Academic Performance Analyzer (SAPA)
 * Course: MATH 018 — Linear Algebra with Simulation Software (LE2 Project)
 * ============================================================================
 * Architecture:
 *   1. Pure Linear Algebra Engine (Vectors, Dot Product, Matrix-Vector
 *      Multiplication, Column Averages, Score & Weight Validation)
 *   2. LocalStorage Persistence & State Manager
 *   3. View Renderers (Dashboard, Students, Subjects, Grades, Analysis,
 *      Linear Algebra Step-by-Step Explorer, Settings)
 *   4. Interactive Event Wiring, Modals, and Notifications
 *
 * All calculations use genuine Linear Algebra operations without external
 * libraries and work directly over file:// or static hosting (GitHub Pages).
 */

(function (globalScope) {
  "use strict";

  /* ==========================================================================
     SECTION 1: LINEAR ALGEBRA ENGINE (PURE MATHEMATICAL FUNCTIONS)
     ========================================================================== */

  const WEIGHT_TOLERANCE = 1e-6;

  /**
   * Validates an array of assessment weights expressed in percentages (0–100).
   * Total weight must equal 100% within a small floating-point tolerance.
   *
   * @param {number[]} weights - Array of percentage weights (e.g., [30, 30, 40]).
   * @returns {{ valid: boolean, total: number, error: string | null }}
   */
  function validateWeights(weights) {
    if (!Array.isArray(weights) || weights.length === 0) {
      return {
        valid: false,
        total: 0,
        error: "At least one assessment component is required."
      };
    }

    let total = 0;
    for (let i = 0; i < weights.length; i++) {
      const value = Number(weights[i]);
      if (!Number.isFinite(value)) {
        return {
          valid: false,
          total: 0,
          error: `Weight #${i + 1} must be a valid number.`
        };
      }
      if (value <= 0 || value > 100) {
        return {
          valid: false,
          total: 0,
          error: `Each assessment weight must be greater than 0% and at most 100% (check component #${i + 1}).`
        };
      }
      total += value;
    }

    if (Math.abs(total - 100) > WEIGHT_TOLERANCE) {
      return {
        valid: false,
        total: total,
        error: `Assessment weights must total exactly 100%. Current total is ${total.toFixed(2)}%.`
      };
    }

    return {
      valid: true,
      total: total,
      error: null
    };
  }

  /**
   * Converts percentage weights (e.g., [30, 30, 40]) into decimal vector form
   * (e.g., [0.30, 0.30, 0.40]) without premature rounding.
   *
   * @param {number[]} weightsPercent
   * @returns {number[]}
   */
  function percentagesToDecimals(weightsPercent) {
    if (!Array.isArray(weightsPercent)) {
      return [];
    }
    return weightsPercent.map(function (w) {
      return Number(w) / 100;
    });
  }

  /**
   * Validates an array of raw student assessment scores.
   * - Blank / null / undefined entries are allowed and mark the record Incomplete.
   * - Present numeric entries must lie in [0, 100].
   *
   * @param {Array<number|string|null|undefined>} scores
   * @returns {{ valid: boolean, isComplete: boolean, numericScores: Array<number|null>, missingIndices: number[], error: string | null }}
   */
  function validateScores(scores) {
    if (!Array.isArray(scores) || scores.length === 0) {
      return {
        valid: false,
        isComplete: false,
        numericScores: [],
        missingIndices: [],
        error: "Score list cannot be empty."
      };
    }

    const numericScores = [];
    const missingIndices = [];

    for (let i = 0; i < scores.length; i++) {
      const raw = scores[i];
      if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) {
        numericScores.push(null);
        missingIndices.push(i);
        continue;
      }

      const num = Number(raw);
      if (!Number.isFinite(num)) {
        return {
          valid: false,
          isComplete: false,
          numericScores: [],
          missingIndices: [],
          error: `Assessment score #${i + 1} must be a valid number.`
        };
      }

      if (num < 0 || num > 100) {
        return {
          valid: false,
          isComplete: false,
          numericScores: [],
          missingIndices: [],
          error: `All assessment scores must be between 0 and 100 (score #${i + 1} is ${num}).`
        };
      }

      numericScores.push(num);
    }

    return {
      valid: true,
      isComplete: missingIndices.length === 0,
      numericScores: numericScores,
      missingIndices: missingIndices,
      error: null
    };
  }

  /**
   * Calculates the Euclidean dot product of two equal-length vectors:
   *   a · b = Σ (a_j * b_j)
   * Preserves full floating-point precision without intermediate rounding.
   *
   * @param {number[]} vectorA
   * @param {number[]} vectorB
   * @returns {number}
   */
  function calculateDotProduct(vectorA, vectorB) {
    if (!Array.isArray(vectorA) || !Array.isArray(vectorB)) {
      throw new Error("Both arguments to calculateDotProduct must be arrays.");
    }
    if (vectorA.length === 0 || vectorA.length !== vectorB.length) {
      throw new Error("Vectors must be non-empty and have identical dimensions.");
    }

    let sum = 0;
    for (let j = 0; j < vectorA.length; j++) {
      const a = Number(vectorA[j]);
      const b = Number(vectorB[j]);
      if (!Number.isFinite(a) || !Number.isFinite(b)) {
        throw new Error("Vectors must contain only finite numeric values.");
      }
      sum += a * b;
    }
    return sum;
  }

  /**
   * Calculates a single student's weighted grade via the dot product:
   *   Grade = x · w
   * Returns null if any required score is missing or invalid.
   *
   * @param {Array<number|null>} scores - Row vector x of scores in [0, 100].
   * @param {number[]} weights - Weight vector w in decimal form (summing to 1).
   * @returns {number | null}
   */
  function calculateWeightedGrade(scores, weights) {
    const scoreCheck = validateScores(scores);
    if (!scoreCheck.valid || !scoreCheck.isComplete) {
      return null;
    }
    if (!Array.isArray(weights) || weights.length !== scoreCheck.numericScores.length) {
      return null;
    }

    const decimalSum = weights.reduce(function (acc, w) {
      return acc + Number(w);
    }, 0);
    if (Math.abs(decimalSum - 1) > WEIGHT_TOLERANCE) {
      return null;
    }

    return calculateDotProduct(scoreCheck.numericScores, weights);
  }

  /**
   * Multiplies an m × n matrix X by an n × 1 column vector w to produce
   * an m × 1 column vector g = Xw, where each entry g_i = X_i · w.
   * Safely handles an empty matrix by returning [].
   *
   * @param {number[][]} matrix - m × n score matrix X.
   * @param {number[]} vector - n-element decimal weight vector w.
   * @returns {number[]} - m-element grade vector g.
   */
  function multiplyMatrixVector(matrix, vector) {
    if (!Array.isArray(matrix) || matrix.length === 0) {
      return [];
    }
    if (!Array.isArray(vector) || vector.length === 0) {
      throw new Error("Weight vector must be a non-empty array.");
    }

    const result = [];
    for (let i = 0; i < matrix.length; i++) {
      const row = matrix[i];
      if (!Array.isArray(row) || row.length !== vector.length) {
        throw new Error(
          `Matrix row ${i} length (${Array.isArray(row) ? row.length : 0}) does not match vector length (${vector.length}).`
        );
      }
      result.push(calculateDotProduct(row, vector));
    }
    return result;
  }

  /**
   * Calculates the arithmetic average of each column j in an m × n matrix X:
   *   x̄_j = (1 / m) * Σ_{i=1..m} X_{i,j}
   * Safely handles an empty matrix by returning [].
   *
   * @param {number[][]} matrix - m × n score matrix X.
   * @returns {number[]} - n-element vector of column averages.
   */
  function calculateColumnAverages(matrix) {
    if (!Array.isArray(matrix) || matrix.length === 0) {
      return [];
    }

    const rowCount = matrix.length;
    const colCount = Array.isArray(matrix[0]) ? matrix[0].length : 0;
    if (colCount === 0) {
      return [];
    }

    const sums = new Array(colCount).fill(0);
    for (let i = 0; i < rowCount; i++) {
      const row = matrix[i];
      if (!Array.isArray(row) || row.length !== colCount) {
        throw new Error(`Inconsistent column count at matrix row ${i}.`);
      }
      for (let j = 0; j < colCount; j++) {
        const val = Number(row[j]);
        if (!Number.isFinite(val)) {
          throw new Error(`Non-numeric value at X[${i}][${j}].`);
        }
        sums[j] += val;
      }
    }

    return sums.map(function (colSum) {
      return colSum / rowCount;
    });
  }

  /**
   * Builds the subject score matrix X (complete records only) and separates
   * incomplete records, then computes g = Xw and column averages.
   *
   * @param {object} subject
   * @param {object[]} students
   * @param {object[]} grades
   */
  function analyzeSubjectPerformance(subject, students, grades) {
    if (!subject || !Array.isArray(subject.components) || subject.components.length === 0) {
      return {
        subject: subject || null,
        weightsPercent: [],
        weightVector: [],
        matrix: [],
        completeRecords: [],
        incompleteRecords: [],
        gradeVector: [],
        columnAverages: [],
        classAverage: null,
        highest: null,
        lowest: null
      };
    }

    const weightsPercent = subject.components.map(function (c) {
      return Number(c.weight);
    });
    const weightVector = percentagesToDecimals(weightsPercent);

    const studentMap = {};
    students.forEach(function (s) {
      studentMap[s.id] = s;
    });

    const subjectGrades = grades.filter(function (g) {
      return g.subjectId === subject.id && studentMap[g.studentId];
    });

    const matrix = [];
    const completeRecords = [];
    const incompleteRecords = [];

    subjectGrades.forEach(function (gradeRec) {
      const student = studentMap[gradeRec.studentId];
      const rawScores = subject.components.map(function (comp) {
        const val = gradeRec.scores ? gradeRec.scores[comp.id] : null;
        return val === undefined ? null : val;
      });

      const validation = validateScores(rawScores);
      if (validation.valid && validation.isComplete) {
        matrix.push(validation.numericScores);
        completeRecords.push({
          student: student,
          gradeRecord: gradeRec,
          scores: validation.numericScores,
          weightedGrade: null
        });
      } else {
        incompleteRecords.push({
          student: student,
          gradeRecord: gradeRec,
          scores: validation.valid ? validation.numericScores : rawScores,
          missingComponents: subject.components
            .filter(function (c, idx) {
              return validation.missingIndices.indexOf(idx) !== -1;
            })
            .map(function (c) {
              return c.name;
            })
        });
      }
    });

    // Genuine Matrix-Vector Multiplication: g = Xw
    const gradeVector = multiplyMatrixVector(matrix, weightVector);

    // Genuine Matrix Column Averages
    const columnAverages = calculateColumnAverages(matrix);

    let classAverage = null;
    let highest = null;
    let lowest = null;

    if (gradeVector.length > 0) {
      let gradeSum = 0;
      for (let i = 0; i < completeRecords.length; i++) {
        const gradeVal = gradeVector[i];
        completeRecords[i].weightedGrade = gradeVal;
        gradeSum += gradeVal;

        if (!highest || gradeVal > highest.weightedGrade) {
          highest = completeRecords[i];
        }
        if (!lowest || gradeVal < lowest.weightedGrade) {
          lowest = completeRecords[i];
        }
      }
      classAverage = gradeSum / gradeVector.length;
    }

    return {
      subject: subject,
      weightsPercent: weightsPercent,
      weightVector: weightVector,
      matrix: matrix,
      completeRecords: completeRecords,
      incompleteRecords: incompleteRecords,
      gradeVector: gradeVector,
      columnAverages: columnAverages,
      classAverage: classAverage,
      highest: highest,
      lowest: lowest
    };
  }

  // Export Linear Algebra API for browser inspection and Node.js automated testing
  const LinearAlgebra = {
    WEIGHT_TOLERANCE: WEIGHT_TOLERANCE,
    validateWeights: validateWeights,
    percentagesToDecimals: percentagesToDecimals,
    validateScores: validateScores,
    calculateDotProduct: calculateDotProduct,
    calculateWeightedGrade: calculateWeightedGrade,
    multiplyMatrixVector: multiplyMatrixVector,
    calculateColumnAverages: calculateColumnAverages,
    analyzeSubjectPerformance: analyzeSubjectPerformance
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = LinearAlgebra;
  }
  if (globalScope) {
    globalScope.LinearAlgebra = LinearAlgebra;
  }

  // Exit early when loaded in a non-browser environment (e.g., Node.js verification tests)
  if (typeof document === "undefined" || typeof window === "undefined") {
    return;
  }

  /* ==========================================================================
     SECTION 2: CONSTANTS, FORMATTING HELPERS, AND DEMO DATASET
     ========================================================================== */

  const STORAGE_KEY = "sapa_data_v1";
  const MAX_ACTIVITIES = 25;

  const VIEW_METADATA = {
    dashboard: {
      title: "Dashboard",
      subtitle: "Academic records overview and matrix-computed class statistics"
    },
    students: {
      title: "Student Management",
      subtitle: "Register, search, update, and inspect individual student academic records"
    },
    subjects: {
      title: "Subject Management",
      subtitle: "Manage subjects and configure assessment component weights totaling 100%"
    },
    grades: {
      title: "Grade Management",
      subtitle: "Record and edit student assessment scores with real-time dot product previews"
    },
    analysis: {
      title: "Performance Analysis",
      subtitle: "Compare class averages, individual weighted grades, and component performance"
    },
    linalg: {
      title: "Linear Algebra Computation",
      subtitle: "Live step-by-step vectors, dot product, matrix representation, and g = Xw derivations"
    },
    settings: {
      title: "Settings & Data Storage",
      subtitle: "Load demonstration records, inspect browser storage, or reset local data"
    }
  };

  function getDefaultComponents() {
    return [
      { id: "comp_1", name: "Quizzes", weight: 30 },
      { id: "comp_2", name: "Examinations", weight: 30 },
      { id: "comp_3", name: "Projects", weight: 40 }
    ];
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatGrade(num) {
    if (num === null || num === undefined || !Number.isFinite(Number(num))) {
      return "—";
    }
    return Number(num).toFixed(2);
  }

  function formatScore(num) {
    if (num === null || num === undefined || !Number.isFinite(Number(num))) {
      return "—";
    }
    const n = Number(num);
    if (Math.abs(n - Math.round(n)) < 1e-9) {
      return String(Math.round(n));
    }
    return parseFloat(n.toFixed(2)).toString();
  }

  function formatDecimalWeight(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return "0.00";
    if (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6) {
      return n.toFixed(2);
    }
    return parseFloat(n.toFixed(4)).toString();
  }

  function formatProduct(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return "0.00";
    if (Math.abs(n * 100 - Math.round(n * 100)) < 1e-6) {
      return n.toFixed(2);
    }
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

  function createEmptyState() {
    return {
      meta: {
        version: 1,
        initialized: true,
        nextStudentSeq: 1,
        nextSubjectSeq: 1,
        lastUpdated: new Date().toISOString()
      },
      settings: {
        selectedSubjectId: "",
        selectedLinalgStudentId: ""
      },
      students: [],
      subjects: [],
      grades: [],
      activities: []
    };
  }

  /**
   * Builds fictional demonstration data.
   * MATH 018 contains the exact verification records from Part 7:
   *   Student A: [85, 90, 78] -> 83.70
   *   Student B: [70, 75, 80] -> 75.50
   *   Class Average = 79.60; Component Averages = [77.50, 82.50, 79.00]
   * Plus Student C as an Incomplete record to verify exclusion rules.
   * CS 102 contains 5 complete fictional students + 1 incomplete student
   * to demonstrate larger matrices and performance charts.
   */
  function createDemoState() {
    const now = new Date().toISOString();
    return {
      meta: {
        version: 1,
        initialized: true,
        nextStudentSeq: 7,
        nextSubjectSeq: 3,
        lastUpdated: now
      },
      settings: {
        selectedSubjectId: "SUB-001",
        selectedLinalgStudentId: "STU-001"
      },
      students: [
        { id: "STU-001", name: "Student A (Alex Rivera)", section: "BSCS 2-A", createdAt: now },
        { id: "STU-002", name: "Student B (Bianca Cruz)", section: "BSCS 2-A", createdAt: now },
        { id: "STU-003", name: "Student C (Carlos Mendoza)", section: "BSCS 2-A", createdAt: now },
        { id: "STU-004", name: "Diana Lim", section: "BSCS 2-B", createdAt: now },
        { id: "STU-005", name: "Ethan Navarro", section: "BSCS 2-B", createdAt: now },
        { id: "STU-006", name: "Fiona Reyes", section: "BSCS 2-B", createdAt: now }
      ],
      subjects: [
        {
          id: "SUB-001",
          code: "MATH 018",
          name: "Linear Algebra with Simulation Software",
          components: [
            { id: "comp_1", name: "Quizzes", weight: 30 },
            { id: "comp_2", name: "Examinations", weight: 30 },
            { id: "comp_3", name: "Projects", weight: 40 }
          ],
          createdAt: now
        },
        {
          id: "SUB-002",
          code: "CS 102",
          name: "Data Structures and Algorithms",
          components: [
            { id: "comp_1", name: "Quizzes", weight: 25 },
            { id: "comp_2", name: "Examinations", weight: 35 },
            { id: "comp_3", name: "Projects", weight: 40 }
          ],
          createdAt: now
        }
      ],
      grades: [
        // MATH 018 (Verification Case: Student A & Student B complete, Student C incomplete)
        {
          id: "GRD-STU-001-SUB-001",
          studentId: "STU-001",
          subjectId: "SUB-001",
          scores: { comp_1: 85, comp_2: 90, comp_3: 78 },
          updatedAt: now
        },
        {
          id: "GRD-STU-002-SUB-001",
          studentId: "STU-002",
          subjectId: "SUB-001",
          scores: { comp_1: 70, comp_2: 75, comp_3: 80 },
          updatedAt: now
        },
        {
          id: "GRD-STU-003-SUB-001",
          studentId: "STU-003",
          subjectId: "SUB-001",
          scores: { comp_1: 88, comp_2: null, comp_3: 91 },
          updatedAt: now
        },
        // CS 102 (Multi-student matrix demonstration: 5 complete, 1 incomplete)
        {
          id: "GRD-STU-001-SUB-002",
          studentId: "STU-001",
          subjectId: "SUB-002",
          scores: { comp_1: 92, comp_2: 88, comp_3: 95 },
          updatedAt: now
        },
        {
          id: "GRD-STU-002-SUB-002",
          studentId: "STU-002",
          subjectId: "SUB-002",
          scores: { comp_1: 78, comp_2: 82, comp_3: 85 },
          updatedAt: now
        },
        {
          id: "GRD-STU-003-SUB-002",
          studentId: "STU-003",
          subjectId: "SUB-002",
          scores: { comp_1: 85, comp_2: 79, comp_3: 88 },
          updatedAt: now
        },
        {
          id: "GRD-STU-004-SUB-002",
          studentId: "STU-004",
          subjectId: "SUB-002",
          scores: { comp_1: 94, comp_2: 91, comp_3: 90 },
          updatedAt: now
        },
        {
          id: "GRD-STU-005-SUB-002",
          studentId: "STU-005",
          subjectId: "SUB-002",
          scores: { comp_1: 72, comp_2: 68, comp_3: 76 },
          updatedAt: now
        },
        {
          id: "GRD-STU-006-SUB-002",
          studentId: "STU-006",
          subjectId: "SUB-002",
          scores: { comp_1: 80, comp_2: 84, comp_3: null },
          updatedAt: now
        }
      ],
      activities: [
        {
          timestamp: now,
          action: "Loaded demonstration dataset (MATH 018 verification records & CS 102 sample class)"
        },
        {
          timestamp: now,
          action: "Recorded MATH 018 scores for Student C (Carlos Mendoza) — Incomplete"
        },
        {
          timestamp: now,
          action: "Recorded MATH 018 scores for Student B (Bianca Cruz) — Weighted Grade: 75.50"
        },
        {
          timestamp: now,
          action: "Recorded MATH 018 scores for Student A (Alex Rivera) — Weighted Grade: 83.70"
        }
      ]
    };
  }

  /* ==========================================================================
     SECTION 3: LOCALSTORAGE PERSISTENCE MANAGER
     ========================================================================== */

  let state = null;
  let activeView = "dashboard";
  let confirmCallback = null;
  let subjectDraftComponents = getDefaultComponents();

  function loadData() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        // First-time visit: seed fictional demonstration data for immediate evaluation
        const demo = createDemoState();
        saveData(demo);
        return demo;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.students)) {
        const fallback = createDemoState();
        saveData(fallback);
        return fallback;
      }
      // Guarantee required fields exist
      parsed.meta = parsed.meta || { version: 1, initialized: true, nextStudentSeq: 1, nextSubjectSeq: 1 };
      parsed.settings = parsed.settings || { selectedSubjectId: "", selectedLinalgStudentId: "" };
      parsed.subjects = Array.isArray(parsed.subjects) ? parsed.subjects : [];
      parsed.grades = Array.isArray(parsed.grades) ? parsed.grades : [];
      parsed.activities = Array.isArray(parsed.activities) ? parsed.activities : [];
      return parsed;
    } catch (err) {
      console.error("Failed to read LocalStorage:", err);
      return createDemoState();
    }
  }

  function saveData(nextState) {
    if (nextState) {
      state = nextState;
    }
    state.meta.lastUpdated = new Date().toISOString();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error("Failed to save to LocalStorage:", err);
      showToast("Unable to save changes to browser LocalStorage.", "error");
    }
  }

  function logActivity(message) {
    state.activities.unshift({
      timestamp: new Date().toISOString(),
      action: message
    });
    if (state.activities.length > MAX_ACTIVITIES) {
      state.activities = state.activities.slice(0, MAX_ACTIVITIES);
    }
  }

  function generateStudentId() {
    const seq = state.meta.nextStudentSeq || 1;
    return "STU-" + String(seq).padStart(3, "0");
  }

  function generateSubjectId() {
    const seq = state.meta.nextSubjectSeq || 1;
    return "SUB-" + String(seq).padStart(3, "0");
  }

  function getSelectedSubjectId() {
    const exists = state.subjects.some(function (s) {
      return s.id === state.settings.selectedSubjectId;
    });
    if (exists) {
      return state.settings.selectedSubjectId;
    }
    const firstId = state.subjects.length > 0 ? state.subjects[0].id : "";
    state.settings.selectedSubjectId = firstId;
    return firstId;
  }

  function setSelectedSubjectId(subjectId) {
    state.settings.selectedSubjectId = subjectId;
    saveData();
  }

  function getSubjectById(id) {
    return state.subjects.find(function (s) {
      return s.id === id;
    }) || null;
  }

  function getStudentById(id) {
    return state.students.find(function (s) {
      return s.id === id;
    }) || null;
  }

  function findGradeRecord(studentId, subjectId) {
    return state.grades.find(function (g) {
      return g.studentId === studentId && g.subjectId === subjectId;
    }) || null;
  }

  /* ==========================================================================
     SECTION 4: UI NOTIFICATIONS, MODALS, AND NAVIGATION
     ========================================================================== */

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
    }, 3400);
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

  function switchView(viewName) {
    if (!VIEW_METADATA[viewName]) return;
    activeView = viewName;

    document.querySelectorAll(".view-section").forEach(function (sec) {
      sec.classList.toggle("active", sec.id === "view-" + viewName);
    });

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      const isActive = btn.dataset.view === viewName;
      btn.classList.toggle("active", isActive);
      if (isActive) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    document.getElementById("page-title").textContent = VIEW_METADATA[viewName].title;
    document.getElementById("page-subtitle").textContent = VIEW_METADATA[viewName].subtitle;

    closeSidebarMobile();
    renderActiveView();
  }

  function populateSubjectSelect(selectEl, selectedId) {
    if (!selectEl) return;
    if (state.subjects.length === 0) {
      selectEl.innerHTML = '<option value="">No subjects available</option>';
      selectEl.disabled = true;
      return;
    }
    selectEl.disabled = false;
    selectEl.innerHTML = state.subjects
      .map(function (sub) {
        const selected = sub.id === selectedId ? " selected" : "";
        return `<option value="${escapeHtml(sub.id)}"${selected}>${escapeHtml(sub.code)} — ${escapeHtml(sub.name)}</option>`;
      })
      .join("");
  }

  function updateSidebarStorageMeta() {
    const metaEl = document.getElementById("sidebar-storage-meta");
    if (!metaEl) return;
    metaEl.textContent = `${state.students.length} students • ${state.subjects.length} subjects`;
  }

  function renderActiveView() {
    updateSidebarStorageMeta();
    switch (activeView) {
      case "dashboard":
        renderDashboard();
        break;
      case "students":
        renderStudentsView();
        break;
      case "subjects":
        renderSubjectsView();
        break;
      case "grades":
        renderGradesView();
        break;
      case "analysis":
        renderAnalysisView();
        break;
      case "linalg":
        renderLinalgView();
        break;
      case "settings":
        renderSettingsView();
        break;
    }
  }

  /* ==========================================================================
     SECTION 5: VIEW 1 — DASHBOARD
     ========================================================================== */

  function renderDashboard() {
    const emptyBanner = document.getElementById("dashboard-empty-banner");
    const isCompletelyEmpty = state.students.length === 0 && state.subjects.length === 0;
    emptyBanner.classList.toggle("hidden", !isCompletelyEmpty);

    const selectedSubjectId = getSelectedSubjectId();
    const subjectSelect = document.getElementById("dashboard-subject-select");
    populateSubjectSelect(subjectSelect, selectedSubjectId);

    // Count complete & incomplete grades across all subjects
    let totalCompleteGrades = 0;
    let totalIncompleteGrades = 0;

    state.subjects.forEach(function (sub) {
      const subAnalysis = analyzeSubjectPerformance(sub, state.students, state.grades);
      totalCompleteGrades += subAnalysis.completeRecords.length;
      totalIncompleteGrades += subAnalysis.incompleteRecords.length;
    });

    const totalRecordedGrades = totalCompleteGrades + totalIncompleteGrades;

    document.getElementById("kpi-total-students").textContent = String(state.students.length);
    document.getElementById("kpi-total-subjects").textContent = String(state.subjects.length);
    document.getElementById("kpi-recorded-grades").textContent = String(totalRecordedGrades);
    document.getElementById("kpi-recorded-grades-hint").textContent =
      `${totalCompleteGrades} complete • ${totalIncompleteGrades} incomplete`;

    const subject = getSubjectById(selectedSubjectId);
    const analysis = analyzeSubjectPerformance(subject, state.students, state.grades);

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
        ? `No complete records in ${subject.code}`
        : "Add a subject to calculate";
      document.getElementById("kpi-highest-grade").textContent = "—";
      document.getElementById("kpi-highest-student").textContent = "No complete grades yet";
      document.getElementById("kpi-lowest-grade").textContent = "—";
      document.getElementById("kpi-lowest-student").textContent = "No complete grades yet";
    }

    // Selected Subject Snapshot Table
    const summarySub = document.getElementById("dashboard-subject-summary-sub");
    const tableWrap = document.getElementById("dashboard-subject-table-wrap");

    if (!subject) {
      summarySub.textContent = "No subject selected";
      tableWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Subjects Available</h3>
          <p>Add a subject in Subject Management or load demo data to view class performance summaries.</p>
        </div>`;
    } else if (analysis.completeRecords.length === 0 && analysis.incompleteRecords.length === 0) {
      summarySub.textContent = `${subject.code} — ${subject.name}`;
      tableWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Recorded Grades in ${escapeHtml(subject.code)}</h3>
          <p>Go to Grade Management to enter assessment scores for students.</p>
        </div>`;
    } else {
      summarySub.textContent = `${subject.code} — Weighted grades calculated via g = Xw`;
      const sortedComplete = analysis.completeRecords.slice().sort(function (a, b) {
        return b.weightedGrade - a.weightedGrade;
      });
      const rowsHtml = sortedComplete
        .map(function (item) {
          return `
            <tr>
              <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.id)}</span></td>
              <td><span class="badge badge-complete">Complete</span></td>
              <td class="num"><strong>${formatGrade(item.weightedGrade)}</strong></td>
            </tr>`;
        })
        .concat(
          analysis.incompleteRecords.map(function (item) {
            return `
              <tr>
                <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.id)}</span></td>
                <td><span class="badge badge-incomplete">Incomplete</span></td>
                <td class="num text-muted">Excluded</td>
              </tr>`;
          })
        )
        .join("");

      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Student</th>
              <th>Status</th>
              <th class="num">Weighted Grade</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>`;
    }

    // Recent Activities
    const activitiesWrap = document.getElementById("dashboard-activities");
    if (!state.activities || state.activities.length === 0) {
      activitiesWrap.innerHTML = `
        <div class="empty-state">
          <h3>No Recent Activity</h3>
          <p>Actions such as adding students, editing weights, and saving grades will appear here.</p>
        </div>`;
    } else {
      activitiesWrap.innerHTML = state.activities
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

  /* ==========================================================================
     SECTION 6: VIEW 2 — STUDENT MANAGEMENT
     ========================================================================== */

  function resetStudentForm() {
    document.getElementById("student-edit-id").value = "";
    document.getElementById("student-id-display").value = generateStudentId();
    document.getElementById("student-name-input").value = "";
    document.getElementById("student-section-input").value = "";
    document.getElementById("student-form-title").textContent = "Add New Student";
    document.getElementById("student-submit-btn").textContent = "Add Student";
    document.getElementById("student-cancel-btn").classList.add("hidden");
    const errBox = document.getElementById("student-form-error");
    errBox.textContent = "";
    errBox.classList.add("hidden");
  }

  function startEditStudent(studentId) {
    const student = getStudentById(studentId);
    if (!student) return;
    document.getElementById("student-edit-id").value = student.id;
    document.getElementById("student-id-display").value = student.id;
    document.getElementById("student-name-input").value = student.name;
    document.getElementById("student-section-input").value = student.section || "";
    document.getElementById("student-form-title").textContent = "Edit Student Information";
    document.getElementById("student-submit-btn").textContent = "Update Student";
    document.getElementById("student-cancel-btn").classList.remove("hidden");
    document.getElementById("student-form-error").classList.add("hidden");
    document.getElementById("student-name-input").focus();
  }

  function handleStudentFormSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("student-edit-id").value.trim();
    const name = document.getElementById("student-name-input").value.trim();
    const section = document.getElementById("student-section-input").value.trim();
    const errBox = document.getElementById("student-form-error");

    if (!name) {
      errBox.textContent = "Please enter the student's full name.";
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");

    if (editId) {
      const existing = getStudentById(editId);
      if (!existing) return;
      existing.name = name;
      existing.section = section;
      logActivity(`Updated student profile: ${existing.name} (${existing.id})`);
      saveData();
      showToast(`Updated student ${existing.name}.`, "success");
    } else {
      const newStudent = {
        id: generateStudentId(),
        name: name,
        section: section,
        createdAt: new Date().toISOString()
      };
      state.meta.nextStudentSeq = (state.meta.nextStudentSeq || 1) + 1;
      state.students.push(newStudent);
      logActivity(`Added student: ${newStudent.name} (${newStudent.id})`);
      saveData();
      showToast(`Added student ${newStudent.name} (${newStudent.id}).`, "success");
    }

    resetStudentForm();
    renderStudentsView();
    updateSidebarStorageMeta();
  }

  function confirmDeleteStudent(studentId) {
    const student = getStudentById(studentId);
    if (!student) return;
    const linkedGrades = state.grades.filter(function (g) {
      return g.studentId === studentId;
    }).length;

    const detail = linkedGrades > 0
      ? ` This will also permanently remove ${linkedGrades} associated grade record(s).`
      : "";

    openConfirmDialog(
      "Delete Student",
      `Are you sure you want to delete "${student.name}" (${student.id})?${detail}`,
      "Delete Student",
      function () {
        state.students = state.students.filter(function (s) {
          return s.id !== studentId;
        });
        state.grades = state.grades.filter(function (g) {
          return g.studentId !== studentId;
        });
        if (document.getElementById("student-edit-id").value === studentId) {
          resetStudentForm();
        }
        logActivity(`Deleted student: ${student.name} (${student.id})`);
        saveData();
        showToast(`Deleted student ${student.name}.`, "warning");
        renderStudentsView();
        updateSidebarStorageMeta();
      }
    );
  }

  function openStudentRecordModal(studentId) {
    const student = getStudentById(studentId);
    if (!student) return;

    document.getElementById("record-modal-title").textContent = student.name;
    document.getElementById("record-modal-subtitle").textContent =
      `${student.id}${student.section ? " • " + student.section : ""}`;

    const studentGrades = state.grades.filter(function (g) {
      return g.studentId === studentId;
    });

    let completedCount = 0;
    let gradeSum = 0;

    const subjectRows = state.subjects.map(function (subject) {
      const rec = findGradeRecord(studentId, subject.id);
      if (!rec) {
        return {
          subject: subject,
          status: "none",
          breakdown: "No scores recorded",
          grade: null
        };
      }
      const rawScores = subject.components.map(function (c) {
        return rec.scores ? rec.scores[c.id] : null;
      });
      const weightsDec = percentagesToDecimals(
        subject.components.map(function (c) { return c.weight; })
      );
      const weighted = calculateWeightedGrade(rawScores, weightsDec);
      const breakdown = subject.components
        .map(function (c, idx) {
          const val = rawScores[idx];
          return `${escapeHtml(c.name)} (${c.weight}%): <strong>${val === null || val === undefined ? "Missing" : formatScore(val)}</strong>`;
        })
        .join(" &bull; ");

      if (weighted !== null) {
        completedCount += 1;
        gradeSum += weighted;
        return { subject: subject, status: "complete", breakdown: breakdown, grade: weighted };
      }
      return { subject: subject, status: "incomplete", breakdown: breakdown, grade: null };
    });

    const overallAvg = completedCount > 0 ? formatGrade(gradeSum / completedCount) : "—";

    const bodyEl = document.getElementById("student-record-modal-body");
    const tableHtml = state.subjects.length === 0
      ? `<div class="empty-state"><h3>No Subjects Configured</h3><p>Add subjects first to record academic grades.</p></div>`
      : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Assessment Scores</th>
                <th>Status</th>
                <th class="num">Weighted Grade</th>
              </tr>
            </thead>
            <tbody>
              ${subjectRows
                .map(function (r) {
                  let badgeHtml = '<span class="badge badge-neutral">No Record</span>';
                  if (r.status === "complete") {
                    badgeHtml = '<span class="badge badge-complete">Complete</span>';
                  } else if (r.status === "incomplete") {
                    badgeHtml = '<span class="badge badge-incomplete">Incomplete</span>';
                  }
                  return `
                    <tr>
                      <td><strong>${escapeHtml(r.subject.code)}</strong><br><span class="text-muted">${escapeHtml(r.subject.name)}</span></td>
                      <td>${r.breakdown}</td>
                      <td>${badgeHtml}</td>
                      <td class="num"><strong>${r.grade !== null ? formatGrade(r.grade) : "—"}</strong></td>
                    </tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>`;

    bodyEl.innerHTML = `
      <div class="student-modal-meta">
        <div class="meta-box">
          <span>Student ID</span>
          <strong class="mono-text">${escapeHtml(student.id)}</strong>
        </div>
        <div class="meta-box">
          <span>Recorded Subjects</span>
          <strong>${studentGrades.length} (${completedCount} complete)</strong>
        </div>
        <div class="meta-box">
          <span>Average Across Completed Subjects</span>
          <strong>${overallAvg}</strong>
        </div>
      </div>
      ${tableHtml}`;

    document.getElementById("student-record-modal").classList.remove("hidden");
  }

  function renderStudentsView() {
    if (!document.getElementById("student-edit-id").value) {
      document.getElementById("student-id-display").value = generateStudentId();
    }

    const query = (document.getElementById("student-search-input").value || "").trim().toLowerCase();
    const filtered = state.students.filter(function (s) {
      if (!query) return true;
      return (
        s.name.toLowerCase().indexOf(query) !== -1 ||
        s.id.toLowerCase().indexOf(query) !== -1 ||
        (s.section && s.section.toLowerCase().indexOf(query) !== -1)
      );
    });

    document.getElementById("student-count-subtitle").textContent =
      query
        ? `Showing ${filtered.length} of ${state.students.length} student(s)`
        : `${state.students.length} student(s) enrolled`;

    const wrap = document.getElementById("students-table-wrap");
    if (state.students.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>No Students Enrolled Yet</h3>
          <p>Use the form on the left to add a student, or load demonstration data from Settings.</p>
        </div>`;
      return;
    }

    if (filtered.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>No Matching Students</h3>
          <p>No students matched "<strong>${escapeHtml(query)}</strong>". Try a different name or clear the search filter.</p>
        </div>`;
      return;
    }

    const rowsHtml = filtered
      .map(function (student) {
        const recordCount = state.grades.filter(function (g) {
          return g.studentId === student.id;
        }).length;

        return `
          <tr>
            <td class="mono-text" style="white-space:nowrap;"><strong>${escapeHtml(student.id)}</strong></td>
            <td><strong>${escapeHtml(student.name)}</strong></td>
            <td style="white-space:nowrap;">${student.section ? escapeHtml(student.section) : '<span class="text-muted">—</span>'}</td>
            <td style="white-space:nowrap;">${recordCount} subj.</td>
            <td class="actions-cell">
              <div class="table-actions">
                <button type="button" class="btn btn-ghost btn-sm" data-student-action="view" data-id="${escapeHtml(student.id)}">Record</button>
                <button type="button" class="btn btn-secondary btn-sm" data-student-action="edit" data-id="${escapeHtml(student.id)}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-student-action="delete" data-id="${escapeHtml(student.id)}">Delete</button>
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
            <th>Course / Section</th>
            <th>Grades</th>
            <th class="actions-cell">Actions</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>`;
  }

  /* ==========================================================================
     SECTION 7: VIEW 3 — SUBJECT MANAGEMENT
     ========================================================================== */

  function renderSubjectComponentInputs() {
    const container = document.getElementById("subject-components-list");
    container.innerHTML = subjectDraftComponents
      .map(function (comp, index) {
        const disableRemove = subjectDraftComponents.length <= 1 ? " disabled" : "";
        return `
          <div class="component-row" data-comp-index="${index}">
            <input
              type="text"
              class="form-control comp-name-input"
              placeholder="Component name"
              value="${escapeHtml(comp.name)}"
              data-comp-index="${index}"
              aria-label="Assessment component ${index + 1} name"
              maxlength="40"
              required
            >
            <div class="weight-input-wrap">
              <input
                type="number"
                class="form-control comp-weight-input"
                value="${comp.weight !== "" && comp.weight !== null ? escapeHtml(comp.weight) : ""}"
                data-comp-index="${index}"
                min="0"
                max="100"
                step="0.01"
                aria-label="Assessment component ${index + 1} weight percentage"
                required
              >
              <span class="weight-unit">%</span>
            </div>
            <button
              type="button"
              class="icon-btn btn-remove-comp"
              data-comp-index="${index}"
              title="Remove component"
              aria-label="Remove component ${index + 1}"${disableRemove}
            >&times;</button>
          </div>`;
      })
      .join("");

    updateSubjectWeightBadge();
  }

  function updateSubjectWeightBadge() {
    const badge = document.getElementById("subject-weight-total-badge");
    const weights = subjectDraftComponents.map(function (c) {
      return c.weight === "" ? NaN : Number(c.weight);
    });
    const rawSum = weights.reduce(function (acc, w) {
      return acc + (Number.isFinite(w) ? w : 0);
    }, 0);
    const check = validateWeights(weights);

    badge.textContent = `Total: ${formatScore(rawSum)}%`;
    badge.className = "badge " + (check.valid ? "badge-complete" : "badge-error");
  }

  function resetSubjectForm() {
    document.getElementById("subject-edit-id").value = "";
    document.getElementById("subject-code-input").value = "";
    document.getElementById("subject-name-input").value = "";
    document.getElementById("subject-form-title").textContent = "Add New Subject";
    document.getElementById("subject-submit-btn").textContent = "Add Subject";
    document.getElementById("subject-cancel-btn").classList.add("hidden");
    const errBox = document.getElementById("subject-form-error");
    errBox.textContent = "";
    errBox.classList.add("hidden");
    subjectDraftComponents = getDefaultComponents();
    renderSubjectComponentInputs();
  }

  function startEditSubject(subjectId) {
    const subject = getSubjectById(subjectId);
    if (!subject) return;
    document.getElementById("subject-edit-id").value = subject.id;
    document.getElementById("subject-code-input").value = subject.code;
    document.getElementById("subject-name-input").value = subject.name;
    document.getElementById("subject-form-title").textContent = `Edit Subject (${subject.code})`;
    document.getElementById("subject-submit-btn").textContent = "Update Subject";
    document.getElementById("subject-cancel-btn").classList.remove("hidden");
    document.getElementById("subject-form-error").classList.add("hidden");
    subjectDraftComponents = subject.components.map(function (c) {
      return { id: c.id, name: c.name, weight: c.weight };
    });
    renderSubjectComponentInputs();
    document.getElementById("subject-code-input").focus();
  }

  function handleSubjectFormSubmit(event) {
    event.preventDefault();
    const editId = document.getElementById("subject-edit-id").value.trim();
    const code = document.getElementById("subject-code-input").value.trim();
    const name = document.getElementById("subject-name-input").value.trim();
    const errBox = document.getElementById("subject-form-error");

    if (!code || !name) {
      errBox.textContent = "Please enter both a Subject Code and Subject Name.";
      errBox.classList.remove("hidden");
      return;
    }

    const cleanedComponents = [];
    const seenNames = {};
    for (let i = 0; i < subjectDraftComponents.length; i++) {
      const compName = String(subjectDraftComponents[i].name || "").trim();
      const rawWeight = subjectDraftComponents[i].weight;
      if (!compName) {
        errBox.textContent = `Assessment component #${i + 1} must have a name.`;
        errBox.classList.remove("hidden");
        return;
      }
      const lower = compName.toLowerCase();
      if (seenNames[lower]) {
        errBox.textContent = `Duplicate assessment component name "${compName}". Use unique names.`;
        errBox.classList.remove("hidden");
        return;
      }
      seenNames[lower] = true;

      const numericWeight = rawWeight === "" ? NaN : Number(rawWeight);
      cleanedComponents.push({
        id: subjectDraftComponents[i].id || ("comp_" + (i + 1) + "_" + Date.now()),
        name: compName,
        weight: numericWeight
      });
    }

    const weightCheck = validateWeights(
      cleanedComponents.map(function (c) { return c.weight; })
    );
    if (!weightCheck.valid) {
      errBox.textContent = weightCheck.error;
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");

    if (editId) {
      const existing = getSubjectById(editId);
      if (!existing) return;
      existing.code = code;
      existing.name = name;
      existing.components = cleanedComponents;
      logActivity(`Updated subject ${existing.code} — ${existing.name}`);
      saveData();
      showToast(`Updated subject ${existing.code}.`, "success");
    } else {
      const newSubject = {
        id: generateSubjectId(),
        code: code,
        name: name,
        components: cleanedComponents,
        createdAt: new Date().toISOString()
      };
      state.meta.nextSubjectSeq = (state.meta.nextSubjectSeq || 1) + 1;
      state.subjects.push(newSubject);
      if (!state.settings.selectedSubjectId) {
        state.settings.selectedSubjectId = newSubject.id;
      }
      logActivity(`Added subject ${newSubject.code} — ${newSubject.name}`);
      saveData();
      showToast(`Added subject ${newSubject.code}.`, "success");
    }

    resetSubjectForm();
    renderSubjectsView();
    updateSidebarStorageMeta();
  }

  function confirmDeleteSubject(subjectId) {
    const subject = getSubjectById(subjectId);
    if (!subject) return;
    const linkedGrades = state.grades.filter(function (g) {
      return g.subjectId === subjectId;
    }).length;
    const detail = linkedGrades > 0
      ? ` This will also delete ${linkedGrades} recorded grade(s) under this subject.`
      : "";

    openConfirmDialog(
      "Delete Subject",
      `Are you sure you want to delete "${subject.code} — ${subject.name}"?${detail}`,
      "Delete Subject",
      function () {
        state.subjects = state.subjects.filter(function (s) {
          return s.id !== subjectId;
        });
        state.grades = state.grades.filter(function (g) {
          return g.subjectId !== subjectId;
        });
        if (state.settings.selectedSubjectId === subjectId) {
          state.settings.selectedSubjectId = state.subjects.length > 0 ? state.subjects[0].id : "";
        }
        if (document.getElementById("subject-edit-id").value === subjectId) {
          resetSubjectForm();
        }
        logActivity(`Deleted subject ${subject.code} — ${subject.name}`);
        saveData();
        showToast(`Deleted subject ${subject.code}.`, "warning");
        renderSubjectsView();
        updateSidebarStorageMeta();
      }
    );
  }

  function renderSubjectsView() {
    document.getElementById("subject-count-subtitle").textContent =
      `${state.subjects.length} subject(s) configured`;

    const wrap = document.getElementById("subjects-list-wrap");
    if (state.subjects.length === 0) {
      wrap.innerHTML = `
        <div class="empty-state">
          <h3>No Subjects Available</h3>
          <p>Create a subject using the form on the left, or load demonstration data from Settings.</p>
        </div>`;
      return;
    }

    wrap.innerHTML = state.subjects
      .map(function (subject) {
        const analysis = analyzeSubjectPerformance(subject, state.students, state.grades);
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
                <h3 class="subject-item-title">${escapeHtml(subject.name)}</h3>
              </div>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-subject-action="edit" data-id="${escapeHtml(subject.id)}">Edit</button>
                <button type="button" class="btn btn-danger-ghost btn-sm" data-subject-action="delete" data-id="${escapeHtml(subject.id)}">Delete</button>
              </div>
            </div>
            <div class="subject-chips">${chips}</div>
            <div class="subject-item-meta">
              <span>${analysis.completeRecords.length} complete &bull; ${analysis.incompleteRecords.length} incomplete grade(s)</span>
              <span>Class Avg: <strong>${analysis.classAverage !== null ? formatGrade(analysis.classAverage) : "—"}</strong></span>
            </div>
          </div>`;
      })
      .join("");
  }

  /* ==========================================================================
     SECTION 8: VIEW 4 — GRADE MANAGEMENT
     ========================================================================== */

  function renderGradesView() {
    const prereqBox = document.getElementById("grades-prereq-empty");
    const workspace = document.getElementById("grades-workspace");

    if (state.subjects.length === 0 || state.students.length === 0) {
      workspace.classList.add("hidden");
      prereqBox.classList.remove("hidden");
      const missingMsg =
        state.subjects.length === 0 && state.students.length === 0
          ? "Add at least one student and one subject (or load Demo Data) before recording grades."
          : state.subjects.length === 0
          ? "Add at least one subject before recording student grades."
          : "Add at least one student before recording grades.";

      prereqBox.innerHTML = `
        <div class="empty-state">
          <h3>Setup Required Before Recording Grades</h3>
          <p>${missingMsg}</p>
          <div class="button-row" style="justify-content:center;">
            <button type="button" class="btn btn-primary" data-action="load-demo">Load Demo Data</button>
            <button type="button" class="btn btn-secondary" data-navigate="${state.students.length === 0 ? "students" : "subjects"}">
              Go to ${state.students.length === 0 ? "Students" : "Subjects"}
            </button>
          </div>
        </div>`;
      return;
    }

    prereqBox.classList.add("hidden");
    workspace.classList.remove("hidden");

    const selectedSubjectId = getSelectedSubjectId();
    const subjectSelect = document.getElementById("grade-subject-select");
    populateSubjectSelect(subjectSelect, selectedSubjectId);

    const studentSelect = document.getElementById("grade-student-select");
    const currentStudentId = studentSelect.value && getStudentById(studentSelect.value)
      ? studentSelect.value
      : state.students[0].id;

    studentSelect.innerHTML = state.students
      .map(function (stu) {
        const selected = stu.id === currentStudentId ? " selected" : "";
        return `<option value="${escapeHtml(stu.id)}"${selected}>${escapeHtml(stu.id)} — ${escapeHtml(stu.name)}</option>`;
      })
      .join("");

    renderGradeScoreInputs(selectedSubjectId, currentStudentId);
    renderGradebookTable(selectedSubjectId);
  }

  function renderGradeScoreInputs(subjectId, studentId) {
    const subject = getSubjectById(subjectId);
    const container = document.getElementById("grade-score-inputs");
    const notice = document.getElementById("grade-duplicate-notice");
    const submitBtn = document.getElementById("grade-submit-btn");
    const errBox = document.getElementById("grade-form-error");
    errBox.classList.add("hidden");

    if (!subject) {
      container.innerHTML = "";
      return;
    }

    const existing = findGradeRecord(studentId, subjectId);
    notice.classList.toggle("hidden", !existing);
    submitBtn.textContent = existing ? "Update Grade Record" : "Save Grade Record";

    container.innerHTML = subject.components
      .map(function (comp) {
        const savedVal = existing && existing.scores ? existing.scores[comp.id] : null;
        const valAttr = savedVal !== null && savedVal !== undefined ? escapeHtml(savedVal) : "";
        return `
          <div class="score-card-input">
            <div class="score-card-label">
              <label for="score-input-${escapeHtml(comp.id)}">${escapeHtml(comp.name)}</label>
              <span class="score-weight-pill">${formatScore(comp.weight)}%</span>
            </div>
            <input
              type="number"
              id="score-input-${escapeHtml(comp.id)}"
              class="form-control grade-score-field mono-input"
              data-comp-id="${escapeHtml(comp.id)}"
              min="0"
              max="100"
              step="0.01"
              placeholder="0 – 100 (or blank)"
              value="${valAttr}"
            >
          </div>`;
      })
      .join("");

    updateGradeLivePreview();
  }

  function readGradeFormScores(subject) {
    return subject.components.map(function (comp) {
      const input = document.querySelector(`.grade-score-field[data-comp-id="${comp.id}"]`);
      return input ? input.value : "";
    });
  }

  function updateGradeLivePreview() {
    const subjectId = document.getElementById("grade-subject-select").value;
    const subject = getSubjectById(subjectId);
    const formulaEl = document.getElementById("grade-preview-formula");
    const resultEl = document.getElementById("grade-preview-result");

    if (!subject) return;

    const rawValues = readGradeFormScores(subject);
    const check = validateScores(rawValues);
    const weightsDec = percentagesToDecimals(
      subject.components.map(function (c) { return c.weight; })
    );

    // Highlight invalid inputs
    subject.components.forEach(function (comp, idx) {
      const input = document.querySelector(`.grade-score-field[data-comp-id="${comp.id}"]`);
      if (!input) return;
      const raw = rawValues[idx];
      const isBad = raw.trim() !== "" && (!Number.isFinite(Number(raw)) || Number(raw) < 0 || Number(raw) > 100);
      input.classList.toggle("input-error", isBad);
    });

    if (!check.valid) {
      formulaEl.textContent = check.error;
      resultEl.innerHTML = '<span class="badge badge-error">Invalid Score</span>';
      return;
    }

    if (!check.isComplete) {
      const allBlank = check.missingIndices.length === subject.components.length;
      formulaEl.textContent = allBlank
        ? "Enter scores for all components to calculate Grade = x · w"
        : "Missing required score(s) — record will be saved as Incomplete";
      resultEl.innerHTML = allBlank
        ? '<span class="badge badge-neutral">Pending</span>'
        : '<span class="badge badge-incomplete">Incomplete</span>';
      return;
    }

    const weighted = calculateWeightedGrade(check.numericScores, weightsDec);
    const expr = check.numericScores
      .map(function (s, idx) {
        return `(${formatScore(s)})(${formatDecimalWeight(weightsDec[idx])})`;
      })
      .join(" + ");

    formulaEl.textContent = `${expr} = ${formatGrade(weighted)}`;
    resultEl.innerHTML = `<span class="badge badge-complete" style="font-size:15px;padding:5px 12px;">${formatGrade(weighted)}</span>`;
  }

  function handleGradeFormSubmit(event) {
    event.preventDefault();
    const subjectId = document.getElementById("grade-subject-select").value;
    const studentId = document.getElementById("grade-student-select").value;
    const subject = getSubjectById(subjectId);
    const student = getStudentById(studentId);
    const errBox = document.getElementById("grade-form-error");

    if (!subject || !student) {
      errBox.textContent = "Please select both a valid subject and student.";
      errBox.classList.remove("hidden");
      return;
    }

    const rawValues = readGradeFormScores(subject);
    const check = validateScores(rawValues);
    if (!check.valid) {
      errBox.textContent = check.error;
      errBox.classList.remove("hidden");
      return;
    }

    const allBlank = check.missingIndices.length === subject.components.length;
    if (allBlank) {
      errBox.textContent = "Enter at least one assessment score before saving, or delete the existing record from the table below.";
      errBox.classList.remove("hidden");
      return;
    }

    errBox.classList.add("hidden");

    const scoresObj = {};
    subject.components.forEach(function (comp, idx) {
      scoresObj[comp.id] = check.numericScores[idx];
    });

    const weightsDec = percentagesToDecimals(
      subject.components.map(function (c) { return c.weight; })
    );
    const weighted = calculateWeightedGrade(check.numericScores, weightsDec);

    const existing = findGradeRecord(studentId, subjectId);
    if (existing) {
      existing.scores = scoresObj;
      existing.updatedAt = new Date().toISOString();
      logActivity(
        `Updated ${subject.code} scores for ${student.name} — ${
          weighted !== null ? "Weighted Grade: " + formatGrade(weighted) : "Incomplete"
        }`
      );
      saveData();
      showToast(`Updated grade record for ${student.name}.`, "success");
    } else {
      state.grades.push({
        id: `GRD-${studentId}-${subjectId}`,
        studentId: studentId,
        subjectId: subjectId,
        scores: scoresObj,
        updatedAt: new Date().toISOString()
      });
      logActivity(
        `Recorded ${subject.code} scores for ${student.name} — ${
          weighted !== null ? "Weighted Grade: " + formatGrade(weighted) : "Incomplete"
        }`
      );
      saveData();
      showToast(`Saved grade record for ${student.name}.`, "success");
    }

    renderGradeScoreInputs(subjectId, studentId);
    renderGradebookTable(subjectId);
  }

  function renderGradebookTable(subjectId) {
    const subject = getSubjectById(subjectId);
    const wrap = document.getElementById("gradebook-table-wrap");
    if (!subject) {
      wrap.innerHTML = "";
      return;
    }

    document.getElementById("gradebook-title").textContent = `${subject.code} Gradebook`;
    document.getElementById("gradebook-subtitle").textContent =
      `${subject.name} — Showing all ${state.students.length} enrolled student(s)`;

    const weightsDec = percentagesToDecimals(
      subject.components.map(function (c) { return c.weight; })
    );

    const compHeaders = subject.components
      .map(function (c) {
        return `<th class="num">${escapeHtml(c.name)}<br><span style="font-weight:500;text-transform:none;">(${formatScore(c.weight)}%)</span></th>`;
      })
      .join("");

    const rowsHtml = state.students
      .map(function (student) {
        const rec = findGradeRecord(student.id, subject.id);
        let statusBadge = '<span class="badge badge-neutral">No Record</span>';
        let weightedDisplay = '<span class="text-muted">—</span>';

        const scoreCells = subject.components
          .map(function (comp) {
            if (!rec || !rec.scores || rec.scores[comp.id] === null || rec.scores[comp.id] === undefined) {
              return `<td class="num text-muted">—</td>`;
            }
            return `<td class="num">${formatScore(rec.scores[comp.id])}</td>`;
          })
          .join("");

        if (rec) {
          const rawScores = subject.components.map(function (c) {
            return rec.scores ? rec.scores[c.id] : null;
          });
          const weighted = calculateWeightedGrade(rawScores, weightsDec);
          if (weighted !== null) {
            statusBadge = '<span class="badge badge-complete">Complete</span>';
            weightedDisplay = `<strong>${formatGrade(weighted)}</strong>`;
          } else {
            statusBadge = '<span class="badge badge-incomplete">Incomplete</span>';
            weightedDisplay = '<span class="text-muted">Incomplete</span>';
          }
        }

        const deleteBtn = rec
          ? `<button type="button" class="btn btn-danger-ghost btn-sm" data-grade-action="delete" data-student-id="${escapeHtml(student.id)}" data-subject-id="${escapeHtml(subject.id)}">Remove</button>`
          : "";

        return `
          <tr>
            <td class="mono-text">${escapeHtml(student.id)}</td>
            <td><strong>${escapeHtml(student.name)}</strong></td>
            ${scoreCells}
            <td>${statusBadge}</td>
            <td class="num">${weightedDisplay}</td>
            <td class="actions-cell">
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-grade-action="edit" data-student-id="${escapeHtml(student.id)}">${rec ? "Edit" : "Enter"}</button>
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

  function confirmDeleteGrade(studentId, subjectId) {
    const student = getStudentById(studentId);
    const subject = getSubjectById(subjectId);
    if (!student || !subject) return;

    openConfirmDialog(
      "Remove Grade Record",
      `Remove the recorded ${subject.code} scores for "${student.name}"?`,
      "Remove Record",
      function () {
        state.grades = state.grades.filter(function (g) {
          return !(g.studentId === studentId && g.subjectId === subjectId);
        });
        logActivity(`Removed ${subject.code} grade record for ${student.name}`);
        saveData();
        showToast(`Removed grade record for ${student.name}.`, "warning");
        renderGradeScoreInputs(
          document.getElementById("grade-subject-select").value,
          document.getElementById("grade-student-select").value
        );
        renderGradebookTable(subjectId);
      }
    );
  }

  /* ==========================================================================
     SECTION 9: VIEW 5 — PERFORMANCE ANALYSIS (CHARTS & COMPARISONS)
     ========================================================================== */

  function buildStudentBarChartSvg(records, classAverage) {
    const count = records.length;
    const svgWidth = Math.max(460, count * 92 + 90);
    const svgHeight = 290;
    const margin = { top: 28, right: 24, bottom: 58, left: 48 };
    const plotW = svgWidth - margin.left - margin.right;
    const plotH = svgHeight - margin.top - margin.bottom;

    function yPos(val) {
      return margin.top + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;
    }

    let highestVal = -Infinity;
    records.forEach(function (r) {
      if (r.weightedGrade > highestVal) highestVal = r.weightedGrade;
    });

    // Horizontal gridlines at 0, 20, 40, 60, 80, 100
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

    const barRects = records
      .map(function (rec, idx) {
        const x = margin.left + idx * slotW + (slotW - barW) / 2;
        const y = yPos(rec.weightedGrade);
        const h = margin.top + plotH - y;
        let fill = "#1d4ed8";
        if (Math.abs(rec.weightedGrade - highestVal) < 1e-9 && count > 1) {
          fill = "#047857";
        } else if (rec.weightedGrade < classAverage) {
          fill = "#64748b";
        }

        const shortLabel = rec.student.name.length > 14
          ? rec.student.name.slice(0, 13) + "…"
          : rec.student.name;

        return `
          <g>
            <rect x="${x}" y="${y}" width="${barW}" height="${Math.max(h, 1)}" rx="4" fill="${fill}">
              <title>${escapeHtml(rec.student.name)}: ${formatGrade(rec.weightedGrade)}</title>
            </rect>
            <text x="${x + barW / 2}" y="${margin.top + plotH + 18}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(shortLabel)}</text>
            <text x="${x + barW / 2}" y="${margin.top + plotH + 34}" text-anchor="middle" font-size="10" fill="#94a3b8">${escapeHtml(rec.student.id)}</text>
          </g>`;
      })
      .join("");

    const barLabels = records
      .map(function (rec, idx) {
        const x = margin.left + idx * slotW + (slotW - barW) / 2;
        const y = yPos(rec.weightedGrade);
        return `<text x="${x + barW / 2}" y="${y - 7}" text-anchor="middle" font-size="11.5" font-weight="700" fill="#0f172a" paint-order="stroke" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">${formatGrade(rec.weightedGrade)}</text>`;
      })
      .join("");

    const avgY = yPos(classAverage);
    const avgLine = `
      <line x1="${margin.left}" y1="${avgY}" x2="${svgWidth - margin.right}" y2="${avgY}" stroke="#dc2626" stroke-width="1.75" stroke-dasharray="6 4"/>
      <rect x="${svgWidth - margin.right - 108}" y="${Math.max(4, avgY - 22)}" width="106" height="18" rx="4" fill="#fef2f2" stroke="#fecaca"/>
      <text x="${svgWidth - margin.right - 55}" y="${Math.max(16, avgY - 10)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#b91c1c">Avg: ${formatGrade(classAverage)}</text>`;

    return `
      <svg class="bar-chart-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img" aria-label="Bar chart comparing student weighted grades">
        ${gridLines}
        <line x1="${margin.left}" y1="${margin.top}" x2="${margin.left}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        <line x1="${margin.left}" y1="${margin.top + plotH}" x2="${svgWidth - margin.right}" y2="${margin.top + plotH}" stroke="#94a3b8" stroke-width="1.2"/>
        ${barRects}
        ${avgLine}
        ${barLabels}
      </svg>
      <div class="chart-legend">
        <span class="legend-item"><span class="legend-swatch" style="background:#047857;"></span>Highest Grade</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#1d4ed8;"></span>At / Above Average</span>
        <span class="legend-item"><span class="legend-swatch" style="background:#64748b;"></span>Below Average</span>
        <span class="legend-item"><span class="legend-line-swatch"></span>Class Average (${formatGrade(classAverage)})</span>
      </div>`;
  }

  function renderAnalysisView() {
    const selectedSubjectId = getSelectedSubjectId();
    populateSubjectSelect(document.getElementById("analysis-subject-select"), selectedSubjectId);

    const subject = getSubjectById(selectedSubjectId);
    const emptyEl = document.getElementById("analysis-empty-state");
    const contentEl = document.getElementById("analysis-content");

    if (!subject) {
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      emptyEl.innerHTML = `
        <div class="empty-state">
          <h3>No Subject Available for Analysis</h3>
          <p>Create a subject and enter student scores, or load Demo Data from Settings.</p>
          <button type="button" class="btn btn-primary" data-action="load-demo">Load Demo Data</button>
        </div>`;
      return;
    }

    const analysis = analyzeSubjectPerformance(subject, state.students, state.grades);

    if (analysis.completeRecords.length === 0) {
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      const incompleteNote = analysis.incompleteRecords.length > 0
        ? ` There ${analysis.incompleteRecords.length === 1 ? "is" : "are"} ${analysis.incompleteRecords.length} incomplete record(s) in ${escapeHtml(subject.code)}, which are excluded because final grades require all assessment scores.`
        : "";
      emptyEl.innerHTML = `
        <div class="empty-state">
          <h3>No Complete Grade Records in ${escapeHtml(subject.code)}</h3>
          <p>Performance charts and class averages require at least one student with complete scores across all assessment components.${incompleteNote}</p>
          <button type="button" class="btn btn-primary" data-navigate="grades">Enter Student Scores</button>
        </div>`;
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");

    // KPI Cards
    document.getElementById("analysis-class-avg").textContent = formatGrade(analysis.classAverage);
    document.getElementById("analysis-complete-count").textContent =
      `Based on ${analysis.completeRecords.length} complete record(s)`;
    document.getElementById("analysis-highest").textContent = formatGrade(analysis.highest.weightedGrade);
    document.getElementById("analysis-highest-name").textContent = analysis.highest.student.name;
    document.getElementById("analysis-lowest").textContent = formatGrade(analysis.lowest.weightedGrade);
    document.getElementById("analysis-lowest-name").textContent = analysis.lowest.student.name;
    document.getElementById("analysis-incomplete-count").textContent = String(analysis.incompleteRecords.length);

    // Bar Chart (live data from g = Xw)
    document.getElementById("analysis-bar-chart").innerHTML =
      buildStudentBarChartSvg(analysis.completeRecords, analysis.classAverage);

    // Component Averages Bars + Table (live data from calculateColumnAverages(X))
    document.getElementById("analysis-component-bars").innerHTML = subject.components
      .map(function (comp, idx) {
        const avg = analysis.columnAverages[idx];
        const pct = Math.max(0, Math.min(100, avg));
        return `
          <div class="comp-bar-row">
            <div class="comp-bar-meta">
              <span class="comp-bar-name">${escapeHtml(comp.name)} <span class="text-muted">(${formatScore(comp.weight)}%)</span></span>
              <span class="comp-bar-val">${formatGrade(avg)}</span>
            </div>
            <div class="comp-bar-track">
              <div class="comp-bar-fill" style="width: ${pct.toFixed(2)}%;"></div>
            </div>
          </div>`;
      })
      .join("");

    document.getElementById("analysis-component-table-wrap").innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Assessment Component</th>
            <th class="num">Weight</th>
            <th class="num">Class Average</th>
          </tr>
        </thead>
        <tbody>
          ${subject.components
            .map(function (comp, idx) {
              return `
                <tr>
                  <td><strong>${escapeHtml(comp.name)}</strong></td>
                  <td class="num">${formatScore(comp.weight)}%</td>
                  <td class="num"><strong>${formatGrade(analysis.columnAverages[idx])}</strong></td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;

    // Ranked Student Comparison Table
    const ranked = analysis.completeRecords.slice().sort(function (a, b) {
      return b.weightedGrade - a.weightedGrade;
    });

    const compHeaders = subject.components
      .map(function (c) {
        return `<th class="num">${escapeHtml(c.name)}</th>`;
      })
      .join("");

    document.getElementById("analysis-comparison-table-wrap").innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Student</th>
            ${compHeaders}
            <th class="num">Weighted Grade</th>
            <th class="num">vs. Class Avg</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${ranked
            .map(function (item, idx) {
              const diff = item.weightedGrade - analysis.classAverage;
              const diffSign = diff >= 0 ? "+" : "";
              const diffClass = diff >= 0 ? "delta-pos" : "delta-neg";
              const scoreCols = item.scores
                .map(function (sc) {
                  return `<td class="num">${formatScore(sc)}</td>`;
                })
                .join("");

              return `
                <tr>
                  <td><strong>#${idx + 1}</strong></td>
                  <td><strong>${escapeHtml(item.student.name)}</strong><br><span class="text-muted mono-text">${escapeHtml(item.student.id)}</span></td>
                  ${scoreCols}
                  <td class="num"><strong>${formatGrade(item.weightedGrade)}</strong></td>
                  <td class="num ${diffClass}">${diffSign}${formatGrade(diff)}</td>
                  <td><span class="badge badge-complete">Complete</span></td>
                </tr>`;
            })
            .join("")}
        </tbody>
      </table>`;

    // Incomplete Records Exclusion Card
    const incCard = document.getElementById("analysis-incomplete-card");
    const incWrap = document.getElementById("analysis-incomplete-table-wrap");

    if (analysis.incompleteRecords.length === 0) {
      incCard.classList.add("hidden");
    } else {
      incCard.classList.remove("hidden");
      incWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Student Name</th>
              <th>Missing Component(s)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${analysis.incompleteRecords
              .map(function (item) {
                return `
                  <tr>
                    <td class="mono-text">${escapeHtml(item.student.id)}</td>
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

  /* ==========================================================================
     SECTION 10: VIEW 6 — LINEAR ALGEBRA COMPUTATION & EXPLANATION
     ========================================================================== */

  function renderLinalgView() {
    const selectedSubjectId = getSelectedSubjectId();
    const subjectSelect = document.getElementById("linalg-subject-select");
    const studentSelect = document.getElementById("linalg-student-select");

    populateSubjectSelect(subjectSelect, selectedSubjectId);
    const subject = getSubjectById(selectedSubjectId);

    const emptyEl = document.getElementById("linalg-empty-state");
    const contentEl = document.getElementById("linalg-content");

    if (!subject) {
      studentSelect.innerHTML = '<option value="">No complete students</option>';
      studentSelect.disabled = true;
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      emptyEl.innerHTML = `
        <div class="empty-state">
          <h3>No Subject Selected</h3>
          <p>Add a subject and complete student records, or load Demo Data to view dynamic Linear Algebra derivations.</p>
          <button type="button" class="btn btn-primary" data-action="load-demo">Load Demo Data</button>
        </div>`;
      return;
    }

    const analysis = analyzeSubjectPerformance(subject, state.students, state.grades);

    if (analysis.completeRecords.length === 0) {
      studentSelect.innerHTML = '<option value="">No complete student records</option>';
      studentSelect.disabled = true;
      contentEl.classList.add("hidden");
      emptyEl.classList.remove("hidden");
      emptyEl.innerHTML = `
        <div class="empty-state">
          <h3>No Complete Student Vectors in ${escapeHtml(subject.code)}</h3>
          <p>Linear Algebra computations require complete assessment score vectors. Enter complete scores in Grade Management to generate vector <strong>x</strong>, matrix <strong>X</strong>, and <strong>g = Xw</strong>.</p>
          <button type="button" class="btn btn-primary" data-navigate="grades">Go to Grade Management</button>
        </div>`;
      return;
    }

    emptyEl.classList.add("hidden");
    contentEl.classList.remove("hidden");
    studentSelect.disabled = false;

    // Populate student selector with complete records in selected subject
    let selectedStudentId = state.settings.selectedLinalgStudentId;
    const hasSelected = analysis.completeRecords.some(function (r) {
      return r.student.id === selectedStudentId;
    });
    if (!hasSelected) {
      selectedStudentId = analysis.completeRecords[0].student.id;
      state.settings.selectedLinalgStudentId = selectedStudentId;
    }

    studentSelect.innerHTML = analysis.completeRecords
      .map(function (rec) {
        const selected = rec.student.id === selectedStudentId ? " selected" : "";
        return `<option value="${escapeHtml(rec.student.id)}"${selected}>${escapeHtml(rec.student.name)} (${escapeHtml(rec.student.id)})</option>`;
      })
      .join("");

    const activeRecord = analysis.completeRecords.find(function (r) {
      return r.student.id === selectedStudentId;
    }) || analysis.completeRecords[0];

    renderLinalgVectorsSection(subject, activeRecord, analysis.weightVector);
    renderLinalgDotProductSection(subject, activeRecord, analysis.weightVector);
    renderLinalgMatrixSection(subject, analysis);
    renderLinalgMatVecSection(subject, analysis);
    renderLinalgColumnAvgSection(subject, analysis);
  }

  // Concept A: Vectors
  function renderLinalgVectorsSection(subject, record, weightVector) {
    const scoreVectorText = "[" + record.scores.map(formatScore).join(", ") + "]";
    const weightVectorText = "[" + weightVector.map(formatDecimalWeight).join(", ") + "]";

    const scoreMappingHtml = subject.components
      .map(function (comp, idx) {
        return `
          <li>
            <span class="vector-val-chip">${formatScore(record.scores[idx])}</span>
            <span>x<sub>${idx + 1}</sub> = ${escapeHtml(comp.name)} score</span>
          </li>`;
      })
      .join("");

    const weightMappingHtml = subject.components
      .map(function (comp, idx) {
        return `
          <li>
            <span class="vector-val-chip">${formatDecimalWeight(weightVector[idx])}</span>
            <span>w<sub>${idx + 1}</sub> = ${escapeHtml(comp.name)} weight (${formatScore(comp.weight)}% &divide; 100)</span>
          </li>`;
      })
      .join("");

    document.getElementById("linalg-section-vectors").innerHTML = `
      <div class="vector-grid">
        <div class="vector-panel">
          <h3>Student Score Row Vector (1 &times; ${subject.components.length}) — ${escapeHtml(record.student.name)}</h3>
          <div class="vector-display">x = ${escapeHtml(scoreVectorText)}</div>
          <ul class="vector-mapping-list">${scoreMappingHtml}</ul>
        </div>
        <div class="vector-panel">
          <h3>Assessment Weight Vector (${subject.components.length} components) — ${escapeHtml(subject.code)}</h3>
          <div class="vector-display">w = ${escapeHtml(weightVectorText)}</div>
          <ul class="vector-mapping-list">${weightMappingHtml}</ul>
        </div>
      </div>`;
  }

  // Concept B: Dot Product
  function renderLinalgDotProductSection(subject, record, weightVector) {
    const symbolicTerms = subject.components
      .map(function (_c, idx) {
        return `x<sub>${idx + 1}</sub>w<sub>${idx + 1}</sub>`;
      })
      .join(" + ");

    const substitutedTerms = record.scores
      .map(function (sc, idx) {
        return `(${formatScore(sc)})(${formatDecimalWeight(weightVector[idx])})`;
      })
      .join(" + ");

    const productTerms = record.scores
      .map(function (sc, idx) {
        return formatProduct(sc * weightVector[idx]);
      })
      .join(" + ");

    const exactGrade = calculateWeightedGrade(record.scores, weightVector);

    document.getElementById("linalg-section-dot").innerHTML = `
      <div class="math-formula-box">
        <strong>Formula:</strong> Grade = x &middot; w = ${symbolicTerms}
      </div>
      <div class="math-step-list">
        <div class="math-step-item">
          <div class="math-step-label">Step 1 — Given Vectors for ${escapeHtml(record.student.name)}</div>
          <div class="math-step-expr">x = [${record.scores.map(formatScore).join(", ")}] &nbsp;&nbsp;and&nbsp;&nbsp; w = [${weightVector.map(formatDecimalWeight).join(", ")}]</div>
        </div>
        <div class="math-step-item">
          <div class="math-step-label">Step 2 — Substitute Scores and Decimal Weights</div>
          <div class="math-step-expr">Grade = ${substitutedTerms}</div>
        </div>
        <div class="math-step-item">
          <div class="math-step-label">Step 3 — Multiply Corresponding Elements</div>
          <div class="math-step-expr">Grade = ${productTerms}</div>
        </div>
        <div class="math-step-item math-step-final">
          <div class="math-step-label">Step 4 — Sum Products to Obtain Final Weighted Grade</div>
          <div class="math-step-expr">Grade = ${formatGrade(exactGrade)}</div>
        </div>
      </div>`;
  }

  // Concept C: Matrix Representation
  function renderLinalgMatrixSection(subject, analysis) {
    const m = analysis.matrix.length;
    const n = subject.components.length;

    const headerCells = subject.components
      .map(function (c) {
        return `<th>${escapeHtml(c.name)}</th>`;
      })
      .join("");

    const matrixRowsHtml = analysis.completeRecords
      .map(function (rec) {
        const valueCells = rec.scores
          .map(function (sc, colIdx) {
            const leftEdge = colIdx === 0 ? " matrix-left-edge" : "";
            const rightEdge = colIdx === n - 1 ? " matrix-right-edge" : "";
            return `<td class="matrix-cell${leftEdge}${rightEdge}">${formatScore(sc)}</td>`;
          })
          .join("");
        return `
          <tr>
            <th class="row-label-cell">${escapeHtml(rec.student.name)}</th>
            ${valueCells}
          </tr>`;
      })
      .join("");

    const exclusionAlert = analysis.incompleteRecords.length > 0
      ? `<div class="alert alert-warning">
          <strong>Excluded Incomplete Record(s):</strong> ${analysis.incompleteRecords
            .map(function (r) { return escapeHtml(r.student.name); })
            .join(", ")} — omitted from matrix <strong>X</strong> because one or more assessment scores are missing.
        </div>`
      : "";

    document.getElementById("linalg-section-matrix").innerHTML = `
      <div class="matrix-scroll">
        <div class="matrix-labeled-wrap">
          <div class="matrix-caption" style="margin-bottom:10px;">Score Matrix X (${m} &times; ${n}) — ${escapeHtml(subject.code)}</div>
          <table class="matrix-labeled-grid" aria-label="Student score matrix X">
            <thead>
              <tr>
                <th class="row-label-cell">Student \\ Assessment</th>
                ${headerCells}
              </tr>
            </thead>
            <tbody>
              ${matrixRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <div class="explain-grid">
        <div class="explain-pill">
          <strong>Rows (m = ${m})</strong>
          <span>Each row represents one student with a complete score vector.</span>
        </div>
        <div class="explain-pill">
          <strong>Columns (n = ${n})</strong>
          <span>Each column corresponds to one assessment component of ${escapeHtml(subject.code)}.</span>
        </div>
        <div class="explain-pill">
          <strong>Elements (X<sub>i,j</sub>)</strong>
          <span>Entry X<sub>i,j</sub> stores student <em>i</em>'s score in assessment component <em>j</em>.</span>
        </div>
      </div>
      ${exclusionAlert}`;
  }

  // Concept D: Matrix-Vector Multiplication (g = Xw)
  function renderLinalgMatVecSection(subject, analysis) {
    const m = analysis.matrix.length;
    const n = subject.components.length;

    const matrixRowsHtml = analysis.matrix
      .map(function (row) {
        return `<tr>${row.map(function (v) { return `<td>${formatScore(v)}</td>`; }).join("")}</tr>`;
      })
      .join("");

    const weightRowsHtml = analysis.weightVector
      .map(function (w) {
        return `<tr><td>${formatDecimalWeight(w)}</td></tr>`;
      })
      .join("");

    const gradeRowsHtml = analysis.gradeVector
      .map(function (g) {
        return `<tr><td><strong>${formatGrade(g)}</strong></td></tr>`;
      })
      .join("");

    const rowComputationsHtml = analysis.completeRecords
      .map(function (rec, idx) {
        const subExpr = rec.scores
          .map(function (sc, colIdx) {
            return `(${formatScore(sc)})(${formatDecimalWeight(analysis.weightVector[colIdx])})`;
          })
          .join(" + ");
        const prodExpr = rec.scores
          .map(function (sc, colIdx) {
            return formatProduct(sc * analysis.weightVector[colIdx]);
          })
          .join(" + ");
        return `
          <div class="math-step-item">
            <div class="math-step-label">Row ${idx + 1} — ${escapeHtml(rec.student.name)} (g<sub>${idx + 1}</sub> = X<sub>${idx + 1}</sub> &middot; w)</div>
            <div class="math-step-expr">${subExpr} = ${prodExpr} = <strong>${formatGrade(analysis.gradeVector[idx])}</strong></div>
          </div>`;
      })
      .join("");

    document.getElementById("linalg-section-matvec").innerHTML = `
      <div class="math-formula-box">
        <strong>Matrix Equation:</strong> g = Xw &nbsp;&nbsp;(where X is ${m} &times; ${n}, w is ${n} &times; 1, producing grade vector g of size ${m} &times; 1)
      </div>

      <div class="matrix-scroll">
        <div class="matrix-equation-row">
          <div class="matrix-block">
            <span class="matrix-caption">X (${m} &times; ${n})</span>
            <div class="matrix-bracket">
              <table class="matrix-table"><tbody>${matrixRowsHtml}</tbody></table>
            </div>
          </div>
          <span class="matrix-operator">&times;</span>
          <div class="matrix-block">
            <span class="matrix-caption">w (${n} &times; 1)</span>
            <div class="matrix-bracket">
              <table class="matrix-table"><tbody>${weightRowsHtml}</tbody></table>
            </div>
          </div>
          <span class="matrix-operator">=</span>
          <div class="matrix-block">
            <span class="matrix-caption">g (${m} &times; 1)</span>
            <div class="matrix-bracket">
              <table class="matrix-table"><tbody>${gradeRowsHtml}</tbody></table>
            </div>
          </div>
        </div>
      </div>

      <div class="math-step-list">
        ${rowComputationsHtml}
        <div class="math-step-item math-step-final">
          <div class="math-step-label">Class Average Derived from Resulting Vector g</div>
          <div class="math-step-expr">Class Average = (${analysis.gradeVector.map(formatGrade).join(" + ")}) / ${m} = ${formatGrade(analysis.classAverage)}</div>
        </div>
      </div>`;
  }

  // Concept E: Matrix-Based Class Analysis (Column Averages)
  function renderLinalgColumnAvgSection(subject, analysis) {
    const m = analysis.matrix.length;

    const cardsHtml = subject.components
      .map(function (comp, colIdx) {
        const colValues = analysis.matrix.map(function (row) {
          return row[colIdx];
        });
        const colSum = colValues.reduce(function (acc, val) {
          return acc + val;
        }, 0);
        const avg = analysis.columnAverages[colIdx];

        return `
          <div class="colavg-card">
            <span class="colavg-title">Column ${colIdx + 1}: ${escapeHtml(comp.name)} Average</span>
            <span class="colavg-formula">= (${colValues.map(formatScore).join(" + ")}) / ${m}</span>
            <span class="colavg-formula">= ${formatScore(colSum)} / ${m}</span>
            <span class="colavg-result">= ${formatGrade(avg)}</span>
          </div>`;
      })
      .join("");

    const avgRowVector = "[" + analysis.columnAverages.map(formatGrade).join(", ") + "]";

    document.getElementById("linalg-section-colavg").innerHTML = `
      <div class="math-formula-box">
        <strong>Column Average Formula:</strong> x&#772;<sub>j</sub> = (1 / m) &Sigma;<sub>i=1..m</sub> X<sub>i,j</sub> &nbsp;&nbsp;(equivalently x&#772; = (1 / ${m}) &middot; 1<sup>T</sup>X)
      </div>
      <div class="colavg-cards">${cardsHtml}</div>
      <div class="math-step-item math-step-final">
        <div class="math-step-label">Resulting Component Average Vector (from Columns of Matrix X)</div>
        <div class="math-step-expr">x&#772; = ${escapeHtml(avgRowVector)}</div>
      </div>`;
  }

  /* ==========================================================================
     SECTION 11: VIEW 7 — SETTINGS & DATA MANAGEMENT
     ========================================================================== */

  function renderSettingsView() {
    const rawStr = window.localStorage.getItem(STORAGE_KEY) || "";
    const sizeKb = (new Blob([rawStr]).size / 1024).toFixed(2);

    document.getElementById("settings-storage-summary").innerHTML = `
      <div class="storage-stat">
        <span>Students Stored</span>
        <strong>${state.students.length}</strong>
      </div>
      <div class="storage-stat">
        <span>Subjects Stored</span>
        <strong>${state.subjects.length}</strong>
      </div>
      <div class="storage-stat">
        <span>Grade Records Stored</span>
        <strong>${state.grades.length}</strong>
      </div>
      <div class="storage-stat">
        <span>LocalStorage Size</span>
        <strong>${sizeKb} KB</strong>
      </div>`;
  }

  function handleLoadDemoData() {
    const hasExisting = state.students.length > 0 || state.subjects.length > 0 || state.grades.length > 0;
    const executeLoad = function () {
      state = createDemoState();
      saveData(state);
      resetStudentForm();
      resetSubjectForm();
      showToast("Demonstration dataset loaded successfully.", "success");
      renderActiveView();
    };

    if (hasExisting) {
      openConfirmDialog(
        "Load Demo Data",
        "Loading the demonstration dataset will replace your current local records with fictional MATH 018 and CS 102 sample data. Continue?",
        "Load Demo Data",
        executeLoad
      );
    } else {
      executeLoad();
    }
  }

  function handleResetAllData() {
    openConfirmDialog(
      "Reset All Application Data",
      "Are you sure you want to permanently clear all students, subjects, grade records, and activity logs from this browser? This cannot be undone.",
      "Reset All Data",
      function () {
        state = createEmptyState();
        saveData(state);
        resetStudentForm();
        resetSubjectForm();
        showToast("All application data has been cleared.", "warning");
        renderActiveView();
      }
    );
  }

  /* ==========================================================================
     SECTION 12: EVENT WIRING & INITIALIZATION
     ========================================================================== */

  function bindEvents() {
    // Sidebar navigation buttons
    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchView(btn.dataset.view);
      });
    });

    // Delegated quick-navigation & demo triggers inside views
    document.body.addEventListener("click", function (event) {
      const navTrigger = event.target.closest("[data-navigate]");
      if (navTrigger) {
        switchView(navTrigger.dataset.navigate);
        return;
      }

      const demoTrigger = event.target.closest('[data-action="load-demo"]');
      if (demoTrigger) {
        handleLoadDemoData();
        return;
      }

      const closeModalBtn = event.target.closest("[data-close-modal]");
      if (closeModalBtn) {
        const modalId = closeModalBtn.dataset.closeModal;
        document.getElementById(modalId).classList.add("hidden");
        return;
      }
    });

    // Mobile sidebar controls
    document.getElementById("sidebar-open-btn").addEventListener("click", openSidebarMobile);
    document.getElementById("sidebar-close-btn").addEventListener("click", closeSidebarMobile);
    document.getElementById("sidebar-backdrop").addEventListener("click", closeSidebarMobile);

    // Confirm modal controls
    document.getElementById("confirm-modal-cancel").addEventListener("click", closeConfirmDialog);
    document.getElementById("confirm-modal-close").addEventListener("click", closeConfirmDialog);
    document.getElementById("confirm-modal-ok").addEventListener("click", function () {
      const cb = confirmCallback;
      closeConfirmDialog();
      if (typeof cb === "function") {
        cb();
      }
    });

    // Close modals on Escape key or clicking backdrop
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeConfirmDialog();
        document.getElementById("student-record-modal").classList.add("hidden");
        closeSidebarMobile();
      }
    });

    document.getElementById("student-record-modal").addEventListener("click", function (event) {
      if (event.target === event.currentTarget) {
        event.currentTarget.classList.add("hidden");
      }
    });
    document.getElementById("confirm-modal").addEventListener("click", function (event) {
      if (event.target === event.currentTarget) {
        closeConfirmDialog();
      }
    });

    // Dashboard subject selector
    document.getElementById("dashboard-subject-select").addEventListener("change", function (event) {
      setSelectedSubjectId(event.target.value);
      renderDashboard();
    });

    // Student Management events
    document.getElementById("student-form").addEventListener("submit", handleStudentFormSubmit);
    document.getElementById("student-cancel-btn").addEventListener("click", resetStudentForm);
    document.getElementById("student-search-input").addEventListener("input", renderStudentsView);

    document.getElementById("students-table-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-student-action]");
      if (!btn) return;
      const action = btn.dataset.studentAction;
      const id = btn.dataset.id;
      if (action === "view") openStudentRecordModal(id);
      if (action === "edit") startEditStudent(id);
      if (action === "delete") confirmDeleteStudent(id);
    });

    // Subject Management events
    document.getElementById("subject-form").addEventListener("submit", handleSubjectFormSubmit);
    document.getElementById("subject-cancel-btn").addEventListener("click", resetSubjectForm);

    document.getElementById("subject-components-list").addEventListener("input", function (event) {
      const idx = Number(event.target.dataset.compIndex);
      if (!Number.isInteger(idx) || !subjectDraftComponents[idx]) return;
      if (event.target.classList.contains("comp-name-input")) {
        subjectDraftComponents[idx].name = event.target.value;
      } else if (event.target.classList.contains("comp-weight-input")) {
        subjectDraftComponents[idx].weight = event.target.value;
        updateSubjectWeightBadge();
      }
    });

    document.getElementById("subject-components-list").addEventListener("click", function (event) {
      const removeBtn = event.target.closest(".btn-remove-comp");
      if (!removeBtn || subjectDraftComponents.length <= 1) return;
      const idx = Number(removeBtn.dataset.compIndex);
      subjectDraftComponents.splice(idx, 1);
      renderSubjectComponentInputs();
    });

    document.getElementById("btn-add-component").addEventListener("click", function () {
      const nextNum = subjectDraftComponents.length + 1;
      subjectDraftComponents.push({
        id: "comp_" + nextNum + "_" + Date.now(),
        name: "Component " + nextNum,
        weight: 0
      });
      renderSubjectComponentInputs();
    });

    document.getElementById("btn-reset-components").addEventListener("click", function () {
      subjectDraftComponents = getDefaultComponents();
      document.getElementById("subject-form-error").classList.add("hidden");
      renderSubjectComponentInputs();
      showToast("Assessment components reset to default (30% / 30% / 40%).", "success");
    });

    document.getElementById("subjects-list-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-subject-action]");
      if (!btn) return;
      const action = btn.dataset.subjectAction;
      const id = btn.dataset.id;
      if (action === "edit") startEditSubject(id);
      if (action === "delete") confirmDeleteSubject(id);
    });

    // Grade Management events
    document.getElementById("grade-subject-select").addEventListener("change", function (event) {
      setSelectedSubjectId(event.target.value);
      const studentId = document.getElementById("grade-student-select").value;
      renderGradeScoreInputs(event.target.value, studentId);
      renderGradebookTable(event.target.value);
    });

    document.getElementById("grade-student-select").addEventListener("change", function (event) {
      const subjectId = document.getElementById("grade-subject-select").value;
      renderGradeScoreInputs(subjectId, event.target.value);
    });

    document.getElementById("grade-score-inputs").addEventListener("input", updateGradeLivePreview);
    document.getElementById("grade-form").addEventListener("submit", handleGradeFormSubmit);

    document.getElementById("grade-clear-btn").addEventListener("click", function () {
      document.querySelectorAll(".grade-score-field").forEach(function (inp) {
        inp.value = "";
        inp.classList.remove("input-error");
      });
      document.getElementById("grade-form-error").classList.add("hidden");
      updateGradeLivePreview();
    });

    document.getElementById("gradebook-table-wrap").addEventListener("click", function (event) {
      const btn = event.target.closest("[data-grade-action]");
      if (!btn) return;
      const action = btn.dataset.gradeAction;
      const studentId = btn.dataset.studentId;
      if (action === "edit") {
        const subjectId = document.getElementById("grade-subject-select").value;
        document.getElementById("grade-student-select").value = studentId;
        renderGradeScoreInputs(subjectId, studentId);
        document.getElementById("grade-form").scrollIntoView({ behavior: "smooth", block: "nearest" });
      } else if (action === "delete") {
        confirmDeleteGrade(studentId, btn.dataset.subjectId);
      }
    });

    // Performance Analysis events
    document.getElementById("analysis-subject-select").addEventListener("change", function (event) {
      setSelectedSubjectId(event.target.value);
      renderAnalysisView();
    });

    // Linear Algebra events
    document.getElementById("linalg-subject-select").addEventListener("change", function (event) {
      setSelectedSubjectId(event.target.value);
      renderLinalgView();
    });

    document.getElementById("linalg-student-select").addEventListener("change", function (event) {
      state.settings.selectedLinalgStudentId = event.target.value;
      saveData();
      renderLinalgView();
    });

    // Settings events
    document.getElementById("btn-reset-data").addEventListener("click", handleResetAllData);
  }

  function init() {
    state = loadData();
    resetStudentForm();
    resetSubjectForm();
    bindEvents();
    renderActiveView();
  }

  document.addEventListener("DOMContentLoaded", init);
})(typeof window !== "undefined" ? window : globalThis);
