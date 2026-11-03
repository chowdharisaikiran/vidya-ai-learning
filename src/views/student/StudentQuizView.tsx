import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Award,
  Clock,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Send,
  RefreshCw,
  ArrowLeft,
  Sparkles
} from 'lucide-react';

interface Assessment {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: string;
  question_count: number;
  time_limit_mins: number;
  assigned_class?: string;
  created_at: string;
}

interface Question {
  id: string;
  question_text: string;
  question_type: string;
  options?: string[];
  source_reference: string;
  explanation?: string;
}

export const StudentQuizView: React.FC = () => {
  const { user } = useAuth();
  const studentId = user?.studentId;

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [activeAssessment, setActiveAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loadingQuiz, setLoadingQuiz] = useState<boolean>(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [result, setResult] = useState<any | null>(null);

  const fetchAssessments = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch('/api/assessments', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAssessments(data.assessments || []);
      }
    } catch {
      setAssessments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  const handleStartQuiz = async (assessment: Assessment) => {
    setActiveAssessment(assessment);
    setLoadingQuiz(true);
    setAnswers({});
    setResult(null);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch(`/api/assessments/${assessment.id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setQuestions(data.questions || []);
      }
    } catch {
      setQuestions([]);
    } finally {
      setLoadingQuiz(false);
    }
  };

  const handleSelectAnswer = (questionId: string, answer: string) => {
    setAnswers((prev) => ({ ...prev, [questionId]: answer }));
  };

  const handleSubmitQuiz = async () => {
    if (!activeAssessment) return;
    setSubmitting(true);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch(`/api/assessments/${activeAssessment.id}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ answers }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data);
      } else {
        alert(data.error || 'Failed to submit quiz.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error submitting quiz.');
    } finally {
      setSubmitting(false);
    }
  };

  if (result) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto py-4">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-100">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-violet-600 px-3 py-1 rounded-full bg-violet-50">
              Assessment Completed
            </span>
            <h2 className="text-2xl font-black text-slate-900 mt-2">{activeAssessment?.title}</h2>
            <p className="text-xs text-slate-500 mt-1">
              Your answers have been securely graded and synced with your VIDYA academic profile.
            </p>
          </div>

          <div className="py-4 px-6 bg-slate-50 rounded-2xl inline-flex items-center gap-8 border border-slate-200/80 mx-auto">
            <div className="text-center">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Score</span>
              <span className="text-2xl font-black text-violet-600">{result.score}%</span>
            </div>
            <div className="h-8 w-px bg-slate-200"></div>
            <div className="text-center">
              <span className="text-slate-400 block text-[10px] uppercase font-bold tracking-wider">Correct</span>
              <span className="text-2xl font-black text-emerald-600">{result.correctCount} / {result.totalQuestions}</span>
            </div>
          </div>

          <div className="pt-4 flex justify-center gap-3">
            <button
              onClick={() => {
                setResult(null);
                setActiveAssessment(null);
                fetchAssessments();
              }}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
            >
              Return to Quizzes
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeAssessment) {
    return (
      <div className="space-y-6 max-w-3xl mx-auto py-2">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <button
            onClick={() => setActiveAssessment(null)}
            className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-200 transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-violet-600" />
            <span>Back to Quizzes</span>
          </button>
          <div className="flex items-center gap-3 text-xs font-semibold text-slate-600">
            <span className="flex items-center gap-1 bg-violet-50 text-violet-700 px-3 py-1 rounded-full border border-violet-100">
              <Clock className="w-3.5 h-3.5" />
              <span>{activeAssessment.time_limit_mins} Mins</span>
            </span>
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-3">
          <span className="text-[10px] font-bold uppercase tracking-wider text-violet-600 px-2.5 py-1 rounded-full bg-violet-50">
            {activeAssessment.subject}
          </span>
          <h2 className="text-xl font-black text-slate-900">{activeAssessment.title}</h2>
          <p className="text-xs text-slate-500">Topic: {activeAssessment.topic} • Difficulty: {activeAssessment.difficulty}</p>
        </div>

        {loadingQuiz ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
            <RefreshCw className="w-6 h-6 text-violet-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500">Loading quiz questions...</p>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center text-xs text-slate-500">
            No questions available for this assessment.
          </div>
        ) : (
          <div className="space-y-5">
            {questions.map((q, idx) => (
              <div key={q.id || idx} className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 shadow-xs">
                <div className="flex items-start justify-between gap-3">
                  <h4 className="text-sm font-bold text-slate-900">
                    Q{idx + 1}. {q.question_text}
                  </h4>
                  <span className="text-[10px] text-slate-400 shrink-0">Source: {q.source_reference}</span>
                </div>

                {Array.isArray(q.options) && q.options.length > 0 && (
                  <div className="space-y-2">
                    {q.options.map((opt, optIdx) => {
                      const isSelected = answers[q.id] === opt;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => handleSelectAnswer(q.id, opt)}
                          className={`w-full text-left p-3 rounded-2xl border text-xs font-medium transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? 'bg-violet-50 border-violet-500 text-violet-900 font-bold shadow-2xs'
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                          }`}
                        >
                          <span>{opt}</span>
                          {isSelected && <div className="w-2 h-2 rounded-full bg-violet-600"></div>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            <div className="pt-2 flex justify-end">
              <button
                onClick={handleSubmitQuiz}
                disabled={submitting}
                className="px-6 py-3 rounded-2xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <Send className={`w-4 h-4 ${submitting ? 'animate-bounce' : ''}`} />
                <span>{submitting ? 'Submitting Answers...' : 'Submit Assessment'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Award className="w-6 h-6 text-violet-600" />
            <span>Assigned Quizzes & Assessments</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Take instructor-assigned AI quizzes and track your subject performance.
          </p>
        </div>

        <button
          onClick={fetchAssessments}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold border border-slate-200 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-violet-600 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {loading && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-violet-600 animate-spin mx-auto" />
          <h4 className="text-sm font-semibold text-slate-800">Loading Assigned Quizzes...</h4>
        </div>
      )}

      {!loading && assessments.length === 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">No Quizzes Assigned Yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Your teachers have not published any assessments yet. Check back soon!
          </p>
        </div>
      )}

      {!loading && assessments.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assessments.map((a) => (
            <div key={a.id} className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4 shadow-xs hover:border-violet-300 transition-all flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-100">
                    {a.subject}
                  </span>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                    {a.difficulty}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>

                <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-2xl">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Topic</span>
                    <span className="font-medium text-slate-800 truncate block">{a.topic}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Questions</span>
                    <span className="font-medium text-slate-800">{a.question_count} Qs</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Time Limit</span>
                    <span className="font-medium text-slate-800">{a.time_limit_mins} mins</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Assigned Class</span>
                    <span className="font-medium text-slate-800">{a.assigned_class || 'All'}</span>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] text-slate-400">Published</span>
                <button
                  onClick={() => handleStartQuiz(a)}
                  className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Start Quiz</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
