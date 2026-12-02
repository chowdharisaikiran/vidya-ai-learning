/**
 * VIDYA Student RAG Question-Specific Academic Performance & Study Plan Interpreter
 *
 * Produces concise, question-specific, strictly database-grounded responses
 * for authenticated students:
 *  - Answers the exact question asked (assessments only, attendance only,
 *    concise overall standing, previous GPA, subject diagnostics, personalized
 *    study plan, personalized improvement plan, or complete summary).
 *  - Never describes a student as performing well overall when attendance is critically low.
 *  - Clearly distinguishes Quiz Average, Midterm Marks, Final Marks, Previous GPA,
 *    and Attendance Percentage (Lecture and Lab with attended/missed counts).
 *  - Never labels Final Marks as an overall average percentage score.
 *  - Explicitly flags attendance below 75% and explains the risk.
 *  - Explicitly marks unavailable metrics and pending subject-level diagnostics.
 *  - Never invents scores, denominators, subject weaknesses, timetables, or class timings.
 */

export interface StudentRecommendationRecord {
  focus_area?: string | null;
  recommended_action?: string | null;
  priority?: string | null;
  reason?: string | null;
}

export interface StudentPerformanceRecord {
  studentId: number;
  name?: string | null;
  quizAverage?: number | null;
  quiz1Marks?: number | null;
  quiz2Marks?: number | null;
  quiz3Marks?: number | null;
  midtermMarks?: number | null;
  finalMarks?: number | null;
  previousGpa?: number | null;
  attendancePercentage?: number | null;
  lecturesAttended?: number | null;
  totalLectures?: number | null;
  labAttendancePercentage?: number | null;
  labsAttended?: number | null;
  totalLabSessions?: number | null;
  studyHoursPerDay?: number | null;
  selfPracticeHours?: number | null;
  sleepHours?: number | null;
  learningStyle?: string | null;
  motivationLevel?: string | null;
  weakSubject?: string | null;
  academicRisk?: string | null;
  predictedFinalScore?: number | null;
  attendanceThreshold?: number | null;
  recommendations?: StudentRecommendationRecord[];
}

export type StudentQuestionSubIntent =
  | 'study_plan'
  | 'improvement_plan'
  | 'assessments_only'
  | 'attendance_only'
  | 'gpa_only'
  | 'subjects_only'
  | 'overall_assessment'
  | 'full_summary';

export const STUDENT_RAG_METRICS_RETRIEVAL_PROMPT =
  'Show my student quiz average, midterm marks, final marks, GPA, lecture attendance with attended/total counts, and lab attendance with attended/total counts';

const OWN_PERFORMANCE_PATTERNS: RegExp[] = [
  // Overall performance & standing
  /\bhow\s+am\s+i\s+(?:performing|doing)\b/i,
  /\bam\s+i\s+(?:doing\s+well|performing\s+well|at\s+risk|passing|failing|on\s+track)\b/i,
  /\b(?:my|complete|full|overall)\s+academic\s+(?:performance|standing|progress|summary|report|status|overview)\b/i,
  /\bhow\s+is\s+my\s+(?:academic\s+)?(?:performance|standing|progress|attendance|lecture\s+attendance|lab\s+attendance|gpa|previous\s+gpa|score|marks?|grades?)\b/i,
  // Study plan & improvement plan
  /\b(?:create|make|build|generate|give\s+me|design|prepare|suggest|help\s+me\s+(?:create|make|build))\b.*\b(?:my\s+|a\s+(?:personalized\s+)?)?study\s+(?:plan|schedule|routine)\b/i,
  /\bmy\s+study\s+(?:plan|schedule|routine)\b/i,
  /\b(?:give\s+me|create|make|build|suggest|provide)\b.*\b(?:personalized\s+)?(?:improvement|action)\s+plan\b/i,
  /\bwhat\s+should\s+i\s+improve\b/i,
  /\bhow\s+(?:can|do)\s+i\s+improve\s+my\s+(?:score|scores|marks?|grades?|gpa|performance|attendance|results?|standing)\b/i,
  // Specific metric questions (quizzes, midterm, final, GPA, attendance, subjects, risk)
  /\bwhat\s+(?:are|is)\s+my\s+(?:weak(?:est)?\s+subjects?|subject\s+(?:scores?|marks?|grades?|performance|diagnostics?|breakdown)|attendance|lecture(?:\s+and\s+lab)?\s+attendance|lab(?:\s+and\s+lecture)?\s+attendance|quiz(?:\s+average)?|midterm(?:\s+(?:and\s+final\s+)?marks?)?|final(?:\s+(?:exam\s+)?marks?)?|exam\s+marks?|gpa|previous\s+gpa|scores?|marks?|grades?|risk(?:\s+level)?|performance|standing|learning\s+(?:profile|style|preference))\b/i,
  /\bwhich\s+subjects?\s+(?:am\s+i\s+struggling|are\s+my\s+weak|is\s+my\s+weakest|do\s+i\s+need\s+to\s+improve|should\s+i\s+focus)\b/i,
  /\b(?:my\s+)?(?:struggling|weakest?)\s+subjects?\b/i,
  /\bsubject[- ](?:level|wise)\s+(?:diagnostics?|analysis|performance|breakdown)\b/i,
  /\bwhy\s+is\s+my\s+risk(?:\s+level)?\b/i,
  /\b(?:show|give|tell|summarize|evaluate|assess|analyze|review|check|explain|list)\b.*\bmy\b.*\b(?:performance|attendance|lecture|lab|marks?|scores?|grades?|gpa|quiz|midterm|final|risk|weak\s+subjects?|subjects?|academic|progress|standing|records?|improvement\s+plan|study\s+plan)\b/i,
  /\bhow\s+many\s+(?:lectures?|labs?|classes?|sessions?)\s+(?:have\s+i|did\s+i)\s+(?:attend|attended|miss|missed)\b/i,
];

/**
 * Returns true ONLY when an authenticated Student is asking about their OWN
 * academic performance, assessments, attendance, GPA, weak subjects, study plan,
 * or improvement plan. Rejects queries referencing other students or staff.
 */
export function isOwnStudentPerformanceQuery(
  question: string,
  authenticatedStudentId?: number | null
): boolean {
  const trimmed = (question || '').trim();
  if (!trimmed) return false;

  // Reject if the question explicitly references a different student ID
  const explicitIdMatches = trimmed.matchAll(/\b(?:student|stu|roll|id)\s*#?\s*(\d+)\b|#(\d+)\b/gi);
  for (const match of explicitIdMatches) {
    const mentionedId = Number(match[1] ?? match[2]);
    if (
      Number.isInteger(mentionedId) &&
      authenticatedStudentId !== null &&
      authenticatedStudentId !== undefined &&
      mentionedId !== Number(authenticatedStudentId)
    ) {
      return false;
    }
  }

  // Reject queries asking about other people / staff / institutional stats
  if (/\b(?:other\s+students?|all\s+students?|staff|faculty|teacher|institution)\b/i.test(trimmed)) {
    return false;
  }

  return OWN_PERFORMANCE_PATTERNS.some((pattern) => pattern.test(trimmed));
}

/**
 * Classifies the exact question sub-intent so each student question receives a
 * targeted, non-repetitive answer instead of repeating the full summary.
 */
export function detectStudentQuestionSubIntent(question: string): StudentQuestionSubIntent {
  const q = (question || '').trim().toLowerCase();

  // 1. Personalized Study Plan
  if (/\bstudy\s+(?:plan|schedule|routine)\b/.test(q)) {
    return 'study_plan';
  }

  // 2. Personalized Improvement Plan / What to improve
  if (
    /\bimprovement\s+plan\b/.test(q) ||
    /\baction\s+plan\b/.test(q) ||
    /\bwhat\s+should\s+i\s+improve\b/.test(q) ||
    /\bhow\s+(?:can|do)\s+i\s+improve\s+my\b/.test(q)
  ) {
    return 'improvement_plan';
  }

  // 3. Explicit Full Academic Summary (do NOT hijack narrow single-metric queries like "detailed attendance report")
  const asksAttendance = /\b(?:attendance|lectures?\s+attended|labs?\s+attended|missed\s+(?:lectures?|labs?|classes?|sessions?)|how\s+many\s+(?:lectures?|labs?|classes?))\b/.test(q);
  const asksAssessments = /\b(?:quiz(?:zes|\s+average)?|midterm|final\s+(?:exam\s+)?marks?|exam\s+marks?)\b/.test(q);
  const asksGpa = /\b(?:previous\s+)?gpa\b/.test(q);
  const asksSubjects = /\b(?:weak(?:est)?\s+subjects?|struggling\s+(?:with|in)|which\s+subjects?|each\s+subject|per[- ]subject|subject[- ](?:wise|level)|subject\s+(?:diagnostics?|scores?|marks?|grades?|performance|breakdown|analysis))\b/.test(q);

  const isExplicitFullSummary =
    /\bacademic\s+performance\s+summary\b/.test(q) ||
    (/\b(?:complete|full|detailed|entire)\b.*\b(?:academic|performance|summary|overview|report|records?)\b/.test(q) &&
      !asksAttendance &&
      !asksAssessments &&
      !asksGpa &&
      !asksSubjects);

  if (isExplicitFullSummary) {
    return 'full_summary';
  }

  // 4. Subject-level / Struggling / Weak subjects question
  if (asksSubjects && !asksAttendance && !asksAssessments && !asksGpa) {
    return 'subjects_only';
  }

  // 5. Attendance-specific question (without also asking for exam marks or GPA)
  if (asksAttendance && !asksAssessments && !asksGpa) {
    return 'attendance_only';
  }

  // 6. Assessments-specific question (quiz average, midterm marks, final marks)
  if (asksAssessments && !asksAttendance && !asksGpa) {
    return 'assessments_only';
  }

  // 7. GPA-specific question
  if (asksGpa && !asksAttendance && !asksAssessments) {
    return 'gpa_only';
  }

  // 8. Concise Overall Performance Assessment ("Am I performing well overall?", "How am I performing?")
  if (
    /\b(?:am\s+i\s+(?:performing|doing)\s+well|how\s+am\s+i\s+(?:performing|doing)|overall\s+performance|performing\s+overall|am\s+i\s+at\s+risk|am\s+i\s+on\s+track|why\s+is\s+my\s+risk)\b/.test(
      q
    )
  ) {
    return 'overall_assessment';
  }

  return 'full_summary';
}

function toFiniteNumber(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[% ,]/g, '').trim();
    if (!cleaned) return null;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function formatMetric(value: number, maxDecimals = 2): string {
  const rounded = Number(value.toFixed(maxDecimals));
  return Number.isInteger(rounded) ? rounded.toFixed(1) : String(rounded);
}

function formatPercent(value: number): string {
  const rounded = Number(value.toFixed(2));
  return `${rounded}%`;
}

/**
 * Normalizes a weak_subject field so pending / unassessed placeholders
 * are explicitly recognized as pending rather than treated as real subjects.
 */
export function normalizeAssessedWeakSubject(rawSubject?: string | null): string | null {
  if (!rawSubject || typeof rawSubject !== 'string') return null;
  const clean = rawSubject.trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const pendingValues = new Set([
    'none',
    'null',
    'undefined',
    'not assessed',
    'not available',
    'unavailable',
    'n/a',
    'na',
    'unassigned',
    'pending',
    'unknown',
    '-',
    '–',
    '—',
  ]);
  if (pendingValues.has(lower) || lower.includes('pending') || lower.includes('not assessed')) {
    return null;
  }
  return clean;
}

function parsePercentAndCounts(cellText: string): {
  percentage: number | null;
  attended: number | null;
  total: number | null;
} {
  const clean = cellText.replace(/\*\*/g, '').replace(/\u202f|\u00a0/g, ' ').trim();
  const ratioMatch = clean.match(/(\d+)\s*\/\s*(\d+)/);
  const attended = ratioMatch ? Number(ratioMatch[1]) : null;
  const total = ratioMatch ? Number(ratioMatch[2]) : null;
  const derivedPct =
    attended !== null && total !== null && total > 0
      ? Number(((attended / total) * 100).toFixed(2))
      : null;

  const pctMatch = clean.match(/(-?\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    return { percentage: toFiniteNumber(pctMatch[1]) ?? derivedPct, attended, total };
  }
  if (derivedPct !== null) {
    return { percentage: derivedPct, attended, total };
  }
  const bareMatch = clean.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bareMatch) {
    return { percentage: toFiniteNumber(bareMatch[1]), attended, total };
  }
  return { percentage: null, attended, total };
}

function applyParsedField(
  parsed: Partial<StudentPerformanceRecord>,
  label: string,
  val: string
): void {
  const header = label.toLowerCase().trim();
  const cleanVal = val.replace(/\*\*/g, '').replace(/\*/g, '').replace(/\u202f|\u00a0/g, ' ').trim();
  if (!cleanVal || /^[-–—]+$/.test(cleanVal) || /\b(?:unavailable|n\/a|none|not\s+available)\b/i.test(cleanVal)) {
    return;
  }

  if (header === 'name' || header.includes('student name')) {
    parsed.name = cleanVal;
  } else if (header.includes('quiz')) {
    const n = toFiniteNumber(cleanVal.match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (n !== null) parsed.quizAverage = n;
  } else if (header.includes('midterm')) {
    const n = toFiniteNumber(cleanVal.match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (n !== null) parsed.midtermMarks = n;
  } else if (header.includes('final')) {
    const n = toFiniteNumber(cleanVal.match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (n !== null) parsed.finalMarks = n;
  } else if (header.includes('gpa')) {
    const n = toFiniteNumber(cleanVal.match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (n !== null) parsed.previousGpa = n;
  } else if (
    header.includes('lab') &&
    (header.includes('attendance') || header.includes('attended') || header.includes('total') || header.includes('session'))
  ) {
    const lab = parsePercentAndCounts(cleanVal);
    if (lab.percentage !== null) parsed.labAttendancePercentage = lab.percentage;
    if (lab.attended !== null) parsed.labsAttended = lab.attended;
    if (lab.total !== null) parsed.totalLabSessions = lab.total;
  } else if (
    header.includes('attendance') ||
    (header.includes('lecture') && (header.includes('attended') || header.includes('total') || header.includes('session')))
  ) {
    const lec = parsePercentAndCounts(cleanVal);
    if (lec.percentage !== null) parsed.attendancePercentage = lec.percentage;
    if (lec.attended !== null) parsed.lecturesAttended = lec.attended;
    if (lec.total !== null) parsed.totalLectures = lec.total;
  } else if (header.includes('study hours')) {
    const n = toFiniteNumber(cleanVal.match(/-?\d+(?:\.\d+)?/)?.[0]);
    if (n !== null) parsed.studyHoursPerDay = n;
  } else if (header.includes('learning style') || header.includes('learning preference')) {
    parsed.learningStyle = cleanVal;
  }
}

/**
 * Extracts verified student metrics from a Render FastAPI ROLE_FILTERED markdown
 * table response (supports both horizontal multi-column tables and 2-column
 * vertical Metric/Value tables) ONLY when verified to belong to `expectedStudentId`.
 */
export function parseStudentMetricsFromRagResponse(
  rawAnswer: string,
  expectedStudentId: number
): Partial<StudentPerformanceRecord> | null {
  if (!rawAnswer || typeof rawAnswer !== 'string') return null;

  // Reject immediately if response mentions a different explicit Student ID
  const idNoticeMatches = rawAnswer.matchAll(/Student[\s\u00a0\u202f]+ID[\s\u00a0\u202f#]*(\d+)/gi);
  for (const m of idNoticeMatches) {
    const foundId = Number(m[1]);
    if (Number.isInteger(foundId) && foundId !== Number(expectedStudentId)) {
      return null;
    }
  }

  const lines = rawAnswer.split('\n').map((l) => l.trim());
  let headerCells: string[] | null = null;
  let isVerticalKeyValue = false;
  const verticalParsed: Partial<StudentPerformanceRecord> = {
    studentId: expectedStudentId,
  };
  let verticalIdMismatch = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('|') || !line.endsWith('|')) {
      if (headerCells && !isVerticalKeyValue) headerCells = null;
      continue;
    }

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.replace(/\*\*/g, '').replace(/\u202f|\u00a0/g, ' ').trim());

    if (cells.length < 2) continue;
    if (cells.every((c) => /^:?-+:?$/.test(c))) continue;

    if (!headerCells) {
      const lowerCells = cells.map((c) => c.toLowerCase());
      if (
        cells.length === 2 &&
        (lowerCells[0].includes('metric') || lowerCells[0].includes('field') || lowerCells[0].includes('attribute'))
      ) {
        headerCells = lowerCells;
        isVerticalKeyValue = true;
        continue;
      }
      const joined = lowerCells.join(' ');
      if (
        joined.includes('student id') ||
        joined.includes('quiz') ||
        joined.includes('midterm') ||
        joined.includes('final') ||
        joined.includes('gpa') ||
        joined.includes('attendance') ||
        joined.includes('lecture') ||
        joined.includes('lab')
      ) {
        headerCells = lowerCells;
        isVerticalKeyValue = false;
      }
      continue;
    }

    if (isVerticalKeyValue) {
      const key = cells[0].toLowerCase();
      const val = cells[1];
      if (key.includes('student id') || key === 'id') {
        const rowIdNum = Number(String(val || '').replace(/\D/g, ''));
        if (Number.isInteger(rowIdNum) && rowIdNum !== Number(expectedStudentId)) {
          verticalIdMismatch = true;
        }
      } else {
        applyParsedField(verticalParsed, key, val);
      }
      continue;
    }

    // Horizontal data row — verify student ID if column is present
    const idColIdx = headerCells.findIndex((h) => h.includes('student id') || h === 'id');
    if (idColIdx !== -1) {
      const rowIdNum = Number(String(cells[idColIdx] || '').replace(/\D/g, ''));
      if (!Number.isInteger(rowIdNum) || rowIdNum !== Number(expectedStudentId)) {
        continue;
      }
    }

    const parsed: Partial<StudentPerformanceRecord> = {
      studentId: expectedStudentId,
    };

    headerCells.forEach((header, idx) => {
      applyParsedField(parsed, header, cells[idx] ?? '');
    });

    const hasAnyMetric =
      parsed.quizAverage !== undefined ||
      parsed.midtermMarks !== undefined ||
      parsed.finalMarks !== undefined ||
      parsed.previousGpa !== undefined ||
      parsed.attendancePercentage !== undefined ||
      parsed.labAttendancePercentage !== undefined;

    if (hasAnyMetric) {
      return parsed;
    }
  }

  if (isVerticalKeyValue && !verticalIdMismatch) {
    const hasAnyMetric =
      verticalParsed.quizAverage !== undefined ||
      verticalParsed.midtermMarks !== undefined ||
      verticalParsed.finalMarks !== undefined ||
      verticalParsed.previousGpa !== undefined ||
      verticalParsed.attendancePercentage !== undefined ||
      verticalParsed.labAttendancePercentage !== undefined;
    if (hasAnyMetric) {
      return verticalParsed;
    }
  }

  return null;
}

/**
 * Merges two StudentPerformanceRecord sources (primary authoritative Supabase
 * record + optional verified FastAPI RAG fallback record for the SAME student ID).
 */
export function mergeStudentPerformanceRecords(
  primary: Partial<StudentPerformanceRecord> | null,
  secondary: Partial<StudentPerformanceRecord> | null,
  studentId: number
): StudentPerformanceRecord | null {
  if (!primary && !secondary) return null;
  const pick = <T,>(a: T | null | undefined, b: T | null | undefined): T | null =>
    a !== undefined && a !== null ? a : b !== undefined && b !== null ? b : null;

  return {
    studentId,
    name: pick(primary?.name, secondary?.name),
    quizAverage: pick(toFiniteNumber(primary?.quizAverage), toFiniteNumber(secondary?.quizAverage)),
    quiz1Marks: pick(toFiniteNumber(primary?.quiz1Marks), toFiniteNumber(secondary?.quiz1Marks)),
    quiz2Marks: pick(toFiniteNumber(primary?.quiz2Marks), toFiniteNumber(secondary?.quiz2Marks)),
    quiz3Marks: pick(toFiniteNumber(primary?.quiz3Marks), toFiniteNumber(secondary?.quiz3Marks)),
    midtermMarks: pick(toFiniteNumber(primary?.midtermMarks), toFiniteNumber(secondary?.midtermMarks)),
    finalMarks: pick(toFiniteNumber(primary?.finalMarks), toFiniteNumber(secondary?.finalMarks)),
    previousGpa: pick(toFiniteNumber(primary?.previousGpa), toFiniteNumber(secondary?.previousGpa)),
    attendancePercentage: pick(
      toFiniteNumber(primary?.attendancePercentage),
      toFiniteNumber(secondary?.attendancePercentage)
    ),
    lecturesAttended: pick(toFiniteNumber(primary?.lecturesAttended), toFiniteNumber(secondary?.lecturesAttended)),
    totalLectures: pick(toFiniteNumber(primary?.totalLectures), toFiniteNumber(secondary?.totalLectures)),
    labAttendancePercentage: pick(
      toFiniteNumber(primary?.labAttendancePercentage),
      toFiniteNumber(secondary?.labAttendancePercentage)
    ),
    labsAttended: pick(toFiniteNumber(primary?.labsAttended), toFiniteNumber(secondary?.labsAttended)),
    totalLabSessions: pick(toFiniteNumber(primary?.totalLabSessions), toFiniteNumber(secondary?.totalLabSessions)),
    studyHoursPerDay: pick(toFiniteNumber(primary?.studyHoursPerDay), toFiniteNumber(secondary?.studyHoursPerDay)),
    selfPracticeHours: pick(toFiniteNumber(primary?.selfPracticeHours), toFiniteNumber(secondary?.selfPracticeHours)),
    sleepHours: pick(toFiniteNumber(primary?.sleepHours), toFiniteNumber(secondary?.sleepHours)),
    learningStyle: pick(primary?.learningStyle, secondary?.learningStyle),
    motivationLevel: pick(primary?.motivationLevel, secondary?.motivationLevel),
    weakSubject: pick(primary?.weakSubject, secondary?.weakSubject),
    academicRisk: pick(primary?.academicRisk, secondary?.academicRisk),
    predictedFinalScore: pick(
      toFiniteNumber(primary?.predictedFinalScore),
      toFiniteNumber(secondary?.predictedFinalScore)
    ),
    attendanceThreshold: pick(
      toFiniteNumber(primary?.attendanceThreshold),
      toFiniteNumber(secondary?.attendanceThreshold)
    ),
    recommendations:
      primary?.recommendations && primary.recommendations.length > 0
        ? primary.recommendations
        : secondary?.recommendations && secondary.recommendations.length > 0
        ? secondary.recommendations
        : [],
  };
}

/**
 * Returns true if the combined primary (Supabase) and secondary (initial FastAPI RAG)
 * records are missing core academic/attendance metrics and should trigger a single
 * ROLE_FILTERED FastAPI metrics backfill query for the authenticated student.
 */
export function needsRagMetricsBackfill(
  primary: Partial<StudentPerformanceRecord> | null,
  secondary: Partial<StudentPerformanceRecord> | null
): boolean {
  const hasLecture =
    toFiniteNumber(primary?.attendancePercentage) !== null ||
    toFiniteNumber(secondary?.attendancePercentage) !== null ||
    (toFiniteNumber(primary?.lecturesAttended) !== null && toFiniteNumber(primary?.totalLectures) !== null) ||
    (toFiniteNumber(secondary?.lecturesAttended) !== null && toFiniteNumber(secondary?.totalLectures) !== null);
  const hasAssessments =
    (toFiniteNumber(primary?.quizAverage) !== null || toFiniteNumber(secondary?.quizAverage) !== null) &&
    (toFiniteNumber(primary?.finalMarks) !== null || toFiniteNumber(secondary?.finalMarks) !== null);

  return !(hasLecture && hasAssessments);
}

interface NormalizedStudentMetrics {
  studentLabel: string;
  quizAvg: number | null;
  q1: number | null;
  q2: number | null;
  q3: number | null;
  midterm: number | null;
  finalMarks: number | null;
  previousGpa: number | null;
  lectureAtt: number | null;
  lecturesAttended: number | null;
  totalLectures: number | null;
  lecturesMissed: number | null;
  labAtt: number | null;
  labsAttended: number | null;
  totalLabSessions: number | null;
  labsMissed: number | null;
  studyHours: number | null;
  selfPracticeHours: number | null;
  sleepHours: number | null;
  learningStyle: string | null;
  motivationLevel: string | null;
  verifiedWeakSubject: string | null;
  academicRisk: string | null;
  attendanceThreshold: number;
  recommendations: StudentRecommendationRecord[];
  anyAttendanceBelowThreshold: boolean;
  anyAttendanceCriticallyLow: boolean;
}

function extractNormalizedMetrics(record: StudentPerformanceRecord): NormalizedStudentMetrics {
  let quizAvg = toFiniteNumber(record.quizAverage);
  const q1 = toFiniteNumber(record.quiz1Marks);
  const q2 = toFiniteNumber(record.quiz2Marks);
  const q3 = toFiniteNumber(record.quiz3Marks);
  if (quizAvg === null && q1 !== null && q2 !== null && q3 !== null) {
    quizAvg = Number(((q1 + q2 + q3) / 3).toFixed(2));
  }

  const midterm = toFiniteNumber(record.midtermMarks);
  const finalMarks = toFiniteNumber(record.finalMarks);
  const previousGpa = toFiniteNumber(record.previousGpa);
  const lecturesAttended = toFiniteNumber(record.lecturesAttended);
  const totalLectures = toFiniteNumber(record.totalLectures);
  const labsAttended = toFiniteNumber(record.labsAttended);
  const totalLabSessions = toFiniteNumber(record.totalLabSessions);

  let lectureAtt = toFiniteNumber(record.attendancePercentage);
  if (lectureAtt === null && lecturesAttended !== null && totalLectures !== null && totalLectures > 0) {
    lectureAtt = Number(((lecturesAttended / totalLectures) * 100).toFixed(2));
  }

  let labAtt = toFiniteNumber(record.labAttendancePercentage);
  if (labAtt === null && labsAttended !== null && totalLabSessions !== null && totalLabSessions > 0) {
    labAtt = Number(((labsAttended / totalLabSessions) * 100).toFixed(2));
  }

  const rawThreshold = toFiniteNumber(record.attendanceThreshold);
  const attendanceThreshold =
    rawThreshold !== null && rawThreshold > 0 && rawThreshold <= 100 ? rawThreshold : 75;

  const lecturesMissed =
    lecturesAttended !== null && totalLectures !== null
      ? Math.max(0, Math.round(totalLectures) - Math.round(lecturesAttended))
      : null;
  const labsMissed =
    labsAttended !== null && totalLabSessions !== null
      ? Math.max(0, Math.round(totalLabSessions) - Math.round(labsAttended))
      : null;

  const studentLabel = record.name
    ? `${record.name} (Student ID #${record.studentId})`
    : `Student ID #${record.studentId}`;

  return {
    studentLabel,
    quizAvg,
    q1,
    q2,
    q3,
    midterm,
    finalMarks,
    previousGpa,
    lectureAtt,
    lecturesAttended,
    totalLectures,
    lecturesMissed,
    labAtt,
    labsAttended,
    totalLabSessions,
    labsMissed,
    studyHours: toFiniteNumber(record.studyHoursPerDay),
    selfPracticeHours: toFiniteNumber(record.selfPracticeHours),
    sleepHours: toFiniteNumber(record.sleepHours),
    learningStyle: record.learningStyle?.trim() || null,
    motivationLevel: record.motivationLevel?.trim() || null,
    verifiedWeakSubject: normalizeAssessedWeakSubject(record.weakSubject),
    academicRisk: record.academicRisk?.trim() || null,
    attendanceThreshold,
    recommendations: Array.isArray(record.recommendations) ? record.recommendations : [],
    anyAttendanceBelowThreshold:
      (lectureAtt !== null && lectureAtt < attendanceThreshold) ||
      (labAtt !== null && labAtt < attendanceThreshold),
    anyAttendanceCriticallyLow:
      (lectureAtt !== null && lectureAtt < 50) || (labAtt !== null && labAtt < 50),
  };
}

function buildAssessmentsOnlyAnswer(m: NormalizedStudentMetrics): string {
  const lines: string[] = [];
  lines.push(`**Assessment Marks — ${m.studentLabel}**`);
  lines.push('');
  lines.push(
    `- **Quiz Average:** ${
      m.quizAvg !== null
        ? `**${formatMetric(m.quizAvg)}**${
            m.q1 !== null && m.q2 !== null && m.q3 !== null
              ? ` (Quizzes: ${formatMetric(m.q1)}, ${formatMetric(m.q2)}, ${formatMetric(m.q3)})`
              : ''
          }`
        : 'Unavailable'
    }`
  );
  lines.push(`- **Midterm Marks:** ${m.midterm !== null ? `**${formatMetric(m.midterm)}**` : 'Unavailable'}`);
  lines.push(
    `- **Final Marks:** ${
      m.finalMarks !== null
        ? `**${formatMetric(m.finalMarks)}** (final exam mark component — not an overall percentage average)`
        : 'Unavailable'
    }`
  );
  lines.push('');

  const notes: string[] = [];
  if (m.finalMarks !== null && m.midterm !== null) {
    notes.push(
      `Your recorded exam marks are **${formatMetric(m.midterm)}** on the midterm and **${formatMetric(
        m.finalMarks
      )}** on the final, alongside a **${
        m.quizAvg !== null ? formatMetric(m.quizAvg) : 'unavailable'
      }** quiz average. Note that Final Marks is a standalone exam score rather than an overall percentage average.`
    );
  } else {
    notes.push(
      'Only the metrics currently present in your retrieved academic records are shown above; missing fields are marked as Unavailable.'
    );
  }
  if (m.anyAttendanceCriticallyLow) {
    notes.push(
      `Keep in mind that your attendance is critically low (${
        m.lectureAtt !== null ? `lecture ${formatPercent(m.lectureAtt)}` : ''
      }${
        m.lectureAtt !== null && m.labAtt !== null ? `, lab ${formatPercent(m.labAtt)}` : ''
      }), so exam marks alone do not indicate strong overall standing.`
    );
  }
  lines.push(`**Brief Interpretation:** ${notes.join(' ')}`);
  return lines.join('\n');
}

function buildAttendanceOnlyAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Attendance Breakdown — ${m.studentLabel}**`);
  lines.push('');

  if (m.lectureAtt !== null) {
    const counts =
      m.lecturesAttended !== null && m.totalLectures !== null && m.lecturesMissed !== null
        ? ` — **${Math.round(m.lecturesAttended)} attended, ${m.lecturesMissed} missed** out of ${Math.round(
            m.totalLectures
          )} lectures`
        : ' (attended/missed session counts unavailable in retrieved data)';
    const status =
      m.lectureAtt < 50
        ? ` — **Critically Low (below ${th}%)**`
        : m.lectureAtt < th
        ? ` — **Below ${th}% (Requires Improvement)**`
        : ` — Meets ${th}% threshold`;
    lines.push(`- **Lecture Attendance:** **${formatPercent(m.lectureAtt)}**${counts}${status}`);
  } else {
    lines.push('- **Lecture Attendance:** Unavailable');
  }

  if (m.labAtt !== null) {
    const counts =
      m.labsAttended !== null && m.totalLabSessions !== null && m.labsMissed !== null
        ? ` — **${Math.round(m.labsAttended)} attended, ${m.labsMissed} missed** out of ${Math.round(
            m.totalLabSessions
          )} lab sessions`
        : ' (attended/missed session counts unavailable in retrieved data)';
    const status =
      m.labAtt < 50
        ? ` — **Critically Low (below ${th}%)**`
        : m.labAtt < th
        ? ` — **Below ${th}% (Requires Improvement)**`
        : ` — Meets ${th}% threshold`;
    lines.push(`- **Lab Attendance:** **${formatPercent(m.labAtt)}**${counts}${status}`);
  } else {
    lines.push('- **Lab Attendance:** Unavailable');
  }

  lines.push('');
  if (m.anyAttendanceBelowThreshold) {
    const gaps: string[] = [];
    if (m.lectureAtt !== null && m.lectureAtt < th) {
      gaps.push(`lecture attendance is **${Number((th - m.lectureAtt).toFixed(2))} percentage points below** ${th}%`);
    }
    if (m.labAtt !== null && m.labAtt < th) {
      gaps.push(`lab attendance is **${Number((th - m.labAtt).toFixed(2))} percentage points below** ${th}%`);
    }
    lines.push(
      `**What This Means:** Your ${gaps.join(' and ')}. Attendance below the **${th}%** institutional threshold creates serious risk of missed core instruction, hands-on lab gaps, and potential course or exam eligibility issues.`
    );
    lines.push('');
    lines.push('**Immediate Steps:**');
    lines.push('1. Attend every upcoming scheduled lecture and lab session without further absences.');
    lines.push('2. Check in with your instructor or advisor about catching up on missed lectures/labs and verifying attendance-eligibility requirements.');
  } else if (m.lectureAtt !== null || m.labAtt !== null) {
    lines.push(
      `**What This Means:** Your recorded attendance meets the ${th}% institutional threshold. Maintaining consistent lecture and lab participation will help keep your coursework on track.`
    );
  } else {
    lines.push('**What This Means:** Attendance records are currently unavailable for your profile.');
  }

  return lines.join('\n');
}

function buildGpaOnlyAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Previous GPA — ${m.studentLabel}**`);
  lines.push('');
  lines.push(
    `- **Previous GPA:** ${m.previousGpa !== null ? `**${m.previousGpa.toFixed(2)}**` : 'Unavailable'}`
  );
  lines.push('');
  lines.push(
    '**Important Limitations:** Previous GPA reflects prior academic standing rather than your current-term class participation or ongoing exam performance. It does not capture subject-by-subject strengths or current attendance risks on its own.'
  );
  if (m.anyAttendanceBelowThreshold) {
    lines.push('');
    lines.push(
      `**Current Risk Context:** Regardless of previous GPA, your current attendance (${
        m.lectureAtt !== null ? `lecture **${formatPercent(m.lectureAtt)}**` : 'lecture unavailable'
      }${
        m.labAtt !== null ? `, lab **${formatPercent(m.labAtt)}**` : ''
      }) is below the **${th}%** threshold and requires immediate improvement.`
    );
  }
  return lines.join('\n');
}

function buildSubjectsOnlyAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Subject-Level Analysis — ${m.studentLabel}**`);
  lines.push('');
  if (m.verifiedWeakSubject) {
    lines.push(
      `Your retrieved record currently flags **${m.verifiedWeakSubject}** as a focus area. Detailed per-subject mark breakdowns are not separately available in this summary.`
    );
  } else {
    lines.push(
      '**Subject-Level Diagnostics Pending:** Subject-level diagnostics are currently pending for your profile, so a subject-by-subject analysis cannot currently be performed and specific struggling subjects cannot be identified yet.'
    );
    lines.push('');
    lines.push(
      'Rather than guessing subject weaknesses, focus right now on what your retrieved records clearly confirm:'
    );
    if (m.anyAttendanceBelowThreshold) {
      const belowParts: string[] = [];
      if (m.lectureAtt !== null && m.lectureAtt < th) {
        belowParts.push(`lecture attendance is **${formatPercent(m.lectureAtt)}**`);
      }
      if (m.labAtt !== null && m.labAtt < th) {
        belowParts.push(`lab attendance is **${formatPercent(m.labAtt)}**`);
      }
      lines.push(
        `- **Urgent Attendance Gap:** Your ${belowParts.join(' and ')} (below the ${th}% institutional threshold).`
      );
    }
    lines.push(
      '- **Next Step:** Review your graded quiz, midterm, and final papers with your instructor to pinpoint specific topics while awaiting official subject-level diagnostics.'
    );
  }
  return lines.join('\n');
}

function buildOverallAssessmentAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Overall Performance Assessment — ${m.studentLabel}**`);
  lines.push('');

  if (m.anyAttendanceCriticallyLow) {
    lines.push(
      `**No — you are not performing well overall right now.** Your attendance is critically low (${
        m.lectureAtt !== null ? `lecture **${formatPercent(m.lectureAtt)}**` : 'lecture unavailable'
      }${
        m.labAtt !== null ? `, lab **${formatPercent(m.labAtt)}**` : ''
      }), far below the **${th}%** requirement, which puts your overall academic standing at high risk.`
    );
  } else if (m.anyAttendanceBelowThreshold) {
    lines.push(
      `**Not yet on track overall.** Your attendance (${
        m.lectureAtt !== null ? `lecture **${formatPercent(m.lectureAtt)}**` : 'lecture unavailable'
      }${
        m.labAtt !== null ? `, lab **${formatPercent(m.labAtt)}**` : ''
      }) is below the **${th}%** requirement and needs improvement before overall standing can be considered solid.`
    );
  } else if (m.lectureAtt !== null || m.labAtt !== null) {
    lines.push(
      `Your recorded attendance meets the ${th}% benchmark. Here is a concise view of all available metrics:`
    );
  } else {
    lines.push(
      'Attendance data is currently unavailable, so a complete overall performance judgment cannot be made from attendance alone. Available records:'
    );
  }

  lines.push('');
  lines.push(
    `- **Assessments:** Quiz Average **${m.quizAvg !== null ? formatMetric(m.quizAvg) : 'Unavailable'}** · Midterm Marks **${
      m.midterm !== null ? formatMetric(m.midterm) : 'Unavailable'
    }** · Final Marks **${
      m.finalMarks !== null ? formatMetric(m.finalMarks) : 'Unavailable'
    }** (exam mark component, not overall %)`
  );
  lines.push(
    `- **Previous GPA:** ${m.previousGpa !== null ? `**${m.previousGpa.toFixed(2)}**` : 'Unavailable'}`
  );
  lines.push(
    `- **Attendance:** Lectures **${
      m.lectureAtt !== null ? formatPercent(m.lectureAtt) : 'Unavailable'
    }** · Labs **${m.labAtt !== null ? formatPercent(m.labAtt) : 'Unavailable'}**`
  );
  if (m.academicRisk) {
    lines.push(`- **Recorded Risk Level:** **${m.academicRisk}**`);
  }
  lines.push(
    `- **Subject Diagnostics:** ${m.verifiedWeakSubject ? `Focus area recorded: **${m.verifiedWeakSubject}**` : 'Pending (subject-level analysis unavailable)'}`
  );

  lines.push('');
  if (m.anyAttendanceBelowThreshold) {
    lines.push(
      `**Bottom Line:** Raising both lecture and lab attendance toward **${th}%+** is your highest-priority action, paired with reviewing missed material and graded assessment feedback with your instructor.`
    );
  } else {
    lines.push(
      '**Bottom Line:** Keep maintaining consistent attendance and review graded quiz and exam feedback with your instructor to strengthen upcoming results.'
    );
  }

  return lines.join('\n');
}

function getLearningStyleMethod(style: string | null): {
  label: string;
  reviewTip: string;
  assessmentTip: string;
  practiceTip: string;
  prepTip: string;
} {
  const lower = (style || '').toLowerCase();
  if (lower.includes('read') || lower.includes('writ')) {
    return {
      label: style || 'Reading/Writing',
      reviewTip:
        'Rewrite missed and current lecture/lab notes into structured written outlines, definitions, and concise one-page summary sheets.',
      assessmentTip:
        'Maintain a written error log from your graded quizzes, midterm, and final exam, writing out why each mistake happened and the corrected solution steps.',
      practiceTip:
        'Work through written practice problems, short written self-quizzes, and written lab procedure checklists before each lab session.',
      prepTip:
        'Pre-read upcoming lecture/lab handouts and write 3–5 specific questions to clarify during class.',
    };
  }
  if (lower.includes('visual')) {
    return {
      label: style || 'Visual',
      reviewTip: 'Organize missed and current lecture/lab concepts into diagrams, flowcharts, and mind maps.',
      assessmentTip: 'Map out quiz, midterm, and final errors visually to spot recurring concept gaps.',
      practiceTip: 'Use annotated diagrams, worked examples, and visual flashcards for active recall.',
      prepTip: 'Preview upcoming slides and charts before class and mark unclear sections.',
    };
  }
  if (lower.includes('audit')) {
    return {
      label: style || 'Auditory',
      reviewTip: 'Summarize missed and current lecture topics aloud or discuss them in a study group.',
      assessmentTip: 'Talk through quiz, midterm, and final solutions step by step to verify understanding.',
      practiceTip: 'Practice explaining core concepts aloud without notes and review recorded explanations.',
      prepTip: 'Prepare spoken questions ahead of class and participate actively in Q&A.',
    };
  }
  if (lower.includes('kinesth')) {
    return {
      label: style || 'Kinesthetic',
      reviewTip: 'Work through hands-on examples and lab exercises directly while reviewing missed sessions.',
      assessmentTip: 'Re-solve missed quiz, midterm, and final problems actively from scratch.',
      practiceTip: 'Focus on interactive problem drills and hands-on lab simulations.',
      prepTip: 'Set up practical lab checklists and try a warm-up exercise before class.',
    };
  }
  return {
    label: 'Unavailable (not recorded in your learning profile)',
    reviewTip: 'Review missed and current lecture/lab notes and summarize key takeaways in your own words.',
    assessmentTip: 'Review graded quiz, midterm, and final feedback to identify recurring mistakes.',
    practiceTip: 'Complete timed practice questions and review lab preparation steps regularly.',
    prepTip: 'Preview upcoming topics before class and prepare specific questions for your instructor.',
  };
}

function buildPersonalizedStudyPlanAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Personalized Study Plan — ${m.studentLabel}**`);
  lines.push('');

  // Planning constraints strictly from retrieved records
  lines.push('**Based on Your Retrieved Records:**');
  lines.push(
    `- **Attendance:** Lectures **${
      m.lectureAtt !== null ? formatPercent(m.lectureAtt) : 'Unavailable'
    }**${
      m.lecturesAttended !== null && m.totalLectures !== null && m.lecturesMissed !== null
        ? ` (${Math.round(m.lecturesAttended)}/${Math.round(m.totalLectures)} attended, ${m.lecturesMissed} missed)`
        : ''
    } · Labs **${
      m.labAtt !== null ? formatPercent(m.labAtt) : 'Unavailable'
    }**${
      m.labsAttended !== null && m.totalLabSessions !== null && m.labsMissed !== null
        ? ` (${Math.round(m.labsAttended)}/${Math.round(m.totalLabSessions)} attended, ${m.labsMissed} missed)`
        : ''
    }`
  );
  lines.push(
    `- **Assessments:** Quiz Average **${m.quizAvg !== null ? formatMetric(m.quizAvg) : 'Unavailable'}** · Midterm Marks **${
      m.midterm !== null ? formatMetric(m.midterm) : 'Unavailable'
    }** · Final Marks **${
      m.finalMarks !== null ? formatMetric(m.finalMarks) : 'Unavailable'
    }** (exam mark component, not overall %) · Previous GPA **${
      m.previousGpa !== null ? m.previousGpa.toFixed(2) : 'Unavailable'
    }**`
  );
  lines.push(
    `- **Learning Profile:** Daily study capacity **${
      m.studyHours !== null ? `${formatMetric(m.studyHours, 1)} hours/day` : 'Unavailable'
    }** · Learning preference **${m.learningStyle || 'Unavailable'}**`
  );
  lines.push(
    `- **Subject Diagnostics:** ${
      m.verifiedWeakSubject
        ? `Recorded focus area: **${m.verifiedWeakSubject}**`
        : 'Pending — no specific subjects are invented in this plan'
    }`
  );

  // Priority 1: Attendance Goals
  if (m.anyAttendanceBelowThreshold) {
    lines.push('');
    lines.push(`**1. Priority Attendance Goals (Target: ${th}%+ Institutional Threshold)**`);
    if (m.lectureAtt !== null && m.lectureAtt < th) {
      lines.push(
        `- **Lectures (currently ${formatPercent(m.lectureAtt)} — ${
          m.lectureAtt < 50 ? `critically below ${th}%` : `below ${th}%`
        }):** Attend 100% of remaining scheduled lectures and obtain notes for missed sessions within 48 hours.`
      );
    }
    if (m.labAtt !== null && m.labAtt < th) {
      lines.push(
        `- **Labs (currently ${formatPercent(m.labAtt)} — ${
          m.labAtt < 50 ? `critically below ${th}%` : `below ${th}%`
        }):** Attend every scheduled lab session and coordinate with your lab instructor on completing missed practical exercises.`
      );
    }
  }

  // Priority 2: Realistic Daily Study Blocks respecting recorded studyHours (no invented clock timetable!)
  const styleGuide = getLearningStyleMethod(m.learningStyle);
  const totalHrs = m.studyHours;
  const studySectionNum = m.anyAttendanceBelowThreshold ? 2 : 1;
  const weeklySectionNum = studySectionNum + 1;

  lines.push('');
  if (totalHrs !== null && totalHrs > 0) {
    // Allocate flexible duration blocks summing cleanly to recorded daily study hours
    const block1 = Number((totalHrs * 0.32).toFixed(1));
    const block2 = Number((totalHrs * 0.24).toFixed(1));
    const block3 = Number((totalHrs * 0.29).toFixed(1));
    const remainder = Number((totalHrs - block1 - block2 - block3).toFixed(1));
    const block4 = remainder > 0 ? remainder : Number((totalHrs * 0.15).toFixed(1));

    const fmtHrs = (h: number) => `${formatMetric(h, 1)} ${h === 1 ? 'hr' : 'hrs'}`;
    lines.push(
      `**${studySectionNum}. Daily Study Blocks (${formatMetric(totalHrs, 1)} hours/day — Flexible Schedule, ${
        m.learningStyle ? `${styleGuide.label} Preference` : 'Self-Paced'
      })**`
    );
    lines.push(
      'Fit these duration blocks around your actual class schedule (no fixed clock timetable or class timings are assumed):'
    );
    lines.push(`1. **Lecture & Lab Catch-Up & Revision (~${fmtHrs(block1)}):** ${styleGuide.reviewTip}`);
    lines.push(
      `2. **Assessment & Error Review (~${fmtHrs(block2)}):** Using your recorded quiz average (${
        m.quizAvg !== null ? formatMetric(m.quizAvg) : 'unavailable'
      }), midterm (${m.midterm !== null ? formatMetric(m.midterm) : 'unavailable'}), and final marks (${
        m.finalMarks !== null ? formatMetric(m.finalMarks) : 'unavailable'
      }), ${styleGuide.assessmentTip.charAt(0).toLowerCase()}${styleGuide.assessmentTip.slice(1)}`
    );
    lines.push(`3. **Targeted Practice & Recall (~${fmtHrs(block3)}):** ${styleGuide.practiceTip}`);
    lines.push(`4. **Next-Session Prep & Summary (~${fmtHrs(block4)}):** ${styleGuide.prepTip}`);
  } else {
    lines.push(
      `**${studySectionNum}. Daily Study Routine (Flexible Blocks${m.learningStyle ? ` — ${styleGuide.label} Preference` : ''})**`
    );
    lines.push(
      'Daily study hours are currently unavailable in your learning profile; structure your available study time into four flexible blocks around your real class schedule:'
    );
    lines.push(`1. **Lecture & Lab Catch-Up & Revision (30% of study time):** ${styleGuide.reviewTip}`);
    lines.push(`2. **Assessment & Error Review (25% of study time):** ${styleGuide.assessmentTip}`);
    lines.push(`3. **Targeted Practice & Recall (30% of study time):** ${styleGuide.practiceTip}`);
    lines.push(`4. **Next-Session Prep & Summary (15% of study time):** ${styleGuide.prepTip}`);
  }

  // Weekly Progress Checks
  lines.push('');
  lines.push(`**${weeklySectionNum}. Weekly Progress Checks**`);
  lines.push(
    '- **Attendance Audit:** Count lectures and labs attended vs. scheduled each week and confirm zero unexcused absences.'
  );
  lines.push(
    '- **Assessment Check:** Re-attempt mistakes from your error log and track improvement on upcoming quizzes.'
  );
  lines.push(
    `- **Study-Budget Check:** Verify your daily workload stays sustainable${
      totalHrs !== null ? ` within your recorded **${formatMetric(totalHrs, 1)} hours/day**` : ''
    } and check in with your instructor/advisor once pending subject-level diagnostics are recorded.`
  );

  return lines.join('\n');
}

function buildImprovementPlanAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Personalized Improvement Plan — ${m.studentLabel}**`);
  lines.push('');

  const actions: string[] = [];

  if (m.anyAttendanceBelowThreshold) {
    const lectureStr =
      m.lectureAtt !== null
        ? `lecture attendance at **${formatPercent(m.lectureAtt)}**${
            m.lecturesAttended !== null && m.totalLectures !== null
              ? ` (${Math.round(m.lecturesAttended)}/${Math.round(m.totalLectures)})`
              : ''
          }`
        : null;
    const labStr =
      m.labAtt !== null
        ? `lab attendance at **${formatPercent(m.labAtt)}**${
            m.labsAttended !== null && m.totalLabSessions !== null
              ? ` (${Math.round(m.labsAttended)}/${Math.round(m.totalLabSessions)})`
              : ''
          }`
        : null;
    const combined = [lectureStr, labStr].filter(Boolean).join(' and ');
    actions.push(
      `**Priority 1 — Close Your Attendance Gap (Below ${th}%):** With ${combined}, your top impact lever is attending every remaining lecture and lab session, collecting notes for missed sessions, and meeting your instructor/advisor to verify eligibility and catch-up options.`
    );
  }

  if (m.quizAvg !== null || m.midterm !== null || m.finalMarks !== null) {
    actions.push(
      `**Priority ${actions.length + 1} — Targeted Assessment Review:** Review graded feedback across your quizzes (avg **${
        m.quizAvg !== null ? formatMetric(m.quizAvg) : 'Unavailable'
      }**), midterm (**${m.midterm !== null ? formatMetric(m.midterm) : 'Unavailable'}**), and final exam (**${
        m.finalMarks !== null ? formatMetric(m.finalMarks) : 'Unavailable'
      }**, standalone exam mark). Group recurring errors and practice those specific question types weekly.`
    );
  }

  const styleGuide = getLearningStyleMethod(m.learningStyle);
  if (m.studyHours !== null || m.learningStyle) {
    const profileDesc = [
      m.studyHours !== null ? `**${formatMetric(m.studyHours, 1)} hours/day** study capacity` : null,
      m.learningStyle ? `**${m.learningStyle}** learning preference` : null,
    ]
      .filter(Boolean)
      .join(' and ');
    actions.push(
      `**Priority ${actions.length + 1} — Align Study Habits with Your Learning Profile:** Using your recorded ${profileDesc}, focus on high-retention methods: ${styleGuide.reviewTip} ${styleGuide.assessmentTip}`
    );
  }

  if (m.recommendations.length > 0) {
    for (const dbRec of m.recommendations.slice(0, 2)) {
      const action = dbRec.recommended_action?.trim();
      const focus = dbRec.focus_area?.trim();
      if (action) {
        actions.push(`**Institutional Recommendation (${focus || 'Focus Area'}):** ${action}`);
      }
    }
  }

  if (!m.verifiedWeakSubject) {
    actions.push(
      `**Pending Subject Diagnostics:** Subject-level diagnostics are currently pending, so subject-specific targets cannot be added yet. Once recorded, update this plan to prioritize verified weak subjects.`
    );
  } else {
    actions.push(
      `**Recorded Focus Subject:** Allocate extra revision and practice time to **${m.verifiedWeakSubject}**.`
    );
  }

  actions.forEach((step, idx) => {
    lines.push(`${idx + 1}. ${step}`);
  });

  return lines.join('\n');
}

function buildFullSummaryAnswer(m: NormalizedStudentMetrics): string {
  const th = m.attendanceThreshold;
  const lines: string[] = [];
  lines.push(`**Complete Academic Performance Summary — ${m.studentLabel}**`);
  lines.push('');

  if (m.anyAttendanceCriticallyLow) {
    const attParts: string[] = [];
    if (m.lectureAtt !== null) attParts.push(`lecture attendance is **${formatPercent(m.lectureAtt)}**`);
    if (m.labAtt !== null && m.labAtt < th) attParts.push(`lab attendance is **${formatPercent(m.labAtt)}**`);
    lines.push(
      `**Overall Standing: Immediate Attention Required** — Your ${attParts.join(
        ' and '
      )}, which is **critically low** and far below the **${th}%** attendance requirement. Overall standing cannot be considered satisfactory while attendance remains at this level.`
    );
  } else if (m.anyAttendanceBelowThreshold) {
    lines.push(
      `**Overall Standing: Attendance Improvement Required** — Your attendance is below the **${th}%** benchmark and needs prompt improvement.`
    );
  } else if (m.lectureAtt !== null || m.labAtt !== null) {
    lines.push(
      `**Overall Standing:** Recorded attendance currently meets the ${th}% benchmark. Individual retrieved metrics are summarized below.`
    );
  } else {
    lines.push(
      '**Overall Standing:** Attendance percentage is currently unavailable; review each available assessment metric below.'
    );
  }

  lines.push('');
  lines.push('**Retrieved Academic & Attendance Records:**');
  lines.push(
    `- **Quiz Average:** ${
      m.quizAvg !== null
        ? `**${formatMetric(m.quizAvg)}**${
            m.q1 !== null && m.q2 !== null && m.q3 !== null
              ? ` (Quizzes: ${formatMetric(m.q1)}, ${formatMetric(m.q2)}, ${formatMetric(m.q3)})`
              : ''
          }`
        : 'Unavailable'
    }`
  );
  lines.push(`- **Midterm Marks:** ${m.midterm !== null ? `**${formatMetric(m.midterm)}**` : 'Unavailable'}`);
  lines.push(
    `- **Final Marks:** ${
      m.finalMarks !== null
        ? `**${formatMetric(m.finalMarks)}** (final exam mark component — not an overall percentage average)`
        : 'Unavailable'
    }`
  );
  lines.push(
    `- **Previous GPA:** ${m.previousGpa !== null ? `**${m.previousGpa.toFixed(2)}**` : 'Unavailable'}`
  );

  const lectureCount =
    m.lecturesAttended !== null && m.totalLectures !== null && m.lecturesMissed !== null
      ? ` (${Math.round(m.lecturesAttended)}/${Math.round(m.totalLectures)} attended, ${m.lecturesMissed} missed)`
      : '';
  lines.push(
    `- **Lecture Attendance:** ${
      m.lectureAtt !== null
        ? `**${formatPercent(m.lectureAtt)}**${lectureCount}${
            m.lectureAtt < 50
              ? ` — **Critically Low (below ${th}%)**`
              : m.lectureAtt < th
              ? ` — **Below ${th}% (Requires Improvement)**`
              : ` — Meets ${th}% threshold`
          }`
        : 'Unavailable'
    }`
  );

  const labCount =
    m.labsAttended !== null && m.totalLabSessions !== null && m.labsMissed !== null
      ? ` (${Math.round(m.labsAttended)}/${Math.round(m.totalLabSessions)} attended, ${m.labsMissed} missed)`
      : '';
  lines.push(
    `- **Lab Attendance:** ${
      m.labAtt !== null
        ? `**${formatPercent(m.labAtt)}**${labCount}${
            m.labAtt < 50
              ? ` — **Critically Low (below ${th}%)**`
              : m.labAtt < th
              ? ` — **Below ${th}% (Requires Improvement)**`
              : ` — Meets ${th}% threshold`
          }`
        : 'Unavailable'
    }`
  );

  if (m.studyHours !== null || m.learningStyle) {
    lines.push(
      `- **Learning Profile:** ${
        m.studyHours !== null ? `**${formatMetric(m.studyHours, 1)} hours/day** study time` : 'Study hours unavailable'
      } · ${m.learningStyle ? `**${m.learningStyle}** preference` : 'Learning style unavailable'}`
    );
  }
  if (m.academicRisk) {
    lines.push(`- **Recorded Institutional Risk:** **${m.academicRisk}**`);
  }

  if (m.anyAttendanceBelowThreshold) {
    lines.push('');
    lines.push(
      `**Attendance Risk (Below ${th}%):** Attendance below ${th}% risks missed core concepts, hands-on lab gaps, lower assessment readiness, and potential attendance-eligibility issues.`
    );
  }

  lines.push('');
  lines.push(
    m.verifiedWeakSubject
      ? `**Subject-Level Diagnostics:** Recorded focus area is **${m.verifiedWeakSubject}**.`
      : '**Subject-Level Diagnostics:** Subject-level diagnostics are currently pending, so a subject-by-subject analysis cannot currently be performed.'
  );

  lines.push('');
  lines.push('**Key Next Steps:**');
  if (m.anyAttendanceBelowThreshold) {
    lines.push(`1. Prioritize attending all remaining lectures and labs to recover toward the ${th}% threshold.`);
    lines.push('2. Catch up on missed session notes and review graded quiz, midterm, and final feedback with your instructor.');
  } else {
    lines.push('1. Maintain consistent attendance and review graded quiz, midterm, and final feedback regularly.');
  }
  lines.push(
    `${m.anyAttendanceBelowThreshold ? '3' : '2'}. Ask *"Create my study plan"* or *"Give me a personalized improvement plan"* for a tailored action roadmap.`
  );

  return lines.join('\n');
}

/**
 * Generates an accurate, question-specific, strictly database-grounded answer
 * for an authenticated student based ONLY on retrieved records.
 */
export function buildStudentPerformanceInterpretation(
  record: StudentPerformanceRecord | null,
  originalQuestion?: string
): string {
  if (!record) {
    return [
      '**Academic Records Unavailable**',
      '',
      'No matching academic performance or attendance records were retrieved for your student profile at this time.',
      '',
      '- **Quiz Average:** Unavailable',
      '- **Midterm Marks:** Unavailable',
      '- **Final Marks:** Unavailable',
      '- **Previous GPA:** Unavailable',
      '- **Attendance Percentage:** Unavailable',
      '',
      '**Subject-Level Diagnostics:** Subject-level diagnostics are currently unavailable, so a subject-by-subject analysis cannot currently be performed.',
    ].join('\n');
  }

  const m = extractNormalizedMetrics(record);
  const hasAnyCoreRecord =
    m.quizAvg !== null ||
    m.midterm !== null ||
    m.finalMarks !== null ||
    m.previousGpa !== null ||
    m.lectureAtt !== null ||
    m.labAtt !== null;

  if (!hasAnyCoreRecord) {
    return buildStudentPerformanceInterpretation(null, originalQuestion);
  }

  const subIntent = detectStudentQuestionSubIntent(originalQuestion || '');

  switch (subIntent) {
    case 'assessments_only':
      return buildAssessmentsOnlyAnswer(m);
    case 'attendance_only':
      return buildAttendanceOnlyAnswer(m);
    case 'gpa_only':
      return buildGpaOnlyAnswer(m);
    case 'subjects_only':
      return buildSubjectsOnlyAnswer(m);
    case 'overall_assessment':
      return buildOverallAssessmentAnswer(m);
    case 'study_plan':
      return buildPersonalizedStudyPlanAnswer(m);
    case 'improvement_plan':
      return buildImprovementPlanAnswer(m);
    case 'full_summary':
    default:
      return buildFullSummaryAnswer(m);
  }
}
