/**
 * ============================================================================
 * Academic Mathematics & Linear Algebra Calculation Engine
 * ============================================================================
 * Preserves all existing pure Linear Algebra operations (dot product,
 * matrix-vector multiplication, column averages, score & weight validation)
 * and extends them with student assessment aggregation, configurable grade
 * conversion scales, GWA computation, and class performance statistics.
 */

(function (globalScope) {
  "use strict";

  const WEIGHT_TOLERANCE = 1e-6;

  /* --------------------------------------------------------------------------
     CORE LINEAR ALGEBRA & WEIGHTED GRADE FUNCTIONS (PRESERVED)
     -------------------------------------------------------------------------- */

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

    return { valid: true, total: total, error: null };
  }

  function percentagesToDecimals(weightsPercent) {
    if (!Array.isArray(weightsPercent)) return [];
    return weightsPercent.map(function (w) {
      return Number(w) / 100;
    });
  }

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

  function calculateWeightedGrade(scores, weights) {
    const scoreCheck = validateScores(scores);
    if (!scoreCheck.valid || !scoreCheck.isComplete) return null;
    if (!Array.isArray(weights) || weights.length !== scoreCheck.numericScores.length) return null;

    const decimalSum = weights.reduce(function (acc, w) {
      return acc + Number(w);
    }, 0);
    if (Math.abs(decimalSum - 1) > WEIGHT_TOLERANCE) return null;

    return calculateDotProduct(scoreCheck.numericScores, weights);
  }

  function multiplyMatrixVector(matrix, vector) {
    if (!Array.isArray(matrix) || matrix.length === 0) return [];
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

  function calculateColumnAverages(matrix) {
    if (!Array.isArray(matrix) || matrix.length === 0) return [];
    const rowCount = matrix.length;
    const colCount = Array.isArray(matrix[0]) ? matrix[0].length : 0;
    if (colCount === 0) return [];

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
      studentMap[String(s.id)] = s;
    });

    const subjectGrades = grades.filter(function (g) {
      return String(g.subjectId) === String(subject.id) && studentMap[String(g.studentId)];
    });

    const matrix = [];
    const completeRecords = [];
    const incompleteRecords = [];

    subjectGrades.forEach(function (gradeRec) {
      const student = studentMap[String(gradeRec.studentId)];
      const rawScores = subject.components.map(function (comp) {
        const val = gradeRec.scores ? gradeRec.scores[comp.id] : null;
        return val === undefined ? null : val;
      });

      const validation = validateScores(rawScores);
      const hasOverride =
        gradeRec.officialGradeOverride !== null &&
        gradeRec.officialGradeOverride !== undefined &&
        Number.isFinite(Number(gradeRec.officialGradeOverride));

      if (validation.valid && validation.isComplete) {
        matrix.push(validation.numericScores);
        completeRecords.push({
          student: student,
          gradeRecord: gradeRec,
          scores: validation.numericScores,
          weightedGrade: null,
          hasOverride: hasOverride,
          overrideValue: hasOverride ? Number(gradeRec.officialGradeOverride) : null
        });
      } else {
        incompleteRecords.push({
          student: student,
          gradeRecord: gradeRec,
          scores: validation.valid ? validation.numericScores : rawScores,
          missingComponents: subject.components
            .filter(function (_c, idx) {
              return validation.missingIndices.indexOf(idx) !== -1;
            })
            .map(function (c) {
              return c.name;
            })
        });
      }
    });

    const gradeVector = multiplyMatrixVector(matrix, weightVector);
    const columnAverages = calculateColumnAverages(matrix);

    let classAverage = null;
    let highest = null;
    let lowest = null;

    if (gradeVector.length > 0) {
      let gradeSum = 0;
      for (let i = 0; i < completeRecords.length; i++) {
        const effectiveGrade = completeRecords[i].hasOverride
          ? completeRecords[i].overrideValue
          : gradeVector[i];
        completeRecords[i].computedGrade = gradeVector[i];
        completeRecords[i].weightedGrade = effectiveGrade;
        gradeSum += effectiveGrade;

        if (!highest || effectiveGrade > highest.weightedGrade) {
          highest = completeRecords[i];
        }
        if (!lowest || effectiveGrade < lowest.weightedGrade) {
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

  /* --------------------------------------------------------------------------
     STUDENT ASSESSMENT, CONFIGURABLE GRADE SCALE & GWA CALCULATIONS
     -------------------------------------------------------------------------- */

  const STANDARD_ASSESSMENT_CATEGORIES = [
    "Quizzes",
    "Activities",
    "Seatworks",
    "Assignments",
    "Projects",
    "Laboratory Activities",
    "Examinations"
  ];

  const GRADE_SCALE_PRESETS = {
    ph_1_5: {
      preset: "ph_1_5",
      name: "1.00 – 5.00 University Scale (Editable)",
      direction: "lower_better",
      passingGradePoint: 3.0,
      tiers: [
        { minPct: 96, gradePoint: 1.0, standing: "Excellent / President's Lister" },
        { minPct: 93, gradePoint: 1.25, standing: "Superior / Dean's Lister" },
        { minPct: 90, gradePoint: 1.5, standing: "Very Good / Dean's Lister" },
        { minPct: 87, gradePoint: 1.75, standing: "Good Standing" },
        { minPct: 84, gradePoint: 2.0, standing: "Satisfactory" },
        { minPct: 81, gradePoint: 2.25, standing: "Satisfactory" },
        { minPct: 78, gradePoint: 2.5, standing: "Fair" },
        { minPct: 76, gradePoint: 2.75, standing: "Passing" },
        { minPct: 75, gradePoint: 3.0, standing: "Passing" },
        { minPct: 0, gradePoint: 5.0, standing: "Needs Academic Support" }
      ]
    },
    gpa_4: {
      preset: "gpa_4",
      name: "4.00 – 0.00 GPA Scale (Editable)",
      direction: "higher_better",
      passingGradePoint: 2.0,
      tiers: [
        { minPct: 93, gradePoint: 4.0, standing: "High Honors (A)" },
        { minPct: 90, gradePoint: 3.7, standing: "Honors (A-)" },
        { minPct: 87, gradePoint: 3.3, standing: "Very Good (B+)" },
        { minPct: 83, gradePoint: 3.0, standing: "Good Standing (B)" },
        { minPct: 80, gradePoint: 2.7, standing: "Satisfactory (B-)" },
        { minPct: 77, gradePoint: 2.3, standing: "Fair (C+)" },
        { minPct: 73, gradePoint: 2.0, standing: "Passing (C)" },
        { minPct: 70, gradePoint: 1.7, standing: "Marginal (C-)" },
        { minPct: 60, gradePoint: 1.0, standing: "Low Passing (D)" },
        { minPct: 0, gradePoint: 0.0, standing: "Needs Academic Support (F)" }
      ]
    },
    pct_100: {
      preset: "pct_100",
      name: "Percentage Scale 0–100% (Direct)",
      direction: "higher_better",
      passingGradePoint: 75.0,
      directPercentage: true,
      tiers: [
        { minPct: 90, gradePoint: 90, standing: "Outstanding" },
        { minPct: 85, gradePoint: 85, standing: "Very Satisfactory" },
        { minPct: 80, gradePoint: 80, standing: "Satisfactory" },
        { minPct: 75, gradePoint: 75, standing: "Passing" },
        { minPct: 0, gradePoint: 0, standing: "Needs Academic Support" }
      ]
    }
  };

  /**
   * Calculates percentage score for a single assessment item: (score / max) * 100.
   */
  function calculateAssessmentPercentage(scoreObtained, maxScore) {
    const score = Number(scoreObtained);
    const max = Number(maxScore);
    if (!Number.isFinite(score) || !Number.isFinite(max) || max <= 0 || score < 0 || score > max) {
      return null;
    }
    return (score / max) * 100;
  }

  /**
   * Computes category-by-category performance and weighted estimated grade for a
   * student's personal subject, alongside any linked Official Professor Grade.
   */
  function computeStudentSubjectSummary(subject, assessmentsForSubject, matchedOfficialGrade) {
    const categories = Array.isArray(subject.categories) ? subject.categories : [];
    const items = Array.isArray(assessmentsForSubject) ? assessmentsForSubject : [];

    const weightCheck = validateWeights(
      categories.map(function (c) {
        return Number(c.weight);
      })
    );

    // Map assessments by case-insensitive category name
    const grouped = {};
    items.forEach(function (item) {
      const key = String(item.categoryName || "Other").trim().toLowerCase();
      if (!grouped[key]) grouped[key] = [];
      grouped[key].push(item);
    });

    const categoryBreakdown = categories.map(function (cat) {
      const key = String(cat.name || "").trim().toLowerCase();
      const catItems = grouped[key] || [];
      let totalObtained = 0;
      let totalMax = 0;
      let weightedItemSum = 0;
      let weightedItemWeightSum = 0;
      let allHaveOptionalWeight = catItems.length > 0;

      catItems.forEach(function (it) {
        const s = Number(it.scoreObtained);
        const m = Number(it.maxScore);
        if (Number.isFinite(s) && Number.isFinite(m) && m > 0) {
          totalObtained += s;
          totalMax += m;
          const pct = (s / m) * 100;
          if (it.optionalWeight !== null && it.optionalWeight !== undefined && Number(it.optionalWeight) > 0) {
            weightedItemSum += pct * Number(it.optionalWeight);
            weightedItemWeightSum += Number(it.optionalWeight);
          } else {
            allHaveOptionalWeight = false;
          }
        }
      });

      let categoryPercentage = null;
      if (catItems.length > 0 && totalMax > 0) {
        categoryPercentage =
          allHaveOptionalWeight && weightedItemWeightSum > 0
            ? weightedItemSum / weightedItemWeightSum
            : (totalObtained / totalMax) * 100;
      }

      return {
        id: cat.id,
        name: cat.name,
        weight: Number(cat.weight),
        itemCount: catItems.length,
        totalObtained: totalObtained,
        totalMax: totalMax,
        percentage: categoryPercentage,
        weightedContribution:
          categoryPercentage !== null ? categoryPercentage * (Number(cat.weight) / 100) : null,
        items: catItems
      };
    });

    // Detect any assessments assigned to categories not present in the configured weight list
    const configuredKeys = {};
    categories.forEach(function (c) {
      configuredKeys[String(c.name || "").trim().toLowerCase()] = true;
    });
    const uncategorizedItems = items.filter(function (it) {
      return !configuredKeys[String(it.categoryName || "").trim().toLowerCase()];
    });

    const missingCategories = categoryBreakdown
      .filter(function (cb) {
        return cb.percentage === null;
      })
      .map(function (cb) {
        return cb.name;
      });

    let estimatedPercentage = null;
    let runningPercentage = null;
    let coveredWeightPercent = 0;
    let isCompleteEstimate = false;

    if (weightCheck.valid) {
      const present = categoryBreakdown.filter(function (cb) {
        return cb.percentage !== null;
      });
      coveredWeightPercent = present.reduce(function (acc, cb) {
        return acc + cb.weight;
      }, 0);

      if (present.length === categoryBreakdown.length && categoryBreakdown.length > 0) {
        // Complete: exact dot product x · w
        const scoreVec = categoryBreakdown.map(function (cb) {
          return cb.percentage;
        });
        const weightVec = percentagesToDecimals(
          categoryBreakdown.map(function (cb) {
            return cb.weight;
          })
        );
        estimatedPercentage = calculateDotProduct(scoreVec, weightVec);
        runningPercentage = estimatedPercentage;
        isCompleteEstimate = true;
      } else if (coveredWeightPercent > 0) {
        // Partial running estimate normalized across completed categories only
        const partialSum = present.reduce(function (acc, cb) {
          return acc + cb.percentage * (cb.weight / coveredWeightPercent);
        }, 0);
        runningPercentage = partialSum;
      }
    }

    const hasOfficial =
      matchedOfficialGrade &&
      matchedOfficialGrade.officialPercentage !== null &&
      matchedOfficialGrade.officialPercentage !== undefined &&
      Number.isFinite(Number(matchedOfficialGrade.officialPercentage));

    return {
      subject: subject,
      assessmentCount: items.length,
      weightCheck: weightCheck,
      categoryBreakdown: categoryBreakdown,
      uncategorizedItems: uncategorizedItems,
      missingCategories: missingCategories,
      coveredWeightPercent: coveredWeightPercent,
      isCompleteEstimate: isCompleteEstimate,
      estimatedPercentage: estimatedPercentage,
      runningPercentage: runningPercentage,
      officialGrade: hasOfficial ? matchedOfficialGrade : null,
      officialPercentage: hasOfficial ? Number(matchedOfficialGrade.officialPercentage) : null
    };
  }

  /**
   * Converts a percentage score [0, 100] into a Grade Point and Academic Standing
   * using the student's active configurable scale (never hardcoded).
   */
  function convertPercentageWithScale(percentage, scaleConfig) {
    if (percentage === null || percentage === undefined || !Number.isFinite(Number(percentage))) {
      return { gradePoint: null, standing: "No Grade Yet" };
    }

    const pct = Number(percentage);
    const config = scaleConfig || GRADE_SCALE_PRESETS.ph_1_5;
    const tiers = Array.isArray(config.tiers)
      ? config.tiers.slice().sort(function (a, b) {
          return Number(b.minPct) - Number(a.minPct);
        })
      : GRADE_SCALE_PRESETS.ph_1_5.tiers;

    let matchedTier = tiers[tiers.length - 1] || { gradePoint: pct, standing: "Recorded" };
    for (let i = 0; i < tiers.length; i++) {
      if (pct >= Number(tiers[i].minPct) - 1e-9) {
        matchedTier = tiers[i];
        break;
      }
    }

    if (config.directPercentage) {
      return {
        gradePoint: pct,
        standing: matchedTier.standing || "Recorded"
      };
    }

    return {
      gradePoint: Number(matchedTier.gradePoint),
      standing: matchedTier.standing || "Recorded"
    };
  }

  /**
   * Evaluates overall academic standing label from a calculated GWA value and scale config.
   */
  function evaluateStandingFromGwa(gwa, scaleConfig) {
    if (gwa === null || gwa === undefined || !Number.isFinite(Number(gwa))) {
      return "Insufficient Data";
    }
    const config = scaleConfig || GRADE_SCALE_PRESETS.ph_1_5;
    const val = Number(gwa);

    if (config.directPercentage) {
      return convertPercentageWithScale(val, config).standing;
    }

    if (config.direction === "lower_better") {
      if (val <= 1.45) return "President's / High Honors";
      if (val <= 1.75) return "Dean's Lister / Honors";
      if (val <= 2.5) return "Good Standing";
      if (val <= Number(config.passingGradePoint || 3.0)) return "Passing Standing";
      return "Needs Academic Support";
    }

    // higher_better (e.g., 4.0 GPA scale)
    if (val >= 3.7) return "High Honors";
    if (val >= 3.3) return "Honors / Dean's List";
    if (val >= 2.5) return "Good Standing";
    if (val >= Number(config.passingGradePoint || 2.0)) return "Passing Standing";
    return "Needs Academic Support";
  }

  /**
   * Computes Student GWA (Unit-Weighted or Simple Average) combining:
   *  - Official Professor Grades linked to the student
   *  - Student Personal Subject Estimated Grades (clearly badged as Estimated)
   *  - Optional Manual GWA Entries / Overrides
   * Automatically excludes subjects lacking valid grades/units and documents why.
   */
  function calculateStudentGWA(subjectSummaries, officialGrades, gwaSettings) {
    const settings = gwaSettings || {};
    const calcMethod = settings.calcMethod === "simple" ? "simple" : "weighted";
    const scaleConfig = settings.scaleConfig || GRADE_SCALE_PRESETS.ph_1_5;
    const manualEntries = Array.isArray(settings.manualEntries) ? settings.manualEntries : [];

    const included = [];
    const excluded = [];
    const seenSubjectCodes = {};

    // Index manual overrides keyed by normalized subject code (if any)
    const manualOverrideByCode = {};
    const standaloneManual = [];
    manualEntries.forEach(function (entry) {
      if (entry.overrideCode) {
        manualOverrideByCode[String(entry.overrideCode).trim().toLowerCase()] = entry;
      } else {
        standaloneManual.push(entry);
      }
    });

    // 1. Evaluate personal student subjects (preferring official grade if linked)
    (subjectSummaries || []).forEach(function (sum) {
      const sub = sum.subject;
      const normCode = String(sub.code || "").trim().toLowerCase();
      seenSubjectCodes[normCode] = true;

      const units = Number(sub.units);
      const override = manualOverrideByCode[normCode];

      let chosenPct = null;
      let chosenGradePoint = null;
      let sourceType = "";
      let sourceLabel = "";

      if (override && override.gradeValue !== "" && override.gradeValue !== null && Number.isFinite(Number(override.gradeValue))) {
        if (override.isPercent) {
          chosenPct = Number(override.gradeValue);
          chosenGradePoint = convertPercentageWithScale(chosenPct, scaleConfig).gradePoint;
        } else {
          chosenGradePoint = Number(override.gradeValue);
        }
        sourceType = "manual";
        sourceLabel = "Manual Override";
      } else if (sum.officialPercentage !== null) {
        chosenPct = sum.officialPercentage;
        chosenGradePoint = convertPercentageWithScale(chosenPct, scaleConfig).gradePoint;
        sourceType = "official";
        sourceLabel = "Official (Professor)";
      } else if (sum.isCompleteEstimate && sum.estimatedPercentage !== null) {
        chosenPct = sum.estimatedPercentage;
        chosenGradePoint = convertPercentageWithScale(chosenPct, scaleConfig).gradePoint;
        sourceType = "estimated";
        sourceLabel = "Estimated (Student)";
      } else {
        let reason = "No recorded assessments or official professor grade yet.";
        if (!sum.weightCheck.valid) {
          reason = `Grading category weights do not total 100% (${sum.weightCheck.total.toFixed(2)}%).`;
        } else if (sum.missingCategories.length > 0 && sum.assessmentCount > 0) {
          reason = `Incomplete estimated grade — missing scores in: ${sum.missingCategories.join(", ")}.`;
        }
        excluded.push({
          code: sub.code,
          name: sub.name,
          units: units,
          reason: reason
        });
        return;
      }

      if (calcMethod === "weighted" && (!Number.isFinite(units) || units <= 0)) {
        excluded.push({
          code: sub.code,
          name: sub.name,
          units: units,
          reason: "Missing valid credit units required for unit-weighted GWA."
        });
        return;
      }

      included.push({
        code: sub.code,
        name: sub.name,
        units: units,
        percentage: chosenPct,
        gradePoint: chosenGradePoint,
        weightedProduct: calcMethod === "weighted" ? chosenGradePoint * units : chosenGradePoint,
        sourceType: sourceType,
        sourceLabel: sourceLabel
      });
    });

    // 2. Include Official Professor Grades for subjects not yet in student's personal My Subjects
    (officialGrades || []).forEach(function (og) {
      const normCode = String(og.subjectCode || "").trim().toLowerCase();
      if (seenSubjectCodes[normCode]) return;
      seenSubjectCodes[normCode] = true;

      const units = Number(og.units);
      if (og.officialPercentage === null || og.officialPercentage === undefined) {
        excluded.push({
          code: og.subjectCode,
          name: og.subjectName,
          units: units,
          reason: "Official professor grade is still Incomplete."
        });
        return;
      }
      if (calcMethod === "weighted" && (!Number.isFinite(units) || units <= 0)) {
        excluded.push({
          code: og.subjectCode,
          name: og.subjectName,
          units: units,
          reason: "Missing credit units on official subject."
        });
        return;
      }

      const pct = Number(og.officialPercentage);
      const gp = convertPercentageWithScale(pct, scaleConfig).gradePoint;
      included.push({
        code: og.subjectCode,
        name: og.subjectName,
        units: units,
        percentage: pct,
        gradePoint: gp,
        weightedProduct: calcMethod === "weighted" ? gp * units : gp,
        sourceType: "official",
        sourceLabel: "Official (Professor)"
      });
    });

    // 3. Include standalone manual GWA entries added by student
    standaloneManual.forEach(function (entry) {
      const units = Number(entry.units);
      const val = Number(entry.gradeValue);
      if (!Number.isFinite(val)) {
        excluded.push({
          code: entry.code || "MANUAL",
          name: entry.name || "Manual Subject",
          units: units,
          reason: "Invalid manual grade value."
        });
        return;
      }
      if (calcMethod === "weighted" && (!Number.isFinite(units) || units <= 0)) {
        excluded.push({
          code: entry.code || "MANUAL",
          name: entry.name || "Manual Subject",
          units: units,
          reason: "Missing valid credit units."
        });
        return;
      }
      const pct = entry.isPercent ? val : null;
      const gp = entry.isPercent ? convertPercentageWithScale(val, scaleConfig).gradePoint : val;
      included.push({
        id: entry.id,
        code: entry.code || "MANUAL",
        name: entry.name || "Manual Subject",
        units: units,
        percentage: pct,
        gradePoint: gp,
        weightedProduct: calcMethod === "weighted" ? gp * units : gp,
        sourceType: "manual",
        sourceLabel: "Manual Entry"
      });
    });

    let gwa = null;
    let totalUnits = 0;
    let numeratorSum = 0;

    if (included.length > 0) {
      if (calcMethod === "weighted") {
        // Compute via dot product of unit vector u and grade-point vector g: (u · g) / Σu
        const unitVec = included.map(function (r) {
          return r.units;
        });
        const gpVec = included.map(function (r) {
          return r.gradePoint;
        });
        numeratorSum = calculateDotProduct(unitVec, gpVec);
        totalUnits = unitVec.reduce(function (a, b) {
          return a + b;
        }, 0);
        gwa = totalUnits > 0 ? numeratorSum / totalUnits : null;
      } else {
        numeratorSum = included.reduce(function (acc, r) {
          return acc + r.gradePoint;
        }, 0);
        totalUnits = included.reduce(function (acc, r) {
          return acc + (Number.isFinite(r.units) ? r.units : 0);
        }, 0);
        gwa = numeratorSum / included.length;
      }
    }

    return {
      calcMethod: calcMethod,
      scaleConfig: scaleConfig,
      gwa: gwa,
      standing: evaluateStandingFromGwa(gwa, scaleConfig),
      totalUnits: totalUnits,
      numeratorSum: numeratorSum,
      includedSubjects: included,
      excludedSubjects: excluded
    };
  }

  /**
   * Builds performance distribution buckets for Professor Analytics.
   */
  function buildGradeDistribution(gradesNumeric) {
    const buckets = [
      { label: "90 – 100 (Excellent)", min: 90, max: 100.01, count: 0, color: "#047857" },
      { label: "80 – 89.99 (Proficient)", min: 80, max: 90, count: 0, color: "#1d4ed8" },
      { label: "75 – 79.99 (Passing)", min: 75, max: 80, count: 0, color: "#d97706" },
      { label: "Below 75 (Support Needed)", min: -1, max: 75, count: 0, color: "#b91c1c" }
    ];

    (gradesNumeric || []).forEach(function (g) {
      const val = Number(g);
      if (!Number.isFinite(val)) return;
      for (let i = 0; i < buckets.length; i++) {
        if (val >= buckets[i].min && val < buckets[i].max) {
          buckets[i].count += 1;
          break;
        }
      }
    });

    return buckets;
  }

  const LinearAlgebra = {
    WEIGHT_TOLERANCE: WEIGHT_TOLERANCE,
    STANDARD_ASSESSMENT_CATEGORIES: STANDARD_ASSESSMENT_CATEGORIES,
    GRADE_SCALE_PRESETS: GRADE_SCALE_PRESETS,
    validateWeights: validateWeights,
    percentagesToDecimals: percentagesToDecimals,
    validateScores: validateScores,
    calculateDotProduct: calculateDotProduct,
    calculateWeightedGrade: calculateWeightedGrade,
    multiplyMatrixVector: multiplyMatrixVector,
    calculateColumnAverages: calculateColumnAverages,
    analyzeSubjectPerformance: analyzeSubjectPerformance,
    calculateAssessmentPercentage: calculateAssessmentPercentage,
    computeStudentSubjectSummary: computeStudentSubjectSummary,
    convertPercentageWithScale: convertPercentageWithScale,
    evaluateStandingFromGwa: evaluateStandingFromGwa,
    calculateStudentGWA: calculateStudentGWA,
    buildGradeDistribution: buildGradeDistribution
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = LinearAlgebra;
  }
  if (globalScope) {
    globalScope.LinearAlgebra = LinearAlgebra;
  }
})(typeof window !== "undefined" ? window : globalThis);
