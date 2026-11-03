import React, { useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  ShieldCheck,
  Users,
  Sparkles,
  CheckCircle2,
  Award,
  HelpCircle,
  X,
  FileText
} from 'lucide-react';

interface UserDocumentationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UserDocumentationModal: React.FC<UserDocumentationModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<'overview' | 'admin' | 'teacher' | 'student' | 'rag' | 'pricing'>('overview');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-violet-600 text-white flex items-center justify-center shadow-sm">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-black text-slate-900 tracking-tight">
                VIDYA Institutional User Manual &amp; Evaluation Guide
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                Version 3.8 • Learn Smarter. Grow Better.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/50 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body with Sidebar Navigation */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
          {/* Sidebar Nav */}
          <div className="w-full md:w-64 bg-slate-50/80 border-r border-slate-200 p-3 space-y-1 overflow-y-auto">
            <button
              onClick={() => setActiveSection('overview')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'overview' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>Platform Overview</span>
            </button>
            <button
              onClick={() => setActiveSection('admin')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'admin' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Institution Admin Guide</span>
            </button>
            <button
              onClick={() => setActiveSection('teacher')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'teacher' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Teacher Workspace</span>
            </button>
            <button
              onClick={() => setActiveSection('student')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'student' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>Student Portal</span>
            </button>
            <button
              onClick={() => setActiveSection('rag')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'rag' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>RAG &amp; AI Chatbot</span>
            </button>
            <button
              onClick={() => setActiveSection('pricing')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2.5 ${
                activeSection === 'pricing' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-200/50'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>Licensing &amp; Pricing</span>
            </button>
          </div>

          {/* Main Documentation Viewer */}
          <div className="flex-1 p-6 overflow-y-auto space-y-5 text-slate-700 text-xs sm:text-sm font-serif">
            {activeSection === 'overview' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Introduction</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Welcome to VIDYA — Learn Smarter. Grow Better.
                </h2>
                <p className="leading-relaxed text-slate-600 font-serif">
                  VIDYA is an enterprise-grade EdTech intelligence platform designed to integrate student academic performance, attendance, study habits, and AI-powered predictive risk modeling into a unified institutional workspace.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <h4 className="font-bold text-slate-900 text-xs">For Students</h4>
                    <p className="text-xs text-slate-600 leading-relaxed font-serif">
                      Real-time GPA tracking, attendance health, AI study plans, and RAG-grounded tutoring.
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <h4 className="font-bold text-slate-900 text-xs">For Educators</h4>
                    <p className="text-xs text-slate-600 leading-relaxed font-serif">
                      Assigned cohort tracking, early warning risk detection, and one-click intervention logs.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeSection === 'admin' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Governance</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Institution Admin &amp; Dean Console
                </h2>
                <p className="leading-relaxed text-slate-600 font-serif">
                  Institution administrators oversee department analytics, faculty-class assignments, user roles, knowledge base documents, and subscription quotas.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
                  <li><strong>User &amp; Role Management:</strong> Grant or revoke educator and student permissions securely.</li>
                  <li><strong>Faculty Assignments:</strong> Map educators to specific grade cohorts and classes.</li>
                  <li><strong>Knowledge Base Uploader:</strong> Upload institutional syllabi and subject notes for vector pgvector embedding.</li>
                  <li><strong>Subscription Management:</strong> Upgrade between Basic, Professional, and Enterprise licensing tiers.</li>
                </ul>
              </div>
            )}

            {activeSection === 'teacher' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Educator Workspace</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Teacher Cohort &amp; Intervention Management
                </h2>
                <p className="leading-relaxed text-slate-600 font-serif">
                  Educators have direct access to their assigned student cohorts, attendance drops, and risk alerts.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
                  <li><strong>Cohort Risk View:</strong> Instantly identify students classified under Moderate or High Risk.</li>
                  <li><strong>AI Quiz Generator:</strong> Automatically create RAG-grounded assessments for any subject and topic.</li>
                  <li><strong>Intervention Tracking:</strong> Record academic support notes, follow-up dates, and resolution outcomes.</li>
                  <li><strong>Direct Messaging:</strong> Send secure academic messages to students within your assigned classes.</li>
                </ul>
              </div>
            )}

            {activeSection === 'student' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Learner Experience</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Student Portal &amp; Personalized Assistant
                </h2>
                <p className="leading-relaxed text-slate-600 font-serif">
                  Students can track their personal academic trajectories, attendance health, and subject proficiency without exposing peers' records.
                </p>
                <ul className="space-y-2 text-xs text-slate-700 list-disc pl-5">
                  <li><strong>My Performance:</strong> Subject-wise marks, quiz averages, and attendance graphs.</li>
                  <li><strong>AI Recommendations:</strong> Bespoke weekly study schedules tailored to individual learning styles.</li>
                  <li><strong>Quizzes &amp; Tests:</strong> Attempt instructor-assigned AI quizzes with live timers and instant grading.</li>
                </ul>
              </div>
            )}

            {activeSection === 'rag' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Artificial Intelligence</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  RAG Knowledge Retrieval &amp; Chatbot
                </h2>
                <p className="leading-relaxed text-slate-600 font-serif">
                  VIDYA integrates Retrieval-Augmented Generation (RAG) using Supabase `pgvector` similarity search (`match_document_chunks`) and Gemini 3.8 Flash.
                </p>
                <p className="leading-relaxed text-slate-600 font-serif">
                  Every AI response is strictly grounded in authorized institutional documents with source citations displayed beneath each answer.
                </p>
              </div>
            )}

            {activeSection === 'pricing' && (
              <div className="space-y-4 font-sans">
                <span className="text-xs font-mono uppercase tracking-wider text-violet-600 font-bold">Licensing</span>
                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Centralized Subscription Catalog
                </h2>
                <div className="space-y-3 text-xs text-slate-700">
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <strong>Basic Plan:</strong> ₹49,990 / year • Up to 250 students • Essential academic tracking &amp; automated attendance.
                  </div>
                  <div className="p-3 rounded-2xl bg-indigo-50 border border-indigo-200">
                    <strong>Professional Plan:</strong> ₹1,19,990 / year • Up to 750 students • AI risk prediction, ML intervention engine &amp; priority support.
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
                    <strong>Enterprise Plan:</strong> ₹2,99,990 / year • Up to 2,500 students • Multi-department governance, dedicated database &amp; RLS.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs text-slate-500">
          <span>VIDYA EdTech Evaluation Suite</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold cursor-pointer"
          >
            Close Manual
          </button>
        </div>
      </div>
    </div>
  );
};
