/**
 * VIDYA Student RAG Academic Performance Interpreter
 *
 * Produces strictly database-grounded, role-isolated academic performance
 * interpretations for authenticated students:
 *  - Never describes a student as performing well overall when attendance is critically low.
 *  - Clearly distinguishes Quiz Average, Midterm Marks, Final Marks, Previous GPA,
 *    and Attendance Percentage (Lecture and Lab).
 *  - Never labels Final Marks as an overall average percentage score.
 *  - Explicitly flags attendance below 75% as requiring improvement and explains the risk.
 *  - Explicitly marks unavailable metrics and pending subject-level diagnostics.
 *  - Never invents scores, denominators, subject records, or unsupported diagnoses.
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
  recommendations?: StudentRecommendationRecord[];
}

export const STUDENT_RAG_METRICS_RETRIEVAL_PROMPT =
  'Show my student quiz average, midterm marks, final marks, GPA, lecture attendance, and lab attendance';

const OWN_PERFORMANCE_PATTERNS: RegExp[] = [
  /\bhow\s+am\s+i\s+performing\b/i,
  /\bam\s+i\s+(?:doing\s+well|performing\s+well|at\s+risk|passing|failing|on\s+track)\b/i,
  /\b(?:my|overall)\s+academic\s+(?:performance|standing|progress|summary|report|status|overview)\b/i,
  /\bhow\s+is\s+my\s+(?:academic\s+)?(?:performance|standing|progress|attendance|gpa|score|marks?|grades?)\b/i,
  /\bwhat\s+should\s+i\s+improve\b/i,
  /\bhow\s+can\s+i\s+improve\s+my\s+(?:score|scores|marks?|grades?|gpa|performance|attendance|results?|standing)\b/i,
  /\bwhat\s+(?:are|is)\s+my\s+(?:weak\s+subjects?|attendance|quiz(?:\s+average)?|midterm(?:\s+marks?)?|final(?:\s+marks?)?|gpa|previous\s+gpa|scores?|marks?|grades?|risk(?:\s+level)?|performance|standing)\b/i,
  /\bwhy\s+is\s+my\s+risk(?:\s+level)?\b/i,
  /\b(?:show|give|tell|summarize|evaluate|assess|analyze|review|check|explain)\b.*\bmy\b.*\b(?:performance|attendance|marks?|scores?|grades?|gpa|quiz|risk|weak\s+subjects?|academic|progress|standing|records?)\b/i,
];

/**
 * Returns true ONLY when an authenticated Student is asking about their OWN
 * academic performance, metrics, weak subjects, risk level, or improvement areas.
 * Returns false if the query references a different student ID (preserving
 * strict role-based security and preventing unauthorized lookups).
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

  const pctMatch = clean.match(/(-?\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    return { percentage: toFiniteNumber(pctMatch[1]), attended, total };
  }
  // If cell has no % sign and no ratio, try bare number
  const bareMatch = clean.match(/^(-?\d+(?:\.\d+)?)$/);
  if (bareMatch) {
    return { percentage: toFiniteNumber(bareMatch[1]), attended, total };
  }
  return { percentage: null, attended, total };
}

/**
 * Extracts verified student metrics from a Render FastAPI ROLE_FILTERED markdown
 * table response ONLY when the row matches `expectedStudentId`.
 */
export function parseStudentMetricsFromRagResponse(
  rawAnswer: string,
  expectedStudentId: number
): Partial<StudentPerformanceRecord> | null {
  if (!rawAnswer || typeof rawAnswer !== 'string') return null;

  const lines = rawAnswer.split('\n').map((l) => l.trim());
  let headerCells: string[] | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith('|') || !line.endsWith('|')) {
      if (headerCells) headerCells = null;
      continue;
    }

    const cells = line
      .split('|')
      .slice(1, -1)
      .map((c) => c.replace(/\*\*/g, '').replace(/\u202f|\u00a0/g, ' ').trim());

    if (cells.length < 2) continue;

    // Skip markdown divider row (|---|---|)
    if (cells.every((c) => /^:?-+:?$/.test(c))) {
      continue;
    }

    if (!headerCells) {
      const joined = cells.join(' ').toLowerCase();
      if (joined.includes('student id') || joined.includes('quiz') || joined.includes('attendance') || joined.includes('final')) {
        headerCells = cells.map((c) => c.toLowerCase());
      }
      continue;
    }

    // Data row — verify student ID if column is present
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
      const val = cells[idx] ?? '';
      if (!val || /^[-–—]+$/.test(val) || /unavailable|n\/a|none/i.test(val)) return;

      if (header === 'name' || header.includes('student name')) {
        parsed.name = val;
      } else if (header.includes('quiz')) {
        const n = toFiniteNumber(val.match(/-?\d+(?:\.\d+)?/)?.[0]);
        if (n !== null) parsed.quizAverage = n;
      } else if (header.includes('midterm')) {
        const n = toFiniteNumber(val.match(/-?\d+(?:\.\d+)?/)?.[0]);
        if (n !== null) parsed.midtermMarks = n;
      } else if (header.includes('final')) {
        const n = toFiniteNumber(val.match(/-?\d+(?:\.\d+)?/)?.[0]);
        if (n !== null) parsed.finalMarks = n;
      } else if (header.includes('gpa')) {
        const n = toFiniteNumber(val.match(/-?\d+(?:\.\d+)?/)?.[0]);
        if (n !== null) parsed.previousGpa = n;
      } else if (header.includes('lab') && header.includes('attendance')) {
        const lab = parsePercentAndCounts(val);
        if (lab.percentage !== null) parsed.labAttendancePercentage = lab.percentage;
        if (lab.attended !== null) parsed.labsAttended = lab.attended;
        if (lab.total !== null) parsed.totalLabSessions = lab.total;
      } else if (header.includes('attendance')) {
        const lec = parsePercentAndCounts(val);
        if (lec.percentage !== null) parsed.attendancePercentage = lec.percentage;
        if (lec.attended !== null) parsed.lecturesAttended = lec.attended;
        if (lec.total !== null) parsed.totalLectures = lec.total;
      }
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
    recommendations:
      primary?.recommendations && primary.recommendations.length > 0
        ? primary.recommendations
        : secondary?.recommendations && secondary.recommendations.length > 0
        ? secondary.recommendations
        : [],
  };
}

/**
 * Generates an accurate, strictly database-grounded academic performance
 * interpretation for an authenticated student.
 */
export function buildStudentPerformanceInterpretation(
  record: StudentPerformanceRecord | null,
  originalQuestion?: string
): string {
  if (!record) {
    return [
      '**Academic Performance Summary**',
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
      '',
      'Please check with your academic advisor or administrator to verify that your institutional records are linked.',
    ].join('\n');
  }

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
  const lectureAtt = toFiniteNumber(record.attendancePercentage);
  const labAtt = toFiniteNumber(record.labAttendancePercentage);
  const lecturesAttended = toFiniteNumber(record.lecturesAttended);
  const totalLectures = toFiniteNumber(record.totalLectures);
  const labsAttended = toFiniteNumber(record.labsAttended);
  const totalLabSessions = toFiniteNumber(record.totalLabSessions);

  const hasAnyCoreRecord =
    quizAvg !== null ||
    midterm !== null ||
    finalMarks !== null ||
    previousGpa !== null ||
    lectureAtt !== null ||
    labAtt !== null;

  if (!hasAnyCoreRecord) {
    return buildStudentPerformanceInterpretation(null, originalQuestion);
  }

  const studentLabel = record.name
    ? `${record.name} (Student ID #${record.studentId})`
    : `Student ID #${record.studentId}`;

  const isLectureCriticallyLow = lectureAtt !== null && lectureAtt < 50;
  const isLectureBelow75 = lectureAtt !== null && lectureAtt < 75;
  const isLabCriticallyLow = labAtt !== null && labAtt < 50;
  const isLabBelow75 = labAtt !== null && labAtt < 75;
  const anyAttendanceBelow75 = isLectureBelow75 || isLabBelow75;
  const anyAttendanceCriticallyLow = isLectureCriticallyLow || isLabCriticallyLow;

  const lines: string[] = [];
  lines.push(`**Academic Performance Summary — ${studentLabel}**`);
  lines.push('');

  // 1. Honest Overall Standing — NEVER claims performing well overall when attendance is low
  if (anyAttendanceCriticallyLow) {
    const attParts: string[] = [];
    if (lectureAtt !== null) {
      attParts.push(`lecture attendance is **${formatPercent(lectureAtt)}**`);
    }
    if (labAtt !== null && labAtt < 75) {
      attParts.push(`lab attendance is **${formatPercent(labAtt)}**`);
    }
    lines.push(
      `**Overall Standing: Immediate Attention Required** — Your ${attParts.join(' and ')}, which is **critically low** and well below the **75%** attendance requirement. Because critically low attendance creates serious academic risk, your overall standing requires urgent improvement rather than being considered satisfactory.`
    );
  } else if (anyAttendanceBelow75) {
    const attParts: string[] = [];
    if (lectureAtt !== null && lectureAtt < 75) {
      attParts.push(`lecture attendance (${formatPercent(lectureAtt)})`);
    }
    if (labAtt !== null && labAtt < 75) {
      attParts.push(`lab attendance (${formatPercent(labAtt)})`);
    }
    lines.push(
      `**Overall Standing: Attendance Improvement Required** — Your ${attParts.join(' and ')} ${
        attParts.length > 1 ? 'are' : 'is'
      } below the **75%** benchmark. Attendance needs to be brought up to at least 75% to keep your academic progress on solid footing.`
    );
  } else if (lectureAtt !== null && lectureAtt >= 75) {
    lines.push(
      `**Overall Standing:** Your lecture attendance (**${formatPercent(lectureAtt)}**) currently meets the 75% benchmark. Review each individual academic metric below based on your retrieved institutional records.`
    );
  } else {
    lines.push(
      '**Overall Standing:** Your attendance percentage is currently unavailable in the retrieved records, so a complete attendance-adjusted evaluation cannot be made. Review each available assessment metric below.'
    );
  }

  // 2. Clearly distinguished individual metrics from actual retrieved records
  lines.push('');
  lines.push('**Recorded Academic & Attendance Metrics (Retrieved Database Records):**');

  lines.push(
    `- **Quiz Average:** ${
      quizAvg !== null
        ? `**${formatMetric(quizAvg)}**${
            q1 !== null && q2 !== null && q3 !== null
              ? ` (Quizzes: ${formatMetric(q1)}, ${formatMetric(q2)}, ${formatMetric(q3)})`
              : ''
          }`
        : 'Unavailable (not recorded in your retrieved data)'
    }`
  );

  lines.push(
    `- **Midterm Marks:** ${
      midterm !== null
        ? `**${formatMetric(midterm)}**`
        : 'Unavailable (not recorded in your retrieved data)'
    }`
  );

  lines.push(
    `- **Final Marks:** ${
      finalMarks !== null
        ? `**${formatMetric(finalMarks)}** *(final exam mark component only — not an overall percentage average)*`
        : 'Unavailable (not recorded in your retrieved data)'
    }`
  );

  lines.push(
    `- **Previous GPA:** ${
      previousGpa !== null
        ? `**${Number(previousGpa.toFixed(2))}**`
        : 'Unavailable (not recorded in your retrieved data)'
    }`
  );

  const lectureCountNote =
    lecturesAttended !== null && totalLectures !== null
      ? ` (${Math.round(lecturesAttended)}/${Math.round(totalLectures)} lectures attended)`
      : '';
  const lectureStatusTag =
    lectureAtt === null
      ? ''
      : lectureAtt < 50
      ? ' — **Critically Low (below 75%)**'
      : lectureAtt < 75
      ? ' — **Below 75% (Requires Improvement)**'
      : ' — Meets 75% benchmark';
  lines.push(
    `- **Attendance Percentage (Lectures):** ${
      lectureAtt !== null
        ? `**${formatPercent(lectureAtt)}**${lectureCountNote}${lectureStatusTag}`
        : 'Unavailable (not recorded in your retrieved data)'
    }`
  );

  if (labAtt !== null) {
    const labCountNote =
      labsAttended !== null && totalLabSessions !== null
        ? ` (${Math.round(labsAttended)}/${Math.round(totalLabSessions)} lab sessions attended)`
        : '';
    const labStatusTag =
      labAtt < 50
        ? ' — **Critically Low (below 75%)**'
        : labAtt < 75
        ? ' — **Below 75% (Requires Improvement)**'
        : ' — Meets 75% benchmark';
    lines.push(`- **Lab Attendance Percentage:** **${formatPercent(labAtt)}**${labCountNote}${labStatusTag}`);
  } else {
    lines.push('- **Lab Attendance Percentage:** Unavailable (not recorded in your retrieved data)');
  }

  if (record.academicRisk && typeof record.academicRisk === 'string' && record.academicRisk.trim()) {
    lines.push(`- **Recorded Institutional Risk Classification:** **${record.academicRisk.trim()}**`);
  }

  // 3. Explicit Attendance Risk Analysis when below 75%
  if (anyAttendanceBelow75) {
    lines.push('');
    lines.push('**Attendance Risk Alert (Below 75% Requirement):**');
    const details: string[] = [];
    if (lectureAtt !== null && lectureAtt < 75) {
      details.push(
        `Lecture attendance at **${formatPercent(lectureAtt)}**${lectureCountNote} is **${Number(
          (75 - lectureAtt).toFixed(2)
        )} percentage points below** the 75% minimum expectation.`
      );
    }
    if (labAtt !== null && labAtt < 75) {
      const labCount =
        labsAttended !== null && totalLabSessions !== null
          ? ` (${Math.round(labsAttended)}/${Math.round(totalLabSessions)} labs attended)`
          : '';
      details.push(
        `Lab attendance at **${formatPercent(labAtt)}**${labCount} is also **${Number(
          (75 - labAtt).toFixed(2)
        )} percentage points below** 75%.`
      );
    }
    lines.push(
      `${details.join(' ')} Missing this proportion of classes creates a high risk of missed core instruction, hands-on practical gaps, reduced preparedness for upcoming assessments, and potential course or examination attendance-eligibility issues.`
    );
  }

  // 4. Subject-Level Diagnostics honesty check (Requirement 8 & 10)
  lines.push('');
  const verifiedWeakSubject = normalizeAssessedWeakSubject(record.weakSubject);
  if (verifiedWeakSubject) {
    lines.push(
      `**Subject-Level Diagnostics:** Your retrieved record identifies **${verifiedWeakSubject}** as an area requiring focus. Detailed per-subject score breakdowns are not separately listed in this summary.`
    );
  } else {
    lines.push(
      '**Subject-Level Diagnostics:** Subject-level diagnostics are currently pending for your profile, so a subject-by-subject analysis cannot currently be performed.'
    );
  }

  // 5. Personalized, practical recommendations grounded strictly in retrieved records
  lines.push('');
  lines.push('**Recommended Next Steps:**');
  const recs: string[] = [];

  if (anyAttendanceBelow75) {
    if (lectureAtt !== null && lectureAtt < 75) {
      recs.push(
        `**Prioritize Lecture Attendance Immediately:** Commit to attending every upcoming lecture${
          lecturesAttended !== null && totalLectures !== null
            ? ` (currently ${Math.round(lecturesAttended)}/${Math.round(totalLectures)} attended)`
            : ''
        } to raise your attendance steadily toward the 75% benchmark.`
      );
    }
    if (labAtt !== null && labAtt < 75) {
      recs.push(
        `**Attend All Scheduled Lab Sessions:** Practical lab attendance (${formatPercent(
          labAtt
        )}) is below 75%; attend all remaining labs and ask your instructor about making up missed exercises.`
      );
    }
    recs.push(
      '**Catch Up on Missed Material:** Collect lecture notes, slides, and assignment sheets for the sessions you missed and schedule a brief check-in with your instructor or academic advisor to address any barriers to attendance.'
    );
  }

  if (quizAvg !== null || midterm !== null || finalMarks !== null) {
    recs.push(
      '**Review Assessment Feedback with Your Instructor:** Go over your graded quizzes, midterm, and final exam papers to identify the exact question types and concepts where marks were lost, and build a weekly practice routine around those topics.'
    );
  }

  const studyHours = toFiniteNumber(record.studyHoursPerDay);
  if (studyHours !== null || (record.learningStyle && record.learningStyle.trim())) {
    const profileDetails: string[] = [];
    if (studyHours !== null) profileDetails.push(`${formatMetric(studyHours, 1)} hrs/day recorded study time`);
    if (record.learningStyle && record.learningStyle.trim()) {
      profileDetails.push(`${record.learningStyle.trim()} learning preference`);
    }
    recs.push(
      `**Structure Daily Study Habits:** Using your recorded learning profile (${profileDetails.join(
        ', '
      )}), block consistent daily review sessions right after each lecture to reinforce material while it is fresh.`
    );
  }

  if (Array.isArray(record.recommendations) && record.recommendations.length > 0) {
    for (const dbRec of record.recommendations.slice(0, 2)) {
      const action = dbRec.recommended_action?.trim();
      const focus = dbRec.focus_area?.trim();
      if (action) {
        recs.push(focus ? `**${focus}:** ${action}` : action);
      }
    }
  }

  if (!verifiedWeakSubject) {
    recs.push(
      '**Complete Pending Subject Diagnostics:** Once subject-level assessments are recorded in the system, check back for subject-specific guidance.'
    );
  }

  recs.forEach((rec, idx) => {
    lines.push(`${idx + 1}. ${rec}`);
  });

  return lines.join('\n');
}
