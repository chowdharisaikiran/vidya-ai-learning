import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UnlinkedTeacherCard } from '../../components/common/UnlinkedTeacherCard';
import {
  FileText,
  Sparkles,
  Plus,
  CheckCircle2,
  Clock,
  Award,
  Users,
  RefreshCw,
  BookOpen,
  Send,
  AlertCircle,
  Eye,
  Check
} from 'lucide-react';

interface Assessment {
  id: string;
  title: string;
  subject: string;
  topic: string;
  difficulty: string;
  question_count: number;
  time_limit_mins: number;
  assigned_class: string;
  created_at: string;
}

interface Question {
  question_text: string;
  question_type: string;
  options?: string[];
  correct_answer: string;
  explanation: string;
  source_reference: string;
}

interface Submission {
  id: string;
  student_id: number;
  student_name?: string;
  score: number;
  max_score: number;
  submitted_at: string;
}

export const TeacherAssessmentsView: React.FC = () => {
  const { user } = useAuth();
  const staffId = user?.staffId;

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // AI Quiz Generation Form State
  const [showCreateModal, setShowCreateModal] = useState<boolean>(false);
  const [title, setTitle] = useState<string>('');
  const [subject, setSubject] = useState<string>('Python Programming');
  const [topic, setTopic] = useState<string>('Functions and Data Structures');
  const [difficulty, setDifficulty] = useState<string>('Medium');
  const [questionCount, setQuestionCount] = useState<number>(5);
  const [timeLimitMins, setTimeLimitMins] = useState<number>(30);
  const [assignedClass, setAssignedClass] = useState<string>('Grade 11-A');
  const [generatingAI, setGeneratingAI] = useState<boolean>(false);
  const [generatedQuestions, setGeneratedQuestions] = useState<Question[]>([]);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // Selected Assessment Submissions View
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string | null>(null);
  const [selectedSubmissions, setSelectedSubmissions] = useState<Submission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState<boolean>(false);

  const fetchAssessments = async () => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch('/api/assessments', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setAssessments(data.assessments || []);
      } else {
        setError(data.error || 'Failed to load assessments.');
      }
    } catch (err: any) {
      setError(err?.message || 'Error fetching assessments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssessments();
  }, []);

  const handleGenerateAIQuestions = async () => {
    if (!subject || !topic) {
      alert('Please enter a subject and topic for AI quiz generation.');
      return;
    }
    setGeneratingAI(true);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch('/api/assessments/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          subject,
          topic,
          difficulty,
          questionCount: Number(questionCount),
          questionType: 'mcq',
        }),
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.questions)) {
        setGeneratedQuestions(data.questions);
      } else {
        alert(data.error || 'Failed to generate AI questions.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error communicating with AI service.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handlePublishAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      alert('Please enter an assessment title.');
      return;
    }
    if (generatedQuestions.length === 0) {
      alert('Please generate AI quiz questions before publishing.');
      return;
    }

    setSubmitting(true);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch('/api/assessments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title,
          subject,
          topic,
          difficulty,
          timeLimitMins,
          assignedClass,
          questions: generatedQuestions,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCreateModal(false);
        setTitle('');
        setGeneratedQuestions([]);
        fetchAssessments();
      } else {
        alert(data.error || 'Failed to publish assessment.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error saving assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewSubmissions = async (assessmentId: string) => {
    setSelectedAssessmentId(assessmentId);
    setLoadingSubmissions(true);
    try {
      const token = localStorage.getItem('supabase.auth.token') || '';
      const res = await fetch(`/api/assessments/${assessmentId}/submissions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedSubmissions(data.submissions || []);
      } else {
        setSelectedSubmissions([]);
      }
    } catch {
      setSelectedSubmissions([]);
    } finally {
      setLoadingSubmissions(false);
    }
  };

  if (!staffId) {
    return <UnlinkedTeacherCard title="AI-Powered Quizzes & Assessments" />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-200">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Award className="w-6 h-6 text-violet-600" />
            <span>AI-Powered Quizzes & Assessments</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Generate RAG-grounded quizzes, assign tests to cohorts, and review student grades.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchAssessments}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold border border-slate-200 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-violet-600 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create AI Quiz</span>
          </button>
        </div>
      </div>

      {loading && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <RefreshCw className="w-8 h-8 text-violet-600 animate-spin mx-auto" />
          <h4 className="text-sm font-semibold text-slate-800">Loading Assessments...</h4>
        </div>
      )}

      {!loading && assessments.length === 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center space-y-3">
          <FileText className="w-10 h-10 text-slate-400 mx-auto" />
          <h4 className="text-sm font-bold text-slate-800">No Assessments Created Yet</h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Click 'Create AI Quiz' above to generate RAG-grounded assessments for your students using Gemini.
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="mt-2 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold cursor-pointer"
          >
            Create First AI Quiz
          </button>
        </div>
      )}

      {!loading && assessments.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {assessments.map((a) => (
            <div key={a.id} className="bg-white rounded-3xl border border-slate-200/80 p-5 space-y-4 shadow-xs hover:border-violet-300 transition-all">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-100">
                    {a.subject}
                  </span>
                  <h3 className="text-sm font-bold text-slate-900 mt-2">{a.title}</h3>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-100">
                  {a.difficulty}
                </span>
              </div>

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
                  <span className="font-medium text-slate-800">{a.assigned_class}</span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <span className="text-[10px] text-slate-400">Created: {new Date(a.created_at).toLocaleDateString()}</span>
                <button
                  onClick={() => handleViewSubmissions(a.id)}
                  className="px-3 py-1.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-semibold transition-all flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Submissions</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Selected Assessment Submissions Modal */}
      {selectedAssessmentId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-violet-600" />
                <span>Student Submissions & Scores</span>
              </h3>
              <button
                onClick={() => setSelectedAssessmentId(null)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {loadingSubmissions ? (
              <div className="py-12 text-center">
                <RefreshCw className="w-6 h-6 text-violet-600 animate-spin mx-auto" />
                <p className="text-xs text-slate-500 mt-2">Loading submissions...</p>
              </div>
            ) : selectedSubmissions.length === 0 ? (
              <div className="py-12 text-center text-slate-500 text-xs">
                No student submissions recorded yet for this assessment.
              </div>
            ) : (
              <div className="space-y-3">
                {selectedSubmissions.map((sub) => (
                  <div key={sub.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                    <div>
                      <h4 className="text-xs font-bold text-slate-900">{sub.student_name}</h4>
                      <span className="text-[10px] text-slate-500">Student ID: #{sub.student_id} • Submitted: {new Date(sub.submitted_at).toLocaleString()}</span>
                    </div>
                    <div className="text-right">
                      <span className={`text-xs font-black px-2.5 py-1 rounded-full ${sub.score >= 70 ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' : 'bg-amber-50 text-amber-700 border border-amber-100'}`}>
                        {sub.score}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create AI Quiz Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 space-y-5 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-violet-600" />
                <span>Create AI-Powered Quiz (RAG Grounded)</span>
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-slate-400 hover:text-slate-700 text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePublishAssessment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Assessment Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Python Functions & Modules Mastery Quiz"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject</label>
                  <select
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none bg-white"
                  >
                    <option value="Python Programming">Python Programming</option>
                    <option value="Database Management Systems">Database Management Systems</option>
                    <option value="Machine Learning">Machine Learning</option>
                    <option value="Data Structures">Data Structures</option>
                    <option value="Statistics">Statistics</option>
                    <option value="Computer Networks">Computer Networks</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Topic / Concept Focus</label>
                  <input
                    type="text"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder="e.g., Recursion and Lambdas"
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none bg-white"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Questions Count</label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Time Limit (Mins)</label>
                  <input
                    type="number"
                    min="5"
                    max="120"
                    value={timeLimitMins}
                    onChange={(e) => setTimeLimitMins(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-violet-500 outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleGenerateAIQuestions}
                  disabled={generatingAI}
                  className="px-4 py-2.5 rounded-xl bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className={`w-4 h-4 ${generatingAI ? 'animate-spin' : ''}`} />
                  <span>{generatingAI ? 'Generating RAG Questions...' : 'Generate AI Questions'}</span>
                </button>

                <span className="text-xs text-slate-500 font-medium">
                  {generatedQuestions.length} Questions Generated
                </span>
              </div>

              {generatedQuestions.length > 0 && (
                <div className="space-y-3 max-h-60 overflow-y-auto p-3 bg-slate-50 rounded-2xl border border-slate-200">
                  {generatedQuestions.map((q, idx) => (
                    <div key={idx} className="bg-white p-3 rounded-xl border border-slate-200/80 space-y-1.5 text-xs">
                      <span className="font-bold text-violet-600">Q{idx + 1}: {q.question_text}</span>
                      <p className="text-emerald-700 font-medium">✓ Correct: {q.correct_answer}</p>
                      <span className="text-[10px] text-slate-400 block">Source: {q.source_reference}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || generatedQuestions.length === 0}
                  className="px-5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Publishing...' : 'Publish Assessment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
