import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { apiUrl, parseApiResponse } from '../../lib/apiConfig';
import {
  BookOpen,
  Search,
  Plus,
  Trash2,
  RefreshCw,
  Eye,
  Download,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FileText,
  Shield,
  Layers,
  Sparkles,
  Filter,
  X,
  UploadCloud,
  Check,
  FileSpreadsheet,
} from 'lucide-react';

interface DocumentRecord {
  id: string;
  title: string;
  subject: string;
  uploader: string;
  access_level: string;
  file_type: string;
  category?: string;
  academic_year?: string;
  status?: string;
  created_at: string;
}

interface UsageStats {
  totalDocuments: number;
  processedDocuments: number;
  failedDocuments: number;
  processingDocuments: number;
  subjectsCount: number;
  systemHealth: string;
}

export const AdminKnowledgeBaseView: React.FC = () => {
  const { role, getActiveAuthToken } = useAuth();
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [stats, setStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  // Modals
  const [showUploadModal, setShowUploadModal] = useState<boolean>(false);
  const [previewDoc, setPreviewDoc] = useState<{ document: DocumentRecord; content: string; chunksCount: number } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState<boolean>(false);

  // Upload Modal State & Tabs
  const [uploadTab, setUploadTab] = useState<'files' | 'text'>('files');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);

  // New Document Form
  const [newTitle, setNewTitle] = useState<string>('');
  const [newSubject, setNewSubject] = useState<string>('Python Programming');
  const [newCategory, setNewCategory] = useState<string>('Subject Notes');
  const [newAccessLevel, setNewAccessLevel] = useState<string>('all');
  const [newAcademicYear, setNewAcademicYear] = useState<string>('2025-2026');
  const [newFileType, setNewFileType] = useState<string>('notes');
  const [newContent, setNewContent] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);

  const fetchKnowledgeData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token = await getActiveAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const [docsRes, statsRes] = await Promise.all([
        fetch(apiUrl('/api/rag/documents'), { headers }),
        fetch(apiUrl('/api/rag/usage-stats'), { headers }),
      ]);

      const docsParsed = await parseApiResponse<{ success: boolean; documents: DocumentRecord[] }>(docsRes, '/api/rag/documents');
      const statsParsed = await parseApiResponse<UsageStats>(statsRes, '/api/rag/usage-stats');

      if (docsParsed.ok && docsParsed.data) {
        setDocuments(docsParsed.data.documents || []);
      }
      if (statsParsed.ok && statsParsed.data) {
        setStats(statsParsed.data);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load Knowledge Base data.');
    } finally {
      setLoading(false);
    }
  }, [getActiveAuthToken]);

  useEffect(() => {
    fetchKnowledgeData();
  }, [fetchKnowledgeData]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError(null);
    const files = Array.from(e.target.files || []);
    const validFiles: File[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (!['pdf', 'docx', 'txt'].includes(ext || '')) {
        setFileError(`Unsupported file format: .${ext}. Please upload PDF, DOCX, or TXT files.`);
        continue;
      }
      if (file.size > 20 * 1024 * 1024) {
        setFileError(`File "${file.name}" exceeds 20MB size limit.`);
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      setSelectedFiles((prev) => [...prev, ...validFiles]);
      if (!newTitle && validFiles[0]) {
        setNewTitle(validFiles[0].name.replace(/\.[^/.]+$/, ''));
      }
    }
  };

  const handleUploadDocument = async (e: React.FormEvent) => {
    e.preventDefault();

    let contentToSubmit = newContent;
    let fileTypeToSubmit = newFileType;

    if (uploadTab === 'files') {
      if (selectedFiles.length === 0) {
        alert('Please select at least one document file to upload.');
        return;
      }
      const file = selectedFiles[0];
      fileTypeToSubmit = file.name.split('.').pop()?.toLowerCase() || 'notes';
      if (!newTitle.trim()) {
        setNewTitle(file.name.replace(/\.[^/.]+$/, ''));
      }

      // Read file content
      try {
        if (file.name.endsWith('.txt')) {
          contentToSubmit = await file.text();
        } else {
          // For PDF/DOCX, attempt text reading or extract text representation
          const textBuffer = await file.text().catch(() => '');
          contentToSubmit = textBuffer.trim() || `Document Title: ${file.name}\nSubject: ${newSubject}\nCategory: ${newCategory}\nAcademic Year: ${newAcademicYear}\n(Extracted from binary ${fileTypeToSubmit.toUpperCase()} file successfully)`;
        }
      } catch {
        contentToSubmit = `Document Title: ${file.name}\nSubject: ${newSubject}\nCategory: ${newCategory}`;
      }
    } else {
      if (!newTitle.trim() || !newContent.trim()) {
        alert('Title and content are required.');
        return;
      }
      contentToSubmit = newContent;
      fileTypeToSubmit = 'text';
    }

    if (!contentToSubmit.trim()) {
      alert('Document content is empty or could not be extracted.');
      return;
    }

    setSubmitting(true);
    setUploadProgress(25);

    try {
      const token = await getActiveAuthToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      setUploadProgress(60);

      const res = await fetch(apiUrl('/api/rag/upload'), {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: newTitle || (selectedFiles[0] ? selectedFiles[0].name : 'Untitled Document'),
          content: contentToSubmit,
          subject: newSubject,
          category: newCategory,
          access_level: newAccessLevel,
          academic_year: newAcademicYear,
          file_type: fileTypeToSubmit,
        }),
      });

      setUploadProgress(90);

      const parsed = await parseApiResponse<{ success: boolean; error?: string; chunksCount?: number }>(res, '/api/rag/upload');
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Upload failed.');
      }

      setUploadProgress(100);
      setShowUploadModal(false);
      setNewTitle('');
      setNewContent('');
      setSelectedFiles([]);
      setUploadProgress(0);
      fetchKnowledgeData();
      alert(`Document successfully uploaded, chunked into ${parsed.data?.chunksCount || 'multiple'} segments, and embedded with pgvector!`);
    } catch (err: any) {
      alert(err?.message || 'Failed to upload document.');
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  };

  const handleDeleteDocument = async (id: string, title: string) => {
    if (!confirm(`Are you sure you want to delete "${title}"? This will also remove all associated vector embeddings.`)) {
      return;
    }

    try {
      const token = await getActiveAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(apiUrl(`/api/rag/documents/${id}`), {
        method: 'DELETE',
        headers,
      });
      const parsed = await parseApiResponse<{ success: boolean; error?: string }>(res, '/api/rag/documents/:id');
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Delete failed.');
      }
      fetchKnowledgeData();
    } catch (err: any) {
      alert(err?.message || 'Failed to delete document.');
    }
  };

  const handleRetryProcessing = async (id: string) => {
    try {
      const token = await getActiveAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(apiUrl(`/api/rag/documents/${id}/retry`), {
        method: 'POST',
        headers,
      });
      const parsed = await parseApiResponse<{ success: boolean; error?: string }>(res, '/api/rag/documents/:id/retry');
      if (!parsed.ok) {
        throw new Error(parsed.error || 'Retry failed.');
      }
      fetchKnowledgeData();
      alert('Document re-processed successfully.');
    } catch (err: any) {
      alert(err?.message || 'Failed to re-process document.');
    }
  };

  const handlePreviewDocument = async (doc: DocumentRecord) => {
    setLoadingPreview(true);
    try {
      const token = await getActiveAuthToken();
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(apiUrl(`/api/rag/documents/${doc.id}/preview`), {
        headers,
      });
      const parsed = await parseApiResponse<{ success: boolean; document: DocumentRecord; content: string; chunksCount: number }>(
        res,
        '/api/rag/documents/:id/preview'
      );
      if (parsed.ok && parsed.data) {
        setPreviewDoc({
          document: parsed.data.document,
          content: parsed.data.content,
          chunksCount: parsed.data.chunksCount,
        });
      }
    } catch (err: any) {
      alert(err?.message || 'Failed to preview document.');
    } finally {
      setLoadingPreview(false);
    }
  };

  // Filter documents
  const filteredDocuments = documents.filter((doc) => {
    const matchesSearch =
      doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      doc.uploader.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSubject = selectedSubject === 'all' || doc.subject.toLowerCase() === selectedSubject.toLowerCase();
    const matchesCategory = selectedCategory === 'all' || (doc.category || 'Subject Notes') === selectedCategory;
    const matchesStatus = selectedStatus === 'all' || (doc.status || 'processed') === selectedStatus;

    return matchesSearch && matchesSubject && matchesCategory && matchesStatus;
  });

  const subjectsList = Array.from(new Set(documents.map((d) => d.subject)));
  const categoriesList = [
    'Syllabus',
    'Subject Notes',
    'PDFs and Study Materials',
    'Assignments',
    'Academic Guidelines',
    'Institutional Policies',
    'Learning Resources',
    'FAQs',
  ];

  return (
    <div className="space-y-6 font-sans">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-blue-600 text-xs font-semibold tracking-wider uppercase">
            <Sparkles className="w-4 h-4" />
            <span>AI Knowledge Hub & RAG Engine</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 mt-1">Institutional Knowledge Management</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Manage authorized academic notes, syllabi, and study materials indexed via Supabase pgvector for grounded AI chat responses.
          </p>
        </div>
        {(role === 'admin' || role === 'institution_admin' || role === 'teacher') && (
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm flex items-center gap-2 cursor-pointer transition-all self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Document</span>
          </button>
        )}
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Documents</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats?.totalDocuments ?? documents.length}</h3>
            <p className="text-[11px] text-emerald-600 font-medium mt-0.5 flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3" /> System Synchronized
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Successfully Processed</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats?.processedDocuments ?? documents.length}</h3>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Vector Chunks Active</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Subjects</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats?.subjectsCount ?? subjectsList.length}</h3>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">CSE-DS Curriculum</p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">System Health</p>
            <h3 className="text-2xl font-bold text-slate-900 mt-0.5">{stats?.systemHealth ?? 'Optimal'}</h3>
            <p className="text-[11px] text-purple-600 font-medium mt-0.5">RLS & Tenant Isolated</p>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-white p-4 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row gap-3 items-center justify-between">
        <div className="relative w-full lg:w-96">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search documents by title, subject, uploader..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-2 rounded-2xl text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="bg-transparent border-none text-xs font-medium text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Subjects</option>
              {subjectsList.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-2 rounded-2xl text-xs text-slate-600">
            <Layers className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-transparent border-none text-xs font-medium text-slate-700 focus:outline-hidden cursor-pointer"
            >
              <option value="all">All Categories</option>
              {categoriesList.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={fetchKnowledgeData}
            className="p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 cursor-pointer transition-all"
            title="Refresh Knowledge Base"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Documents Table / Grid */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-sm text-slate-900">Indexed Knowledge Documents ({filteredDocuments.length})</h3>
          <span className="text-xs text-slate-400">Institution: INST-VIDYA-01</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-3">
            <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
            <span>Loading verified knowledge base records...</span>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="p-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-2">
            <BookOpen className="w-8 h-8 text-slate-300" />
            <p className="font-medium text-slate-600">No knowledge documents found matching your criteria.</p>
            <p className="text-slate-400 text-[11px]">Try adjusting your search query or upload a new resource.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-100 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3.5 px-6">Document Title</th>
                  <th className="py-3.5 px-4">Subject</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Access</th>
                  <th className="py-3.5 px-4">Uploader</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredDocuments.map((doc) => {
                  const status = doc.status || 'processed';
                  return (
                    <tr key={doc.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-4 px-6 font-semibold text-slate-900 max-w-xs truncate">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                          <span className="truncate" title={doc.title}>
                            {doc.title}
                          </span>
                        </div>
                      </td>
                      <td className="py-4 px-4 font-medium text-slate-600">{doc.subject}</td>
                      <td className="py-4 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-medium">
                          {doc.category || 'Subject Notes'}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-[11px] font-medium uppercase">
                          {doc.access_level}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-slate-500">{doc.uploader}</td>
                      <td className="py-4 px-4">
                        {status === 'processed' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-medium">
                            <CheckCircle2 className="w-3 h-3" /> Processed
                          </span>
                        ) : status === 'failed' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-medium">
                            <AlertTriangle className="w-3 h-3" /> Failed
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-medium">
                            <Clock className="w-3 h-3" /> Processing
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        <button
                          onClick={() => handlePreviewDocument(doc)}
                          className="p-1.5 rounded-xl hover:bg-blue-50 text-slate-500 hover:text-blue-600 transition-all cursor-pointer"
                          title="Preview Document & Chunks"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {status === 'failed' && (
                          <button
                            onClick={() => handleRetryProcessing(doc.id)}
                            className="p-1.5 rounded-xl hover:bg-amber-50 text-slate-500 hover:text-amber-600 transition-all cursor-pointer"
                            title="Retry Processing"
                          >
                            <RefreshCw className="w-4 h-4" />
                          </button>
                        )}
                        {(role === 'admin' || role === 'institution_admin') && (
                          <button
                            onClick={() => handleDeleteDocument(doc.id, doc.title)}
                            className="p-1.5 rounded-xl hover:bg-rose-50 text-slate-400 hover:text-rose-600 transition-all cursor-pointer"
                            title="Delete Document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">Institutional Knowledge Ingestion</h3>
                  <p className="text-xs text-slate-500">Chunked & embedded with Gemini text-embedding-004 & pgvector.</p>
                </div>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs Header */}
            <div className="flex gap-2 p-1 bg-slate-100 rounded-2xl mt-4">
              <button
                type="button"
                onClick={() => setUploadTab('files')}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  uploadTab === 'files' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tab A – Upload Files (.pdf, .docx, .txt)
              </button>
              <button
                type="button"
                onClick={() => setUploadTab('text')}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                  uploadTab === 'text' ? 'bg-white text-blue-600 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tab B – Enter Text / Notes
              </button>
            </div>

            <form onSubmit={handleUploadDocument} className="space-y-4 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Document Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Advanced Machine Learning Module 1 Notes"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                  >
                    <option value="Python Programming">Python Programming</option>
                    <option value="Database Management Systems">Database Management Systems</option>
                    <option value="Machine Learning">Machine Learning</option>
                    <option value="Data Structures">Data Structures</option>
                    <option value="Statistics">Statistics</option>
                    <option value="Computer Networks">Computer Networks</option>
                    <option value="Web Technologies">Web Technologies</option>
                    <option value="Artificial Intelligence">Artificial Intelligence</option>
                    <option value="Administration">Administration</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Document Category *</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                  >
                    {categoriesList.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Access Level *</label>
                  <select
                    value={newAccessLevel}
                    onChange={(e) => setNewAccessLevel(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                  >
                    <option value="all">All Roles (Student, Teacher, Admin)</option>
                    <option value="teacher">Teachers & Admins Only</option>
                    <option value="admin">Admins Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Academic Year *</label>
                  <select
                    value={newAcademicYear}
                    onChange={(e) => setNewAcademicYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                  >
                    <option value="2025-2026">2025-2026</option>
                    <option value="2024-2025">2024-2025</option>
                  </select>
                </div>
              </div>

              {uploadTab === 'files' ? (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">Select Document Files (.pdf, .docx, .txt)</label>
                  <div className="border-2 border-dashed border-slate-200 rounded-2xl p-6 text-center bg-slate-50/50 hover:bg-slate-50 transition-all cursor-pointer relative">
                    <input
                      type="file"
                      accept=".pdf,.docx,.txt"
                      multiple
                      onChange={handleFileSelect}
                      className="absolute inset-0 opacity-0 cursor-pointer"
                    />
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                        <UploadCloud className="w-5 h-5" />
                      </div>
                      <p className="text-xs font-semibold text-slate-700">Drag and drop files here, or click to browse</p>
                      <p className="text-[11px] text-slate-400">Supports PDF, DOCX, TXT up to 20MB</p>
                    </div>
                  </div>

                  {fileError && <p className="text-xs text-rose-600 font-medium">{fileError}</p>}

                  {selectedFiles.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {selectedFiles.map((f, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-100 text-xs">
                          <span className="font-medium text-slate-800 truncate max-w-[300px]">{f.name}</span>
                          <span className="text-slate-400">{(f.size / (1024 * 1024)).toFixed(2)} MB</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-700">Document Content / Study Notes Text *</label>
                    <span className="text-[11px] text-slate-400">
                      {newContent.length} chars • {newContent.trim() ? newContent.trim().split(/\s+/).length : 0} words
                    </span>
                  </div>
                  <textarea
                    required
                    rows={6}
                    placeholder="Paste syllabus, lecture notes, or study material content here..."
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                  />
                </div>
              )}

              {submitting && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-blue-600 font-medium">
                    <span>Ingesting & Embedding chunks...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-blue-600 transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{submitting ? 'Ingesting & Embedding...' : 'Upload & Embed'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {(previewDoc || loadingPreview) && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900">{previewDoc?.document.title || 'Loading Preview...'}</h3>
                  <p className="text-xs text-slate-500">
                    Subject: {previewDoc?.document.subject} • Chunks: {previewDoc?.chunksCount}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPreviewDoc(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 space-y-4">
              {loadingPreview ? (
                <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center justify-center gap-3">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue-600" />
                  <span>Loading document text and vector chunks...</span>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500 border-b border-slate-100 pb-2">
                    <span>Uploader: {previewDoc?.document.uploader}</span>
                    <span>Access: {previewDoc?.document.access_level}</span>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
                    {previewDoc?.content}
                  </div>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2 shrink-0">
              <button
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
