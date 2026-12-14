/**
 * ============================================================================
 * Browser LocalStorage Data Store (window.SAPA_API)
 * ============================================================================
 * Pure frontend storage adapter using window.localStorage.
 * Works directly on static hosting (GitHub Pages) and local file:// opening
 * with zero backend server, zero database credentials, and zero authentication.
 *
 * Note: LocalStorage data is stored locally in this browser only and does not
 * synchronize across different devices or browsers.
 */

(function (globalScope) {
  "use strict";

  const STORAGE_KEY = "sapa_local_store_v1";
  const MAX_ACTIVITIES = 25;

  function getLA() {
    return globalScope.LinearAlgebra;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createEmptyProfessorWorkspace() {
    return {
      students: [],
      subjects: [],
      grades: [],
      assessments: [],
      activities: []
    };
  }

  function createDefaultStore() {
    const now = new Date().toISOString();
    const LA = getLA();
    const defaultScale = LA && LA.GRADE_SCALE_PRESETS ? clone(LA.GRADE_SCALE_PRESETS.ph_1_5) : {};

    return {
      version: 2,
      nextId: 0,
      profiles: {
        student: {
          id: 1,
          role: "student",
          fullName: "Student",
          email: "",
          studentCode: "",
          sectionOrDept: ""
        },
        professor: {
          id: 2,
          role: "professor",
          fullName: "Professor",
          email: "",
          studentCode: "",
          sectionOrDept: ""
        }
      },
      studentWorkspace: {
        subjects: [],
        assessments: [],
        gwaSettings: {
          calcMethod: "weighted",
          scalePreset: "ph_1_5",
          scaleConfig: defaultScale,
          manualEntries: [],
          updatedAt: now
        }
      },
      professorWorkspace: createEmptyProfessorWorkspace()
    };
  }

  function stripLegacyV1DemoRecords(store) {
    const stuWs = store.studentWorkspace;
    stuWs.subjects = (stuWs.subjects || []).filter(function (s) {
      return Number(s.id) >= 100;
    });
    const validStuSubIds = {};
    stuWs.subjects.forEach(function (s) { validStuSubIds[String(s.id)] = true; });
    stuWs.assessments = (stuWs.assessments || []).filter(function (a) {
      return Number(a.id) >= 100 && validStuSubIds[String(a.subjectId)];
    });

    const profWs = store.professorWorkspace;
    profWs.students = (profWs.students || []).filter(function (s) {
      return Number(s.id) >= 100;
    });
    profWs.subjects = (profWs.subjects || []).filter(function (s) {
      return Number(s.id) >= 100;
    });
    const validProfStuIds = {};
    profWs.students.forEach(function (s) { validProfStuIds[String(s.id)] = true; });
    const validProfSubIds = {};
    profWs.subjects.forEach(function (s) { validProfSubIds[String(s.id)] = true; });

    profWs.grades = (profWs.grades || []).filter(function (g) {
      return Number(g.id) >= 100 && validProfStuIds[String(g.studentId)] && validProfSubIds[String(g.subjectId)];
    });
    profWs.assessments = (profWs.assessments || []).filter(function (a) {
      return Number(a.id) >= 100 && validProfStuIds[String(a.studentId)] && validProfSubIds[String(a.subjectId)];
    });
    profWs.activities = (profWs.activities || []).filter(function (act) {
      return String(act && act.action || "").indexOf("Initialized demonstration records") !== 0;
    });

    if (
      store.profiles.student &&
      store.profiles.student.fullName === "Alex Rivera" &&
      store.profiles.student.email === "alex.rivera@student.edu"
    ) {
      store.profiles.student.fullName = "Student";
      store.profiles.student.email = "";
      store.profiles.student.studentCode = "";
      store.profiles.student.sectionOrDept = "";
    }
    if (
      store.profiles.professor &&
      store.profiles.professor.fullName === "Prof. Elena Reyes" &&
      store.profiles.professor.email === "professor@demo.edu"
    ) {
      store.profiles.professor.fullName = "Professor";
      store.profiles.professor.email = "";
      store.profiles.professor.studentCode = "";
      store.profiles.professor.sectionOrDept = "";
    }

    store.version = 2;
    return store;
  }

  function loadStore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const fresh = createDefaultStore();
        saveStore(fresh);
        return fresh;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.studentWorkspace || !parsed.professorWorkspace || !parsed.profiles) {
        const fresh = createDefaultStore();
        saveStore(fresh);
        return fresh;
      }
      if (!parsed.version || Number(parsed.version) < 2) {
        stripLegacyV1DemoRecords(parsed);
        saveStore(parsed);
      }
      return parsed;
    } catch (_) {
      return createDefaultStore();
    }
  }

  function saveStore(store) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (err) {
      console.error("LocalStorage save error:", err);
      throw new Error("Unable to save data to browser LocalStorage.");
    }
  }

  function nextId(store) {
    store.nextId = (Number(store.nextId) || 0) + 1;
    return store.nextId;
  }

  function generateNextStudentCode(store) {
    let maxNum = 0;
    (store.professorWorkspace.students || []).forEach(function (s) {
      const m = /^STU-(\d+)$/i.exec(String(s.studentCode || ""));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return "STU-" + String(maxNum + 1).padStart(3, "0");
  }

  function generateNextSubjectCodeId(store) {
    let maxNum = 0;
    (store.professorWorkspace.subjects || []).forEach(function (s) {
      const m = /^SUB-(\d+)$/i.exec(String(s.subjectCodeId || ""));
      if (m) maxNum = Math.max(maxNum, Number(m[1]));
    });
    return "SUB-" + String(maxNum + 1).padStart(3, "0");
  }

  function logProfessorActivity(store, message) {
    store.professorWorkspace.activities = store.professorWorkspace.activities || [];
    store.professorWorkspace.activities.unshift({
      action: message,
      timestamp: new Date().toISOString()
    });
    if (store.professorWorkspace.activities.length > MAX_ACTIVITIES) {
      store.professorWorkspace.activities = store.professorWorkspace.activities.slice(0, MAX_ACTIVITIES);
    }
  }

  function syncLinkedRosterFlags(store) {
    const stuProfile = store.profiles.student;
    const targetCode = String(stuProfile.studentCode || "").trim().toUpperCase();
    const targetEmail = String(stuProfile.email || "").trim().toLowerCase();
    (store.professorWorkspace.students || []).forEach(function (rs) {
      const codeMatch = targetCode && String(rs.studentCode || "").trim().toUpperCase() === targetCode;
      const emailMatch = targetEmail && String(rs.email || "").trim().toLowerCase() === targetEmail;
      rs.linkedUserId = codeMatch || emailMatch ? stuProfile.id : null;
    });
  }

  function buildStudentBootstrap(store) {
    syncLinkedRosterFlags(store);
    const stuProfile = store.profiles.student;
    const profWs = store.professorWorkspace;
    const matchingRosterIds = {};

    (profWs.students || []).forEach(function (rs) {
      if (rs.linkedUserId === stuProfile.id) {
        matchingRosterIds[String(rs.id)] = rs;
      }
    });

    const subjectById = {};
    (profWs.subjects || []).forEach(function (sub) {
      subjectById[String(sub.id)] = sub;
    });

    const officialGrades = (profWs.grades || [])
      .filter(function (g) {
        return g.isOfficial && matchingRosterIds[String(g.studentId)] && subjectById[String(g.subjectId)];
      })
      .map(function (g) {
        const sub = subjectById[String(g.subjectId)];
        const rs = matchingRosterIds[String(g.studentId)];
        const finalPct =
          g.officialGradeOverride !== null && g.officialGradeOverride !== undefined
            ? Number(g.officialGradeOverride)
            : g.computedPercentage !== null && g.computedPercentage !== undefined
            ? Number(g.computedPercentage)
            : null;
        return {
          id: g.id,
          classSubjectId: sub.id,
          subjectCode: sub.code,
          subjectName: sub.name,
          units: Number(sub.units || 3),
          academicPeriod: sub.academicPeriod || "",
          studentCode: rs.studentCode,
          professorName: store.profiles.professor.fullName || "Course Professor",
          components: clone(sub.components || []),
          componentScores: clone(g.scores || {}),
          computedPercentage: g.computedPercentage,
          officialGradeOverride: g.officialGradeOverride,
          officialPercentage: finalPct,
          remarks: g.remarks || "",
          updatedAt: g.updatedAt
        };
      });

    const assessmentsSorted = (store.studentWorkspace.assessments || [])
      .slice()
      .sort(function (a, b) {
        const cmp = String(b.assessmentDate || "").localeCompare(String(a.assessmentDate || ""));
        return cmp !== 0 ? cmp : Number(b.id) - Number(a.id);
      });

    return clone({
      subjects: store.studentWorkspace.subjects || [],
      assessments: assessmentsSorted,
      gwaSettings: store.studentWorkspace.gwaSettings,
      officialGrades: officialGrades
    });
  }

  function buildProfessorBootstrap(store) {
    syncLinkedRosterFlags(store);
    const profWs = store.professorWorkspace;
    const studentsSorted = (profWs.students || [])
      .slice()
      .sort(function (a, b) { return String(a.studentCode).localeCompare(String(b.studentCode)); });
    const assessmentsSorted = (profWs.assessments || [])
      .slice()
      .sort(function (a, b) { return String(b.assessmentDate || "").localeCompare(String(a.assessmentDate || "")); });

    return clone({
      students: studentsSorted,
      subjects: profWs.subjects || [],
      grades: profWs.grades || [],
      assessments: assessmentsSorted,
      activities: profWs.activities || [],
      nextStudentCode: generateNextStudentCode(store)
    });
  }

  function recomputeComponentFromProfAssessments(store, subjectId, studentId, componentKey) {
    const LA = getLA();
    const profWs = store.professorWorkspace;
    const items = (profWs.assessments || []).filter(function (a) {
      return Number(a.subjectId) === Number(subjectId) &&
        Number(a.studentId) === Number(studentId) &&
        a.componentKey === componentKey;
    });
    if (items.length === 0) return;

    const totalObtained = items.reduce(function (acc, it) { return acc + Number(it.scoreObtained); }, 0);
    const totalMax = items.reduce(function (acc, it) { return acc + Number(it.maxScore); }, 0);
    if (totalMax <= 0) return;

    const pct = Number(((totalObtained / totalMax) * 100).toFixed(4));
    const subject = (profWs.subjects || []).find(function (s) { return Number(s.id) === Number(subjectId); });
    if (!subject) return;

    let gradeRec = (profWs.grades || []).find(function (g) {
      return Number(g.subjectId) === Number(subjectId) && Number(g.studentId) === Number(studentId);
    });
    if (!gradeRec) {
      gradeRec = {
        id: nextId(store),
        subjectId: Number(subjectId),
        studentId: Number(studentId),
        scores: {},
        computedPercentage: null,
        officialGradeOverride: null,
        isOfficial: true,
        remarks: "",
        updatedAt: new Date().toISOString()
      };
      profWs.grades.push(gradeRec);
    }

    gradeRec.scores[componentKey] = pct;
    const rawScores = subject.components.map(function (c) { return gradeRec.scores[c.id]; });
    const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
    gradeRec.computedPercentage = LA.calculateWeightedGrade(rawScores, weightsDec);
    gradeRec.updatedAt = new Date().toISOString();
  }

  /* --------------------------------------------------------------------------
     PUBLIC LOCALSTORAGE API (MATCHING EXISTING CONTROLLER CONTRACT)
     -------------------------------------------------------------------------- */

  const SAPA_API = {
    getProfileForRole(role) {
      const store = loadStore();
      return clone(role === "professor" ? store.profiles.professor : store.profiles.student);
    },

    async updateProfile(role, payload) {
      const store = loadStore();
      const target = role === "professor" ? store.profiles.professor : store.profiles.student;
      const fullName = String(payload.fullName || "").trim();
      if (!fullName) throw new Error("Full name is required.");

      target.fullName = fullName;
      target.sectionOrDept = String(payload.sectionOrDept || "").trim();
      if (payload.email !== undefined) {
        target.email = String(payload.email || "").trim().toLowerCase();
      }
      if (role === "student" && payload.studentCode !== undefined) {
        target.studentCode = String(payload.studentCode || "").trim().toUpperCase();
      }
      syncLinkedRosterFlags(store);
      saveStore(store);
      return { user: clone(target) };
    },

    /* ---------------- STUDENT OPERATIONS ---------------- */
    async getStudentBootstrap() {
      const store = loadStore();
      return buildStudentBootstrap(store);
    },

    async createStudentSubject(payload) {
      const store = loadStore();
      const LA = getLA();
      const code = String(payload.code || "").trim();
      const name = String(payload.name || "").trim();
      const units = Number(payload.units);
      if (!code || !name) throw new Error("Subject code and name are required.");
      if (!Number.isFinite(units) || units <= 0 || units > 30) throw new Error("Credit units must be greater than 0.");

      const cats = Array.isArray(payload.categories) && payload.categories.length > 0
        ? payload.categories
        : [
            { name: "Quizzes", weight: 30 },
            { name: "Examinations", weight: 30 },
            { name: "Projects", weight: 40 }
          ];
      const wCheck = LA.validateWeights(cats.map(function (c) { return Number(c.weight); }));
      if (!wCheck.valid) throw new Error(wCheck.error);

      const newSub = {
        id: nextId(store),
        code: code,
        name: name,
        units: units,
        academicPeriod: String(payload.academicPeriod || "1st Semester 2026-2027").trim(),
        createdAt: new Date().toISOString(),
        categories: cats.map(function (c) {
          return { id: nextId(store), name: String(c.name).trim(), weight: Number(c.weight) };
        })
      };
      store.studentWorkspace.subjects.push(newSub);
      saveStore(store);
      return { id: newSub.id, data: buildStudentBootstrap(store) };
    },

    async updateStudentSubject(id, payload) {
      const store = loadStore();
      const LA = getLA();
      const sub = (store.studentWorkspace.subjects || []).find(function (s) { return Number(s.id) === Number(id); });
      if (!sub) throw new Error("Subject not found.");

      const code = String(payload.code || "").trim();
      const name = String(payload.name || "").trim();
      const units = Number(payload.units);
      if (!code || !name) throw new Error("Subject code and name are required.");
      if (!Number.isFinite(units) || units <= 0 || units > 30) throw new Error("Credit units must be greater than 0.");

      if (Array.isArray(payload.categories)) {
        const wCheck = LA.validateWeights(payload.categories.map(function (c) { return Number(c.weight); }));
        if (!wCheck.valid) throw new Error(wCheck.error);
        sub.categories = payload.categories.map(function (c) {
          return { id: c.id || nextId(store), name: String(c.name).trim(), weight: Number(c.weight) };
        });
      }

      sub.code = code;
      sub.name = name;
      sub.units = units;
      sub.academicPeriod = String(payload.academicPeriod || sub.academicPeriod).trim();
      saveStore(store);
      return { data: buildStudentBootstrap(store) };
    },

    async deleteStudentSubject(id) {
      const store = loadStore();
      store.studentWorkspace.subjects = (store.studentWorkspace.subjects || []).filter(function (s) {
        return Number(s.id) !== Number(id);
      });
      store.studentWorkspace.assessments = (store.studentWorkspace.assessments || []).filter(function (a) {
        return Number(a.subjectId) !== Number(id);
      });
      saveStore(store);
      return { data: buildStudentBootstrap(store) };
    },

    async createStudentAssessment(payload) {
      const store = loadStore();
      const LA = getLA();
      const subjectId = Number(payload.subjectId);
      const title = String(payload.title || "").trim();
      const categoryName = String(payload.categoryName || "").trim();
      const scoreObtained = Number(payload.scoreObtained);
      const maxScore = Number(payload.maxScore);
      const optionalWeight =
        payload.optionalWeight === "" || payload.optionalWeight === null || payload.optionalWeight === undefined
          ? null
          : Number(payload.optionalWeight);

      if (!title || !categoryName) throw new Error("Assessment name and category are required.");
      if (LA.calculateAssessmentPercentage(scoreObtained, maxScore) === null) {
        throw new Error(`Score obtained must be between 0 and ${maxScore}.`);
      }

      const item = {
        id: nextId(store),
        subjectId: subjectId,
        title: title,
        categoryName: categoryName,
        scoreObtained: scoreObtained,
        maxScore: maxScore,
        assessmentDate: String(payload.assessmentDate || new Date().toISOString().slice(0, 10)).trim(),
        optionalWeight: optionalWeight,
        createdAt: new Date().toISOString()
      };
      store.studentWorkspace.assessments.push(item);
      saveStore(store);
      return { id: item.id, data: buildStudentBootstrap(store) };
    },

    async updateStudentAssessment(id, payload) {
      const store = loadStore();
      const LA = getLA();
      const item = (store.studentWorkspace.assessments || []).find(function (a) { return Number(a.id) === Number(id); });
      if (!item) throw new Error("Assessment not found.");

      const title = String(payload.title || "").trim();
      const categoryName = String(payload.categoryName || "").trim();
      const scoreObtained = Number(payload.scoreObtained);
      const maxScore = Number(payload.maxScore);
      const optionalWeight =
        payload.optionalWeight === "" || payload.optionalWeight === null || payload.optionalWeight === undefined
          ? null
          : Number(payload.optionalWeight);

      if (!title || !categoryName) throw new Error("Assessment name and category are required.");
      if (LA.calculateAssessmentPercentage(scoreObtained, maxScore) === null) {
        throw new Error(`Score obtained must be between 0 and ${maxScore}.`);
      }

      item.subjectId = Number(payload.subjectId || item.subjectId);
      item.title = title;
      item.categoryName = categoryName;
      item.scoreObtained = scoreObtained;
      item.maxScore = maxScore;
      item.assessmentDate = String(payload.assessmentDate || item.assessmentDate).trim();
      item.optionalWeight = optionalWeight;
      saveStore(store);
      return { data: buildStudentBootstrap(store) };
    },

    async deleteStudentAssessment(id) {
      const store = loadStore();
      store.studentWorkspace.assessments = (store.studentWorkspace.assessments || []).filter(function (a) {
        return Number(a.id) !== Number(id);
      });
      saveStore(store);
      return { data: buildStudentBootstrap(store) };
    },

    async saveStudentGwaSettings(payload) {
      const store = loadStore();
      const current = store.studentWorkspace.gwaSettings || {};
      store.studentWorkspace.gwaSettings = {
        calcMethod: payload.calcMethod === "simple" ? "simple" : "weighted",
        scalePreset: String(payload.scalePreset || current.scalePreset || "ph_1_5"),
        scaleConfig: payload.scaleConfig ? clone(payload.scaleConfig) : current.scaleConfig,
        manualEntries: Array.isArray(payload.manualEntries) ? clone(payload.manualEntries) : current.manualEntries || [],
        updatedAt: new Date().toISOString()
      };
      saveStore(store);
      return { data: buildStudentBootstrap(store) };
    },

    /* ---------------- PROFESSOR OPERATIONS ---------------- */
    async getProfessorBootstrap() {
      const store = loadStore();
      return buildProfessorBootstrap(store);
    },

    async createProfessorStudent(payload) {
      const store = loadStore();
      const name = String(payload.name || "").trim();
      if (!name) throw new Error("Student name is required.");

      const studentCode = String(payload.studentCode || "").trim().toUpperCase() || generateNextStudentCode(store);
      const dup = (store.professorWorkspace.students || []).some(function (s) {
        return String(s.studentCode).toUpperCase() === studentCode;
      });
      if (dup) throw new Error(`Student ID "${studentCode}" already exists.`);

      const newStudent = {
        id: nextId(store),
        studentCode: studentCode,
        linkedUserId: null,
        name: name,
        email: String(payload.email || "").trim().toLowerCase(),
        section: String(payload.section || "").trim(),
        academicPeriod: String(payload.academicPeriod || "1st Semester 2026-2027").trim(),
        createdAt: new Date().toISOString()
      };
      store.professorWorkspace.students.push(newStudent);
      syncLinkedRosterFlags(store);
      logProfessorActivity(store, `Added student: ${name} (${studentCode})`);
      saveStore(store);
      return { id: newStudent.id, data: buildProfessorBootstrap(store) };
    },

    async updateProfessorStudent(id, payload) {
      const store = loadStore();
      const stu = (store.professorWorkspace.students || []).find(function (s) { return Number(s.id) === Number(id); });
      if (!stu) throw new Error("Student record not found.");

      const name = String(payload.name || "").trim();
      if (!name) throw new Error("Student name is required.");

      stu.name = name;
      stu.email = String(payload.email || "").trim().toLowerCase();
      stu.section = String(payload.section || "").trim();
      stu.academicPeriod = String(payload.academicPeriod || stu.academicPeriod).trim();
      syncLinkedRosterFlags(store);
      logProfessorActivity(store, `Updated student profile: ${name} (${stu.studentCode})`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async deleteProfessorStudent(id) {
      const store = loadStore();
      const stu = (store.professorWorkspace.students || []).find(function (s) { return Number(s.id) === Number(id); });
      store.professorWorkspace.students = (store.professorWorkspace.students || []).filter(function (s) {
        return Number(s.id) !== Number(id);
      });
      store.professorWorkspace.grades = (store.professorWorkspace.grades || []).filter(function (g) {
        return Number(g.studentId) !== Number(id);
      });
      store.professorWorkspace.assessments = (store.professorWorkspace.assessments || []).filter(function (a) {
        return Number(a.studentId) !== Number(id);
      });
      if (stu) logProfessorActivity(store, `Deleted student: ${stu.name} (${stu.studentCode})`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async createProfessorSubject(payload) {
      const store = loadStore();
      const LA = getLA();
      const code = String(payload.code || "").trim();
      const name = String(payload.name || "").trim();
      const units = Number(payload.units || 3);
      const components = Array.isArray(payload.components) ? payload.components : [];
      if (!code || !name) throw new Error("Subject code and name are required.");

      const wCheck = LA.validateWeights(components.map(function (c) { return Number(c.weight); }));
      if (!wCheck.valid) throw new Error(wCheck.error);

      const newSub = {
        id: nextId(store),
        subjectCodeId: generateNextSubjectCodeId(store),
        code: code,
        name: name,
        units: units,
        academicPeriod: String(payload.academicPeriod || "1st Semester 2026-2027").trim(),
        createdAt: new Date().toISOString(),
        components: components.map(function (c, idx) {
          return { id: c.id || `comp_${idx + 1}`, name: String(c.name).trim(), weight: Number(c.weight) };
        })
      };
      store.professorWorkspace.subjects.push(newSub);
      logProfessorActivity(store, `Added subject ${code} — ${name}`);
      saveStore(store);
      return { id: newSub.id, data: buildProfessorBootstrap(store) };
    },

    async updateProfessorSubject(id, payload) {
      const store = loadStore();
      const LA = getLA();
      const sub = (store.professorWorkspace.subjects || []).find(function (s) { return Number(s.id) === Number(id); });
      if (!sub) throw new Error("Subject not found.");

      const code = String(payload.code || "").trim();
      const name = String(payload.name || "").trim();
      const units = Number(payload.units || sub.units || 3);
      const components = Array.isArray(payload.components) ? payload.components : [];
      if (!code || !name) throw new Error("Subject code and name are required.");

      const wCheck = LA.validateWeights(components.map(function (c) { return Number(c.weight); }));
      if (!wCheck.valid) throw new Error(wCheck.error);

      sub.code = code;
      sub.name = name;
      sub.units = units;
      sub.academicPeriod = String(payload.academicPeriod || sub.academicPeriod).trim();
      sub.components = components.map(function (c, idx) {
        return { id: c.id || `comp_${idx + 1}`, name: String(c.name).trim(), weight: Number(c.weight) };
      });

      const weightsDec = LA.percentagesToDecimals(sub.components.map(function (c) { return c.weight; }));
      (store.professorWorkspace.grades || []).forEach(function (g) {
        if (Number(g.subjectId) === Number(id)) {
          const rawScores = sub.components.map(function (c) { return g.scores ? g.scores[c.id] : null; });
          g.computedPercentage = LA.calculateWeightedGrade(rawScores, weightsDec);
        }
      });

      logProfessorActivity(store, `Updated subject ${code} — ${name}`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async deleteProfessorSubject(id) {
      const store = loadStore();
      const sub = (store.professorWorkspace.subjects || []).find(function (s) { return Number(s.id) === Number(id); });
      store.professorWorkspace.subjects = (store.professorWorkspace.subjects || []).filter(function (s) {
        return Number(s.id) !== Number(id);
      });
      store.professorWorkspace.grades = (store.professorWorkspace.grades || []).filter(function (g) {
        return Number(g.subjectId) !== Number(id);
      });
      store.professorWorkspace.assessments = (store.professorWorkspace.assessments || []).filter(function (a) {
        return Number(a.subjectId) !== Number(id);
      });
      if (sub) logProfessorActivity(store, `Deleted subject ${sub.code} — ${sub.name}`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async saveProfessorGrade(payload) {
      const store = loadStore();
      const LA = getLA();
      const subjectId = Number(payload.subjectId);
      const studentId = Number(payload.studentId);
      const subject = (store.professorWorkspace.subjects || []).find(function (s) { return Number(s.id) === subjectId; });
      const student = (store.professorWorkspace.students || []).find(function (s) { return Number(s.id) === studentId; });
      if (!subject || !student) throw new Error("Selected subject or student not found.");

      const cleanedScores = {};
      const rawValues = [];
      let hasAny = false;
      subject.components.forEach(function (comp) {
        const val = payload.scores ? payload.scores[comp.id] : null;
        if (val === null || val === undefined || String(val).trim() === "") {
          cleanedScores[comp.id] = null;
          rawValues.push(null);
        } else {
          const num = Number(val);
          if (!Number.isFinite(num) || num < 0 || num > 100) {
            throw new Error(`Score for "${comp.name}" must be between 0 and 100.`);
          }
          cleanedScores[comp.id] = num;
          rawValues.push(num);
          hasAny = true;
        }
      });

      const override =
        payload.officialGradeOverride === "" || payload.officialGradeOverride === null || payload.officialGradeOverride === undefined
          ? null
          : Number(payload.officialGradeOverride);
      if (override !== null && (!Number.isFinite(override) || override < 0 || override > 100)) {
        throw new Error("Official grade override must be between 0 and 100.");
      }
      if (!hasAny && override === null) {
        throw new Error("Enter at least one component score or official grade override.");
      }

      const weightsDec = LA.percentagesToDecimals(subject.components.map(function (c) { return c.weight; }));
      const computedPct = LA.calculateWeightedGrade(rawValues, weightsDec);
      const isOfficial = payload.isOfficial !== false;
      const remarks = String(payload.remarks || "").trim();
      const now = new Date().toISOString();

      let existing = (store.professorWorkspace.grades || []).find(function (g) {
        return Number(g.subjectId) === subjectId && Number(g.studentId) === studentId;
      });
      if (existing) {
        existing.scores = cleanedScores;
        existing.computedPercentage = computedPct;
        existing.officialGradeOverride = override;
        existing.isOfficial = isOfficial;
        existing.remarks = remarks;
        existing.updatedAt = now;
      } else {
        store.professorWorkspace.grades.push({
          id: nextId(store),
          subjectId: subjectId,
          studentId: studentId,
          scores: cleanedScores,
          computedPercentage: computedPct,
          officialGradeOverride: override,
          isOfficial: isOfficial,
          remarks: remarks,
          updatedAt: now
        });
      }

      const effective = override !== null ? override : computedPct;
      logProfessorActivity(
        store,
        `${isOfficial ? "Published official" : "Saved draft"} ${subject.code} grade for ${student.name} — ${effective !== null ? effective.toFixed(2) + "%" : "Incomplete"}`
      );
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async deleteProfessorGrade(subjectId, studentId) {
      const store = loadStore();
      store.professorWorkspace.grades = (store.professorWorkspace.grades || []).filter(function (g) {
        return !(Number(g.subjectId) === Number(subjectId) && Number(g.studentId) === Number(studentId));
      });
      logProfessorActivity(store, `Removed grade record (Subject #${subjectId}, Student #${studentId})`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async createProfessorAssessment(payload) {
      const store = loadStore();
      const LA = getLA();
      const subjectId = Number(payload.subjectId);
      const studentId = Number(payload.studentId);
      const title = String(payload.title || "").trim();
      const componentKey = String(payload.componentKey || "").trim();
      const scoreObtained = Number(payload.scoreObtained);
      const maxScore = Number(payload.maxScore);
      if (!title || !componentKey || LA.calculateAssessmentPercentage(scoreObtained, maxScore) === null) {
        throw new Error("Enter a valid assessment title and score.");
      }

      store.professorWorkspace.assessments.push({
        id: nextId(store),
        subjectId: subjectId,
        studentId: studentId,
        componentKey: componentKey,
        title: title,
        scoreObtained: scoreObtained,
        maxScore: maxScore,
        assessmentDate: String(payload.assessmentDate || new Date().toISOString().slice(0, 10)).trim(),
        createdAt: new Date().toISOString()
      });

      recomputeComponentFromProfAssessments(store, subjectId, studentId, componentKey);
      logProfessorActivity(store, `Added assessment "${title}" (${scoreObtained}/${maxScore})`);
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    },

    async deleteProfessorAssessment(id) {
      const store = loadStore();
      const existing = (store.professorWorkspace.assessments || []).find(function (a) { return Number(a.id) === Number(id); });
      store.professorWorkspace.assessments = (store.professorWorkspace.assessments || []).filter(function (a) {
        return Number(a.id) !== Number(id);
      });
      if (existing) {
        recomputeComponentFromProfAssessments(store, existing.subjectId, existing.studentId, existing.componentKey);
        logProfessorActivity(store, `Deleted professor assessment "${existing.title}"`);
      }
      saveStore(store);
      return { data: buildProfessorBootstrap(store) };
    }
  };

  globalScope.SAPA_API = SAPA_API;
})(typeof window !== "undefined" ? window : globalThis);
