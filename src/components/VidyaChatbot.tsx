import React, { useState, useEffect, useRef } from 'react';
import { VidyaLogo } from './common/VidyaLogo';
import {
  MessageSquare,
  X,
  Minus,
  Send,
  RotateCcw,
  Sparkles,
  Bot,
  User as UserIcon,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Maximize2,
  ChevronDown,
  ArrowRight,
  ClipboardList,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSupabaseConfig, getSupabaseClient, getActiveAuthToken } from '../lib/supabase';
import { apiUrl, parseApiResponse } from '../lib/apiConfig';
import { fetchTeacherAssignedCohort, fetchStudentLinkedRecords } from '../services/vidyaDatabaseService';
import {
  classifyVidyaQueryIntent,
  isNoRecordsRagResponse,
  buildGeneralGuidanceRagQuestion,
} from '../utils/ragIntentUtils';
import {
  isOwnStudentPerformanceQuery,
  detectStudentQuestionSubIntent,
  parseStudentMetricsFromRagResponse,
  mergeStudentPerformanceRecords,
  needsRagMetricsBackfill,
  buildStudentPerformanceInterpretation,
  STUDENT_RAG_METRICS_RETRIEVAL_PROMPT,
  type StudentPerformanceRecord,
} from '../utils/studentPerformanceInterpreter';

export interface ChatSourceCitation {
  title: string;
  subject?: string;
  page?: number | string;
  chunkIndex?: number | string;
  score?: number;
  snippet?: string;
  documentId?: string | number;
}

export interface ChatRetrievalMetadata {
  retrievedCount?: number;
  model?: string;
  intent?: string;
  confidence?: number | string;
  grounded?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  sources?: ChatSourceCitation[];
  metadata?: ChatRetrievalMetadata;
  isError?: boolean;
}

function createChatSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `vidya-${crypto.randomUUID()}`;
  }
  return `vidya-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeClientSources(rawSources: unknown): ChatSourceCitation[] {
  if (!Array.isArray(rawSources)) return [];
  const results: ChatSourceCitation[] = [];
  for (const item of rawSources) {
    if (typeof item === 'string' && item.trim()) {
      results.push({ title: item.trim() });
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>;
      const title = typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : '';
      const snippet = typeof obj.snippet === 'string' && obj.snippet.trim() ? obj.snippet.trim() : undefined;
      if (!title && !snippet) continue;
      results.push({
        title: title || 'Retrieved Source',
        subject: typeof obj.subject === 'string' && obj.subject.trim() ? obj.subject.trim() : undefined,
        page: typeof obj.page === 'number' || typeof obj.page === 'string' ? obj.page : undefined,
        chunkIndex: typeof obj.chunkIndex === 'number' || typeof obj.chunkIndex === 'string' ? obj.chunkIndex : undefined,
        score: typeof obj.score === 'number' && Number.isFinite(obj.score) ? obj.score : undefined,
        snippet,
        documentId: typeof obj.documentId === 'number' || typeof obj.documentId === 'string' ? obj.documentId : undefined,
      });
    }
  }
  return results;
}

export const VidyaChatbot: React.FC = () => {
  const { user, role, student, allStudents } = useAuth();

  const [sessionId, setSessionId] = useState<string>(() => createChatSessionId());
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [inputMessage, setInputMessage] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastUserIdRef = useRef<string | null | undefined>(user?.id);

  // Determine current user name
  const userName =
    user?.role === 'student'
      ? student?.Name || user?.name || user?.username || 'Student'
      : user?.name || user?.username || 'Learner';

  // Generate initial welcome message based on user profile
  const getInitialWelcome = (): string => {
    if (role === 'student') {
      const name = student?.Name || userName || 'Student';
      return `Hi ${name} 👋\nI'm VIDYA AI, your learning assistant.\n\nI can help you understand your performance, identify areas to improve, create study plans, and answer questions about your learning progress.`;
    }

    if (role === 'teacher') {
      return `Hi ${userName} 👋\nI'm VIDYA AI, your academic teaching assistant.\n\nI can help you identify students needing intervention, analyze attendance drops, review subject bottlenecks, and formulate classroom support strategies.`;
    }

    if (role === 'admin') {
      return `Hi ${userName} 👋\nI'm VIDYA AI, your institutional analytics assistant.\n\nI can provide high-level academic performance summaries, student risk distribution, and institutional health insights.`;
    }

    // Unauthenticated / Visitor / Guest
    return `Hi there 👋\nI'm VIDYA AI, your learning assistant.\n\nPlease sign in with your Student, Teacher, or Admin account to query the VIDYA knowledge base and personalized academic insights.`;
  };

  // Listen for global open-vidya-chat trigger
  useEffect(() => {
    const handleOpenChat = () => {
      setIsOpen(true);
      setIsMinimized(false);
    };
    window.addEventListener('open-vidya-chat', handleOpenChat);
    return () => window.removeEventListener('open-vidya-chat', handleOpenChat);
  }, []);

  // Initialize welcome message once and reset session when authenticated user changes
  useEffect(() => {
    const userChanged = lastUserIdRef.current !== user?.id;
    if (userChanged) {
      lastUserIdRef.current = user?.id;
      setSessionId(createChatSessionId());
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: 'model',
          content: getInitialWelcome(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return;
    }

    if (messages.length === 0) {
      setMessages([
        {
          id: 'welcome-1',
          role: 'model',
          content: getInitialWelcome(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    }
  }, [user, role, student]);

  // Scroll to bottom when messages update
  useEffect(() => {
    if (isOpen && !isMinimized) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isMinimized, isLoading]);

  // Focus textarea when opened
  useEffect(() => {
    if (isOpen && !isMinimized) {
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 150);
    }
  }, [isOpen, isMinimized]);

  // Handle sending a message
  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputMessage).trim();
    if (!text || isLoading) return;

    const userMessageItem: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const updatedMessages = [...messages, userMessageItem];
    setMessages(updatedMessages);
    setInputMessage('');
    setIsLoading(true);



    try {
      let data: any = null;

      try {
        const token = await getActiveAuthToken();
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const res = await fetch(apiUrl('/api/ai/chat'), {
          method: 'POST',
          headers,
          body: JSON.stringify({
            question: text,
            message: text,
            session_id: sessionId,
          }),
        });

        if (res.ok) {
          const parsed = await parseApiResponse<any>(res, '/api/ai/chat');
          if (parsed.ok && parsed.data) {
            data = parsed.data;
          }
        }
      } catch (netErr) {
        console.warn('Express /api/ai/chat unreachable (static preview mode), falling back to direct Render FastAPI RAG call:', netErr);
      }

      // If Express backend call failed or was unreachable, fall back to direct browser call to Render FastAPI /ask
      if (!data) {
        const directRagUrl = 'https://vidya-phase2-rag-live.onrender.com/ask';
        let resolvedRole: 'Admin' | 'Teacher' | 'Student' = 'Student';
        if (role === 'admin' || user?.role === 'platform_owner') resolvedRole = 'Admin';
        else if (role === 'teacher') resolvedRole = 'Teacher';
        else resolvedRole = 'Student';

        let studentIdNum: number | null = null;
        if (resolvedRole === 'Student') {
          const rawStuId = student?.Student_ID ?? user?.studentId;
          studentIdNum = rawStuId !== undefined && rawStuId !== null ? Number(String(rawStuId).replace(/\D/g, '')) || 1 : 1;
        }

        const assignedIds = resolvedRole === 'Teacher' ? allStudents.map(s => Number(String(s.Student_ID).replace(/\D/g, ''))).filter(Boolean) : [];
        const staffIdStr = resolvedRole === 'Teacher' ? (user?.staffId || null) : null;

        const token = await getActiveAuthToken().catch(() => null);
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        };
        if (token) {
          headers['Authorization'] = `Bearer ${token}`;
        }

        const directPayload = {
          question: text,
          session_id: sessionId,
          role: resolvedRole,
          student_id: studentIdNum,
          assigned_student_ids: assignedIds,
          staff_id: staffIdStr,
        };

        const directRes = await fetch(directRagUrl, {
          method: 'POST',
          headers,
          body: JSON.stringify(directPayload),
        });

        if (!directRes.ok) {
          const errText = await directRes.text().catch(() => '');
          throw new Error(`Render FastAPI RAG error (${directRes.status}): ${errText.slice(0, 100)}`);
        }

        data = await directRes.json();

        // Strictly database-grounded Student academic performance interpretation
        if (
          resolvedRole === 'Student' &&
          studentIdNum !== null &&
          isOwnStudentPerformanceQuery(text, studentIdNum)
        ) {
          let linkedRecord: Partial<StudentPerformanceRecord> | null = null;
          try {
            const linked = await fetchStudentLinkedRecords(studentIdNum, token || undefined);
            if (linked && (linked.student || linked.performance || linked.attendance)) {
              linkedRecord = {
                studentId: studentIdNum,
                name: linked.student?.name ?? null,
                quizAverage: linked.performance?.quiz_average ?? null,
                quiz1Marks: linked.performance?.quiz1_marks ?? null,
                quiz2Marks: linked.performance?.quiz2_marks ?? null,
                quiz3Marks: linked.performance?.quiz3_marks ?? null,
                midtermMarks: linked.performance?.midterm_marks ?? null,
                finalMarks: linked.performance?.final_marks ?? null,
                previousGpa: linked.performance?.previous_gpa ?? null,
                attendancePercentage: linked.attendance?.attendance_percentage ?? null,
                lecturesAttended: linked.attendance?.lectures_attended ?? null,
                totalLectures: linked.attendance?.total_lectures ?? null,
                labAttendancePercentage: linked.attendance?.lab_attendance_percentage ?? null,
                labsAttended: linked.attendance?.labs_attended ?? null,
                totalLabSessions: linked.attendance?.total_lab_sessions ?? null,
                studyHoursPerDay: linked.learningProfile?.study_hours_per_day ?? null,
                selfPracticeHours: linked.learningProfile?.self_practice_hours ?? null,
                sleepHours: linked.learningProfile?.sleep_hours ?? null,
                learningStyle: linked.learningProfile?.learning_style ?? null,
                motivationLevel: linked.learningProfile?.motivation_level ?? null,
                weakSubject: linked.student?.weak_subject ?? null,
                academicRisk: linked.prediction?.academic_risk ?? linked.student?.risk_level ?? null,
                predictedFinalScore: linked.prediction?.predicted_final_score ?? null,
                recommendations: linked.recommendations || [],
              };
            }
          } catch {
            // Fall back to verified RAG record parsing below
          }

          let ragParsedRecord = parseStudentMetricsFromRagResponse(
            data?.answer || data?.reply || '',
            studentIdNum
          );

          if (needsRagMetricsBackfill(linkedRecord, ragParsedRecord)) {
            const stuRes = await fetch(directRagUrl, {
              method: 'POST',
              headers,
              body: JSON.stringify({
                ...directPayload,
                session_id: `${sessionId.slice(0, 96)}-metrics-${Date.now()}`,
                question: STUDENT_RAG_METRICS_RETRIEVAL_PROMPT,
              }),
            });
            if (stuRes.ok) {
              const stuData = await stuRes.json().catch(() => null);
              if (stuData) {
                const backfilled = parseStudentMetricsFromRagResponse(
                  stuData.answer || stuData.reply || '',
                  studentIdNum
                );
                ragParsedRecord = mergeStudentPerformanceRecords(ragParsedRecord, backfilled, studentIdNum);
              }
            }
          }

          const mergedStudentRecord = mergeStudentPerformanceRecords(
            linkedRecord,
            ragParsedRecord,
            studentIdNum
          );
          const subIntent = detectStudentQuestionSubIntent(text);
          const groundedAnswer = buildStudentPerformanceInterpretation(mergedStudentRecord, text);
          data = {
            ...data,
            answer: groundedAnswer,
            reply: groundedAnswer,
            session_id: sessionId,
            metadata: {
              ...(data?.metadata || {}),
              intent: `student_${subIntent}`,
              grounded: Boolean(mergedStudentRecord),
            },
          };
        } else if (
          classifyVidyaQueryIntent(text) === 'GENERAL' &&
          isNoRecordsRagResponse(data, data?.answer || data?.reply)
        ) {
          // If a general educational guidance question was misclassified as DATA with 0 records,
          // retry the live FastAPI RAG backend with a general-guidance prompt (never for DATA queries).
          const retryRes = await fetch(directRagUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
              ...directPayload,
              session_id: `${sessionId.slice(0, 96)}-guidance-${Date.now()}`,
              question: buildGeneralGuidanceRagQuestion(text),
            }),
          });
          if (retryRes.ok) {
            const retryData = await retryRes.json().catch(() => null);
            if (
              retryData &&
              (retryData.answer || retryData.reply) &&
              !isNoRecordsRagResponse(retryData, retryData.answer || retryData.reply)
            ) {
              data = {
                ...retryData,
                session_id: sessionId,
              };
            }
          }
        }
      }

      const aiReply = data?.answer || data?.reply;
      if (!aiReply || typeof aiReply !== 'string' || !aiReply.trim()) {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-err-${Date.now()}`,
            role: 'model',
            content: 'The RAG service returned an empty response. Please try asking again.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            isError: true,
          },
        ]);
        return;
      }

      if (typeof data.session_id === 'string' && data.session_id.trim() && data.session_id !== sessionId) {
        setSessionId(data.session_id.trim());
      }

      const normalizedSources = normalizeClientSources(data.sources);

      const aiMessageItem: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'model',
        content: aiReply,
        sources: normalizedSources.length > 0 ? normalizedSources : undefined,
        metadata: data.metadata && Object.keys(data.metadata).length > 0 ? data.metadata : undefined,
        timestamp: data.timestamp || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, aiMessageItem]);
    } catch (err: any) {
      console.warn('VIDYA Chat error:', err);
      const errMsg =
        err instanceof Error && err.message
          ? `Connection error: ${err.message}`
          : "Sorry, I couldn't reach the VIDYA server right now. Please check your connection and try again.";
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          role: 'model',
          content: errMsg,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  // Quick Action questions
  const getQuickQuestions = (): string[] => {
    if (role === 'student') {
      const riskText = student?.Risk_Level ? `Why is my risk level ${student.Risk_Level}?` : 'Why is my risk level low/medium/high?';
      return [
        'How am I performing?',
        'What should I improve?',
        'Create my study plan',
        riskText,
        'What are my weak subjects?',
        'How can I improve my score?',
      ];
    }

    if (role === 'teacher') {
      return [
        'Which students need attention?',
        'What are common weak subjects?',
        'How can we improve attendance?',
        'Suggest classroom interventions',
      ];
    }

    if (role === 'admin') {
      return [
        'How is the institution performing?',
        'How many students are high risk?',
        'What areas need attention?',
        'Summarize student risk levels',
      ];
    }

    // Guest / Everyone
    return [
      'Assess my study habits',
      'How does VIDYA predict risk?',
      'Create a daily study schedule',
      'How to reduce exam stress?',
    ];
  };

  // Reset / Clear chat and start a fresh RAG session
  const handleClearChat = () => {
    setSessionId(createChatSessionId());
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        role: 'model',
        content: getInitialWelcome(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  // Safely render inline **bold** segments without raw HTML injection
  const renderInlineBold = (str: string): React.ReactNode => {
    const parts = str.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <strong key={i} className="font-semibold text-slate-900">
            {part.slice(2, -2)}
          </strong>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  // Render markdown-like text with bolding, bullet points, and markdown table conversion
  const renderFormattedContent = (content: string) => {
    const lines = content.split('\n');
    const processedLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        processedLines.push('');
        continue;
      }

      // Convert markdown table rows (| Col1 | Col2 |) into simple Label: Value format
      if (line.startsWith('|') && line.endsWith('|')) {
        const cells = line.split('|').map((c) => c.trim()).filter(Boolean);
        if (cells.length >= 2) {
          const key = cells[0].replace(/^[\s*_-]+|[\s*_-]+$/g, '');
          const val = cells[1].replace(/^[\s*_-]+|[\s*_-]+$/g, '');
          if (key && !key.includes('---') && !val.includes('---')) {
            processedLines.push(`${key}: ${val}`);
          }
        }
        continue;
      }

      processedLines.push(lines[i]);
    }

    return (
      <div className="space-y-1.5 text-xs sm:text-[13px] leading-relaxed font-sans text-slate-800 break-words overflow-hidden">
        {processedLines.map((line, idx) => {
          const trimmed = line.trim();
          if (!trimmed) {
            return <div key={idx} className="h-1" />;
          }

          // Bullet point
          if (trimmed.startsWith('• ') || trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
            const textAfterBullet = trimmed.slice(2);
            return (
              <div key={idx} className="flex items-start gap-2 pl-0.5 break-words">
                <span className="text-blue-500 font-bold shrink-0 mt-0.5">•</span>
                <span className="break-words">{renderInlineBold(textAfterBullet)}</span>
              </div>
            );
          }

          // Numbered item (e.g. 1. 2. 3.)
          const numMatch = trimmed.match(/^(\d+)\.\s+(.*)/);
          if (numMatch) {
            return (
              <div key={idx} className="flex items-start gap-2 pl-0.5 break-words">
                <span className="text-blue-600 font-mono text-xs font-semibold shrink-0">{numMatch[1]}.</span>
                <span className="break-words">{renderInlineBold(numMatch[2])}</span>
              </div>
            );
          }

          return <p key={idx} className="break-words">{renderInlineBold(trimmed)}</p>;
        })}
      </div>
    );
  };

  return (
    <>
      {/* ================= FLOATING CHAT BUTTON ================= */}
      {!isOpen && (
        <button
          onClick={() => {
            setIsOpen(true);
            setIsMinimized(false);
          }}
          className="fixed bottom-6 right-6 z-40 flex items-center justify-center w-14 h-14 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg hover:shadow-xl transition-all duration-200 cursor-pointer active:scale-95 group focus:outline-none focus:ring-4 focus:ring-blue-500/20"
          title="Open VIDYA AI Learning Assistant"
          aria-label="Open VIDYA AI Learning Assistant"
        >
          {/* Subtle VIDYA logo branding + online pulse */}
          <div className="relative flex items-center justify-center">
            <VidyaLogo size="xs" variant="white" iconOnly={true} />
            <span className="absolute -top-1.5 -right-2 flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500 border-2 border-white" />
            </span>
          </div>
        </button>
      )}

      {/* ================= MINIMIZED PILL ================= */}
      {isOpen && isMinimized && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200 shadow-xl text-slate-800 transition-all">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setIsMinimized(false)}>
            <VidyaLogo size="xs" iconOnly={true} />
            <div className="flex flex-col text-left">
              <span className="text-xs font-semibold leading-tight">VIDYA AI</span>
              <span className="text-[10px] text-emerald-600 font-medium leading-none">● Online</span>
            </div>
          </div>
          <button
            onClick={() => setIsMinimized(false)}
            className="p-1 hover:bg-slate-100 rounded text-slate-500 cursor-pointer ml-1"
            title="Expand"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIsOpen(false)}
            className="p-1 hover:bg-slate-100 rounded text-slate-500 cursor-pointer"
            title="Close"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* ================= FULL CHAT PANEL ================= */}
      {isOpen && !isMinimized && (
        <div
          className="fixed bottom-6 right-6 z-40 w-[380px] max-w-[calc(100vw-24px)] h-[600px] max-h-[calc(100vh-90px)] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-200"
          role="dialog"
          aria-label="VIDYA AI Learning Assistant"
        >
          {/* Header */}
          <div className="px-4 py-3 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <VidyaLogo size="xs" iconOnly={true} />
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-slate-900 tracking-tight leading-none">VIDYA AI</h3>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-600">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Online
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 font-normal leading-tight mt-0.5">Learning Assistant</span>
              </div>
            </div>

            {/* Header controls */}
            <div className="flex items-center gap-1 text-slate-400">
              <button
                onClick={handleClearChat}
                className="p-1.5 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsMinimized(true)}
                className="p-1.5 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Minimize"
                aria-label="Minimize"
              >
                <Minus className="w-4 h-4" />
              </button>
              <button
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                title="Close"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Chat Stream (Scrollable) */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/50">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  {/* Sender label for AI */}
                  {!isUser && (
                    <div className="flex items-center gap-1 mb-1 pl-1 text-[11px] font-semibold text-slate-500">
                      <Sparkles className="w-3 h-3 text-blue-600" />
                      <span>VIDYA AI</span>
                      <span className="text-[10px] text-slate-400 font-normal ml-1">
                        {msg.timestamp}
                      </span>
                    </div>
                  )}

                  {/* Message Bubble */}
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] shadow-xs ${
                      isUser
                        ? 'bg-blue-50 text-slate-800 border border-blue-100 rounded-br-xs'
                        : msg.isError
                        ? 'bg-red-50/90 text-red-800 border border-red-200 rounded-tl-xs'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                    ) : msg.isError ? (
                      <div className="flex items-start gap-2 text-xs leading-relaxed text-red-800">
                        <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      </div>
                    ) : (
                      <>
                        {renderFormattedContent(msg.content)}

                        {/* Actual Source Citations returned by FastAPI RAG */}
                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <BookOpen className="w-3 h-3 text-blue-600" />
                                Sources ({msg.sources.length})
                              </span>
                              {msg.metadata?.intent && (
                                <span className="font-mono text-[9px] text-slate-400 normal-case">
                                  {msg.metadata.intent}
                                </span>
                              )}
                            </div>
                            <ul className="space-y-1.5">
                              {msg.sources.map((src, sIdx) => (
                                <li
                                  key={`${msg.id}-src-${sIdx}`}
                                  className="rounded-lg bg-slate-50 border border-slate-200/70 px-2.5 py-1.5 text-[11px] text-slate-700"
                                >
                                  <div className="font-medium text-slate-800 leading-snug break-words">
                                    {src.title}
                                  </div>
                                  {(src.subject ||
                                    src.page !== undefined ||
                                    src.chunkIndex !== undefined ||
                                    src.score !== undefined) && (
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-slate-500 font-mono">
                                      {src.subject && <span>{src.subject}</span>}
                                      {src.page !== undefined && <span>p. {src.page}</span>}
                                      {src.chunkIndex !== undefined && <span>chunk #{src.chunkIndex}</span>}
                                      {src.score !== undefined && <span>score: {src.score}</span>}
                                    </div>
                                  )}
                                  {src.snippet && (
                                    <p className="mt-1 text-[10.5px] text-slate-500 leading-snug line-clamp-2">
                                      {src.snippet}
                                    </p>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Optional retrieval metadata when returned without source list */}
                        {(!msg.sources || msg.sources.length === 0) &&
                          (msg.metadata?.intent || msg.metadata?.confidence !== undefined) && (
                            <div className="mt-2 pt-1.5 border-t border-slate-100 flex flex-wrap items-center gap-2 text-[10px] text-slate-400 font-mono">
                              {msg.metadata?.intent && <span>route: {msg.metadata.intent}</span>}
                              {msg.metadata?.confidence !== undefined && (
                                <span>confidence: {String(msg.metadata.confidence)}</span>
                              )}
                            </div>
                          )}
                      </>
                    )}
                  </div>

                  {/* User timestamp */}
                  {isUser && (
                    <span className="text-[10px] text-slate-400 mt-1 pr-1">
                      {msg.timestamp}
                    </span>
                  )}
                </div>
              );
            })}

            {/* Typing / Loading indicator */}
            {isLoading && (
              <div className="flex flex-col items-start">
                <div className="flex items-center gap-1 mb-1 pl-1 text-[11px] font-semibold text-slate-500">
                  <Sparkles className="w-3 h-3 text-blue-600 animate-spin" />
                  <span>VIDYA AI</span>
                </div>
                <div className="bg-white border border-slate-200/80 rounded-2xl rounded-tl-xs px-3.5 py-2.5 text-xs text-slate-600 flex items-center gap-2 shadow-xs">
                  <span>VIDYA AI is thinking...</span>
                  <span className="flex gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </span>
                </div>
              </div>
            )}

            {/* Quick Action Buttons (shown prominently after initial welcome) */}
            {messages.length <= 2 && !isLoading && (
              <div className="pt-2">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-[0.14em] mb-2 pl-1 font-mono">
                  Suggested Inquiries
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {getQuickQuestions().map((q, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleSendMessage(q)}
                      className="text-left text-xs bg-white hover:bg-slate-50 hover:text-blue-600 hover:border-blue-200 text-slate-700 font-normal px-3 py-1.5 rounded-xl border border-slate-200/90 shadow-2xs transition-all cursor-pointer active:scale-98"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick chip bar when conversation is ongoing */}
          {messages.length > 2 && !isLoading && (
            <div className="px-3 py-1.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto no-scrollbar text-xs">
              <span className="text-[10px] text-slate-400 font-medium font-mono uppercase shrink-0">Try:</span>
              {getQuickQuestions().slice(0, 3).map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => handleSendMessage(q)}
                  className="whitespace-nowrap px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 hover:text-blue-600 hover:border-blue-200 transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          )}

          {/* Chat Input */}
          <div className="p-3 bg-white border-t border-slate-100">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end gap-2"
            >
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  rows={1}
                  placeholder="Ask VIDYA AI anything about your learning..."
                  className="w-full resize-none text-xs sm:text-[13px] bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 text-slate-800 placeholder-slate-400 max-h-24 leading-normal"
                />
              </div>

              <button
                type="submit"
                disabled={!inputMessage.trim() || isLoading}
                className={`p-2.5 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                  inputMessage.trim() && !isLoading
                    ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs active:scale-95'
                    : 'bg-slate-100 text-slate-300 cursor-not-allowed'
                }`}
                title="Send message"
                aria-label="Send message"
              >
                <ArrowRight className="w-4 h-4 font-bold" />
              </button>
            </form>

            <div className="mt-1.5 text-center">
              <span className="font-serif italic text-[11px] text-slate-400">
                VIDYA — Learn Smarter. Grow Better.
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
