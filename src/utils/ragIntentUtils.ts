/**
 * VIDYA RAG Query Intent Classification & General Educational Guidance Helpers
 *
 * Separates general educational/pedagogical guidance questions (which do not
 * require database records) from student-specific, staff-specific, or
 * institutional DATA queries (which strictly require authorized role-filtered
 * retrieval and must never bypass role-based security or invent records).
 */

export type VidyaQueryIntent = 'GENERAL' | 'DATA';

/**
 * Patterns that indicate the user is asking about specific database records,
 * assigned students, personal metrics, staff directories, or institutional stats.
 * Any match here MUST remain classified as 'DATA'.
 */
const STRICT_DATA_PATTERNS: RegExp[] = [
  // Explicit numeric/alphanumeric entity identifiers (Student IDs, Staff IDs, Subject codes)
  /\b(?:student|stu|learner|roll|id|staff|teacher|faculty|professor)\s*#?\s*\d+\b/i,
  /#\d+\b/,
  /\b[tT]\d{2,4}\b/,
  /\bSUB\d{2,4}\b/i,
  /\bSTU-?\d+\b/i,

  // Possessive / cohort / personal record ownership
  /\bmy\s+(?:assigned\s+)?(?:students?|learners?|class|cohort|section|batch|advisees?|roster)\b/i,
  /\bassigned\s+(?:students?|learners?|cohort|section|class|roster)\b/i,
  /\b(?:our|these|those)\s+assigned\s+(?:students?|learners?)\b/i,
  /\b(?:my|his|her|their)\s+(?:attendance|quiz(?:zes)?|marks?|scores?|grades?|gpa|performance|risk(?:\s+level)?|weak\s+subjects?|progress|profile|records?|report|standing|lab\s+attendance|final\s+marks?|midterm)\b/i,
  /\bhow\s+am\s+i\s+performing\b/i,
  /\bwhy\s+is\s+my\s+risk\b/i,
  /\bwhat\s+(?:are|is)\s+my\b/i,
  /\bcreate\s+my\s+study\s+plan\b/i,

  // Institutional / staff / directory analytics
  /\b(?:institution|institutional|college|school|department)\s+(?:performing|performance|metrics|analytics|stats|statistics|risk|attendance|summary|report|data|overview)\b/i,
  /\bhow\s+is\s+the\s+institution\s+performing\b/i,
  /\b(?:staff|faculty|teacher)\s+(?:profile|directory|roster|details|list|records?|workload|attendance|id|ids)\b/i,
  /\bregistered\s+staff\b/i,
  /\bassigned\s+to\s+(?:each\s+teacher|me|staff)\b/i,

  // Explicit database lookup / enumeration / filtering queries
  /\b(?:list|show|display|get|fetch|retrieve|print|export|lookup|look\s+up)\b.*\b(?:students?|staff|teachers?|faculty|records?|roster|scores?|marks?|averages?|gpa|attendance|grades?|risk|weak\s+subjects?|results?|ids?)\b/i,
  /\b(?:how\s+many|count|number\s+of|total)\b.*\b(?:students?|staff|teachers?|faculty|high\s+risk|at\s+risk|absent|failing|enrolled|assigned)\b/i,
  /\b(?:which|who)\b.*\b(?:students?|learners?|staff|teachers?|need(?:s)?\s+attention|at\s+(?:academic\s+)?risk|failing|absent|lowest|highest|below|above)\b/i,
  /\b(?:summarize|summary\s+of|breakdown\s+of|report\s+on|distribution\s+of)\b.*\b(?:student|risk|attendance|performance|scores?|marks?|grades?|staff)\b/i,
  /\b(?:lowest|highest|top|bottom|average|mean|median|below|above|under|over)\b.*\b(?:attendance|quiz(?:zes)?|marks?|scores?|grades?|gpa|students?|performers?)\b/i,

  // Specific metric queries & database columns
  /\b(?:quiz\s+average|final\s+marks?|midterm\s+marks?|lab\s+attendance|attendance\s+percentage|risk\s+level|academic\s+risk|weak\s+subjects?)\b/i,
  /\b(?:of|for|about)\s+student\b/i,
  /\bstudent(?:'s|s')\s+(?:id|ids|name|record|records|attendance|marks?|scores?|grades?|gpa|quiz|risk)\b/i,
  // Possessive proper-name metric lookup (e.g., "Melinda Whitaker's attendance")
  /\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)?'s\s+(?:attendance|quiz|marks?|scores?|grades?|gpa|performance|risk|record|weak\s+subject)\b/,
];

/**
 * Positive signals indicating a general educational, pedagogical, or classroom
 * guidance question that does NOT require student or staff database records.
 */
const GENERAL_GUIDANCE_PATTERNS: RegExp[] = [
  // Direct "How can / do / should / to ..." guidance phrasing
  /\bhow\s+(?:can|do|should|could|might)\s+(?:we|teachers?|educators?|instructors?|professors?|schools?|colleges?|institutions?|classrooms?|one|you)\b/i,
  /\bhow\s+to\s+(?:improve|boost|increase|encourage|foster|promote|build|enhance|strengthen|maintain|motivate|engage|support|reduce|prevent|manage|overcome|handle|teach|create|design|plan|assess|evaluate|give|provide|run|facilitate|structure)\b/i,

  // Strategy / best-practice / tip / recommendation requests
  /\b(?:what\s+are|suggest|recommend|give|provide|share|explain|describe)\b.*\b(?:effective|best\s+practices?|strateg(?:y|ies)|tips?|techniques?|methods?|ways?|approaches?|ideas?|interventions?|frameworks?|habits?|guidance|advice|pedagog(?:y|ical)|activities?|exercises?|solutions?)\b/i,
  /\b(?:effective|proven|practical|best)\s+(?:teaching|learning|classroom|study|engagement|attendance|motivation|assessment|intervention|instructional|pedagogical)\s+(?:strategies|practices|techniques|methods|tips|approaches|ways|ideas)\b/i,
  /\b(?:tips?|advice|guidance|strategies|best\s+practices?|ways?|ideas?|methods?|techniques?)\s+(?:for|to|on)\b/i,

  // Improvement / pedagogical action phrasing (only evaluated AFTER strict DATA checks pass)
  /\b(?:improve|boost|increase|encourage|foster|promote|build|enhance|strengthen|maintain|motivate|engage|support|reduce|prevent|manage|overcome)\b.*\b(?:attendance|absenteeism|engagement|motivation|participation|learning|teaching|classroom|study\s+habits?|focus|retention|collaboration|discipline|exam\s+stress|stress|comprehension|critical\s+thinking|time\s+management|homework|assignments?|quizzes?|exams?|grades?|scores?|performance|students?|learners?)\b/i,

  // Pedagogical concept explanations
  /\b(?:what\s+is|explain|define)\b.*\b(?:active\s+learning|differentiated\s+instruction|formative\s+assessment|summative\s+assessment|scaffolding|bloom'?s\s+taxonomy|growth\s+mindset|flipped\s+classroom|pomodoro|spaced\s+repetition|project[- ]based\s+learning|peer\s+tutoring|pedagogy|metacognition|classroom\s+management|student\s+engagement|vidya\s+predict)\b/i,
];

/**
 * Classifies a user question as either:
 * - 'GENERAL': General educational/pedagogical guidance (no DB records required)
 * - 'DATA': Student-specific, staff-specific, or institutional data query
 *
 * Default-safe to 'DATA' so ambiguous queries never bypass role-based data checks.
 */
export function classifyVidyaQueryIntent(question: string): VidyaQueryIntent {
  const trimmed = (question || '').trim();
  if (!trimmed) return 'DATA';

  // 1. Strict DATA check takes absolute precedence over general patterns
  for (const pattern of STRICT_DATA_PATTERNS) {
    if (pattern.test(trimmed)) {
      return 'DATA';
    }
  }

  // 2. Check positive general educational guidance signals
  for (const pattern of GENERAL_GUIDANCE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return 'GENERAL';
    }
  }

  // 3. Default-safe to DATA
  return 'DATA';
}

const NO_RECORDS_ANSWER_PATTERNS: RegExp[] = [
  /no\s+matching\s+records?\s+(?:were|was)\s+found/i,
  /no\s+records?\s+(?:were|was)\s+found/i,
  /no\s+matching\s+(?:student|staff|data)\s+records?/i,
  /no\s+student\s+or\s+staff\s+records?\s+(?:were|was)\s+(?:found|supplied|provided|available)/i,
  /could\s+not\s+find\s+any\s+matching\s+records?/i,
  /no\s+data\s+(?:was\s+)?found\s+for\s+your\s+(?:staff\s+profile|assigned\s+students)/i,
];

/**
 * Detects whether a FastAPI RAG response is a no-matching-records refusal
 * (e.g. "No matching records were found for your staff profile or assigned students."
 * with total_results === 0).
 */
export function isNoRecordsRagResponse(rawData: any, answerText?: string): boolean {
  const text = (
    typeof answerText === 'string' && answerText.trim()
      ? answerText
      : typeof rawData?.answer === 'string'
      ? rawData.answer
      : typeof rawData?.reply === 'string'
      ? rawData.reply
      : ''
  ).trim();

  if (!text) return false;

  const totalResults =
    rawData?.total_results ??
    rawData?.retrieved_count ??
    rawData?.metadata?.total_results ??
    rawData?.metadata?.retrieved_count;

  const hasZeroResults = totalResults === undefined || totalResults === null || Number(totalResults) === 0;
  if (!hasZeroResults) {
    return false;
  }

  return NO_RECORDS_ANSWER_PATTERNS.some((pattern) => pattern.test(text));
}

/**
 * Rephrases a verified GENERAL educational guidance question when the FastAPI
 * RAG backend mistakenly routed it to its DATA pipeline because of a database
 * keyword collision (e.g. "attendance", "students", "quiz", "marks").
 *
 * The resulting prompt preserves the user's exact educational topic while
 * allowing the live FastAPI RAG backend to route it cleanly to its
 * GENERAL / LLM_ONLY educational guidance pipeline without requiring DB records.
 */
export function buildGeneralGuidanceRagQuestion(originalQuestion: string): string {
  const sanitized = originalQuestion
    .trim()
    .replace(/\battendance\b/gi, 'regular class presence and reducing absenteeism')
    .replace(/\bstudents\b/gi, 'learners')
    .replace(/\bstudent\b/gi, 'learner')
    .replace(/\bteachers\b/gi, 'educators')
    .replace(/\bteacher\b/gi, 'educator')
    .replace(/\bstaff\b/gi, 'educators')
    .replace(/\bfaculty\b/gi, 'educators')
    .replace(/\bquizzes\b/gi, 'formative check-ins')
    .replace(/\bquiz\b/gi, 'formative check-in')
    .replace(/\bmarks\b/gi, 'learning mastery')
    .replace(/\bmark\b/gi, 'learning mastery')
    .replace(/\bscores\b/gi, 'learning outcomes')
    .replace(/\bscore\b/gi, 'learning outcome')
    .replace(/\bgrades\b/gi, 'academic outcomes')
    .replace(/\bgrade\b/gi, 'academic outcome')
    .replace(/\bgpa\b/gi, 'overall academic progress')
    .replace(/\bexams\b/gi, 'assessments')
    .replace(/\bexam\b/gi, 'assessment')
    .replace(/\blabs\b/gi, 'practical sessions')
    .replace(/\blab\b/gi, 'practical session')
    .replace(/\brisk\b/gi, 'learning challenges')
    .replace(/\bperformance\b/gi, 'learning progress')
    .replace(/\brecords\b/gi, 'contexts')
    .replace(/\brecord\b/gi, 'context')
    .replace(/\bassigned\b/gi, 'enrolled');

  return `Provide practical, evidence-based general educational guidance and pedagogical best practices to answer this question (general teaching advice only, no institutional lookup): ${sanitized}`;
}
