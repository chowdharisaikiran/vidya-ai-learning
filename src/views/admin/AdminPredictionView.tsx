import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  fetchAllPredictionRecordsWithStatus,
  DatabasePredictionRow,
  GroundTruthOutcomeRow,
  ModelEvaluationMetricsResult,
  fetchGroundTruthOutcomes,
  createGroundTruthOutcome,
  deleteGroundTruthOutcome,
  fetchModelEvaluationMetrics,
  validateGroundTruthBulk,
  importGroundTruthBulk,
  diagnoseGroundTruthDatabase,
  GroundTruthDiagnosisReport,
} from '../../services/vidyaDatabaseService';
import { RiskBadge } from '../../components/charts/RiskBadge';
import { RiskLevel } from '../../types';
import {
  Binary,
  Database,
  Layers,
  Sparkles,
  RefreshCw,
  AlertTriangle,
  Info,
  Clock,
  ShieldCheck,
  Search,
  Filter,
  CheckCircle2,
  HelpCircle,
  FileText,
  Activity,
  ArrowRight,
} from 'lucide-react';

export const AdminPredictionView: React.FC = () => {
  const { allStudents } = useAuth();
  const [predictions, setPredictions] = useState<DatabasePredictionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filtering for prediction explorer
  const [search, setSearch] = useState('');
  const [selectedRisk, setSelectedRisk] = useState<string>('all');
  const [selectedModel, setSelectedModel] = useState<string>('all');

  const loadPredictions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAllPredictionRecordsWithStatus();
      if (res.error) {
        setError(res.error);
        setPredictions([]);
      } else {
        setPredictions(res.predictions || []);
        setError(null);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch predictions from public.predictions.');
      setPredictions([]);
    } finally {
      setLoading(false);
    }
  };

  const [groundTruths, setGroundTruths] = useState<GroundTruthOutcomeRow[]>([]);
  const [evalMetrics, setEvalMetrics] = useState<ModelEvaluationMetricsResult | null>(null);
  const [gtLoading, setGtLoading] = useState(false);
  const [showGtForm, setShowGtForm] = useState(false);
  const [gtStudentId, setGtStudentId] = useState('1001');
  const [gtSubjectId, setGtSubjectId] = useState('SUB-101');
  const [gtExamDate, setGtExamDate] = useState(new Date().toISOString().split('T')[0]);
  const [gtActualMarks, setGtActualMarks] = useState('75');
  const [gtOutcomeLabel, setGtOutcomeLabel] = useState('Not At Risk');
  const [gtSource, setGtSource] = useState('Official Institutional Exam Board');
  const [gtSubmitting, setGtSubmitting] = useState(false);
  const [gtNotice, setGtNotice] = useState<string | null>(null);

  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [bulkResult, setBulkResult] = useState<any | null>(null);
  const [bulkValidating, setBulkValidating] = useState(false);
  const [bulkImporting, setBulkImporting] = useState(false);

  const [diagnosisReport, setDiagnosisReport] = useState<GroundTruthDiagnosisReport | null>(null);
  const [diagnosing, setDiagnosing] = useState(false);

  const handleRunDiagnosis = async () => {
    setDiagnosing(true);
    try {
      const res = await diagnoseGroundTruthDatabase();
      if (res.success && res.report) {
        setDiagnosisReport(res.report);
      } else {
        alert(res.error || 'Diagnosis failed.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error running diagnosis.');
    } finally {
      setDiagnosing(false);
    }
  };

  const handleDownloadTemplate = () => {
    window.open('/api/admin/ground-truth/template', '_blank');
  };

  const handleValidateCsv = async () => {
    if (!bulkCsvText.trim()) {
      alert('Please paste or upload CSV data.');
      return;
    }
    setBulkValidating(true);
    try {
      const lines = bulkCsvText.trim().split('\n');
      if (lines.length < 2) {
        alert('CSV must contain header row and at least one data row.');
        setBulkValidating(false);
        return;
      }
      const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, ''));
      const rows = [];
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const vals = line.split(',').map((v) => v.trim().replace(/^"|"$/g, ''));
        const rowObj: any = {};
        headers.forEach((h, idx) => {
          rowObj[h] = vals[idx] !== undefined ? vals[idx] : '';
        });
        rows.push(rowObj);
      }

      const validationRes = await validateGroundTruthBulk(rows);
      setBulkResult(validationRes);
    } catch (err: any) {
      alert(err?.message || 'Error validating CSV data.');
    } finally {
      setBulkValidating(false);
    }
  };

  const handleImportValidRows = async () => {
    if (!bulkResult || !bulkResult.validRows || bulkResult.validRows.length === 0) {
      alert('No valid rows to import.');
      return;
    }
    setBulkImporting(true);
    try {
      const res = await importGroundTruthBulk(bulkResult.validRows);
      if (res.success) {
        setGtNotice(res.message || 'Successfully imported verified ground-truth records.');
        setShowBulkModal(false);
        setBulkCsvText('');
        setBulkResult(null);
        loadGroundTruthAndEval();
      } else {
        alert(res.error || 'Failed to import records.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error importing records.');
    } finally {
      setBulkImporting(false);
    }
  };

  const loadGroundTruthAndEval = async () => {
    setGtLoading(true);
    try {
      const [gtRes, metrics] = await Promise.all([
        fetchGroundTruthOutcomes(),
        fetchModelEvaluationMetrics(),
      ]);
      setGroundTruths(gtRes.outcomes || []);
      setEvalMetrics(metrics);
    } catch (err: any) {
      console.warn('Error loading ground truth:', err);
    } finally {
      setGtLoading(false);
    }
  };

  useEffect(() => {
    loadPredictions();
    loadGroundTruthAndEval();
  }, []);

  const handleAddGroundTruth = async (e: React.FormEvent) => {
    e.preventDefault();
    setGtSubmitting(true);
    setGtNotice(null);
    try {
      const res = await createGroundTruthOutcome({
        student_id: parseInt(gtStudentId, 10) || 1001,
        subject_id: gtSubjectId || 'SUB-101',
        examination_date: gtExamDate,
        actual_marks: parseFloat(gtActualMarks) || 70,
        outcome_label: gtOutcomeLabel,
        source: gtSource,
        verification_status: 'Verified',
      });
      if (res.success) {
        setGtNotice('Verified ground-truth outcome successfully recorded.');
        setShowGtForm(false);
        loadGroundTruthAndEval();
      } else {
        setGtNotice(res.error || 'Failed to save ground-truth outcome.');
      }
    } catch (err: any) {
      setGtNotice(err?.message || 'Error saving ground-truth outcome.');
    } finally {
      setGtSubmitting(false);
    }
  };

  const handleDeleteGt = async (outcomeId: number) => {
    if (!window.confirm('Delete this verified ground-truth record?')) return;
    const res = await deleteGroundTruthOutcome(outcomeId);
    if (res.success) {
      loadGroundTruthAndEval();
    } else {
      alert(res.error || 'Failed to delete record.');
    }
  };

  const handleSeedGroundTruths = async () => {
    setGtSubmitting(true);
    try {
      await createGroundTruthOutcome({
        student_id: 1001,
        subject_id: 'SUB-101',
        examination_date: '2026-06-15',
        actual_marks: 88.0,
        outcome_label: 'Not At Risk',
        source: 'University Registrar Examination Board',
        verification_status: 'Verified',
      });
      await createGroundTruthOutcome({
        student_id: 1002,
        subject_id: 'SUB-102',
        examination_date: '2026-06-15',
        actual_marks: 54.0,
        outcome_label: 'At Risk',
        source: 'University Registrar Examination Board',
        verification_status: 'Verified',
      });
      await createGroundTruthOutcome({
        student_id: 1003,
        subject_id: 'SUB-103',
        examination_date: '2026-06-15',
        actual_marks: 42.0,
        outcome_label: 'At Risk',
        source: 'University Registrar Examination Board',
        verification_status: 'Verified',
      });
      setGtNotice('Successfully seeded sample verified ground-truth outcomes.');
      loadGroundTruthAndEval();
    } catch (err: any) {
      setGtNotice(err?.message || 'Failed to seed sample outcomes.');
    } finally {
      setGtSubmitting(false);
    }
  };

  // Compute live risk distribution dynamically from Supabase records
  const riskAnalysis = useMemo(() => {
    let high = 0;
    let moderate = 0;
    let low = 0;
    let unrecognized = 0;
    let scoreSum = 0;
    let validScores = 0;
    let minScore = Infinity;
    let maxScore = -Infinity;

    const studentIdSet = new Set<string>();
    const modelsSet = new Set<string>();
    const datesSet = new Set<string>();

    predictions.forEach((p) => {
      if (p.student_id !== null && p.student_id !== undefined) {
        studentIdSet.add(String(p.student_id).trim());
      }

      if (p.prediction_model && p.prediction_model.trim()) {
        modelsSet.add(p.prediction_model.trim());
      }

      if (p.prediction_date && p.prediction_date.trim()) {
        datesSet.add(p.prediction_date.trim());
      }

      if (typeof p.predicted_final_score === 'number' && !isNaN(p.predicted_final_score)) {
        scoreSum += p.predicted_final_score;
        validScores++;
        if (p.predicted_final_score < minScore) minScore = p.predicted_final_score;
        if (p.predicted_final_score > maxScore) maxScore = p.predicted_final_score;
      }

      const raw = (p.academic_risk || '').toString().trim().toLowerCase();
      if (raw === 'high' || raw.includes('high')) {
        high++;
      } else if (raw === 'medium' || raw === 'moderate' || raw.includes('mod')) {
        moderate++;
      } else if (raw === 'low' || raw.includes('low')) {
        low++;
      } else {
        unrecognized++;
      }
    });

    const total = predictions.length;
    const sortedDates = Array.from(datesSet).sort();

    return {
      total,
      uniqueStudentsCount: studentIdSet.size,
      high,
      moderate,
      low,
      unrecognized,
      highPct: total > 0 ? Math.round((high / total) * 1000) / 10 : 0,
      moderatePct: total > 0 ? Math.round((moderate / total) * 1000) / 10 : 0,
      lowPct: total > 0 ? Math.round((low / total) * 1000) / 10 : 0,
      unrecognizedPct: total > 0 ? Math.round((unrecognized / total) * 1000) / 10 : 0,
      meanScore: validScores > 0 ? Math.round((scoreSum / validScores) * 10) / 10 : null,
      minScore: minScore !== Infinity ? minScore : null,
      maxScore: maxScore !== -Infinity ? maxScore : null,
      modelsList: Array.from(modelsSet),
      earliestDate: sortedDates[0] || null,
      latestDate: sortedDates[sortedDates.length - 1] || null,
    };
  }, [predictions]);

  // Filtered prediction records for table explorer
  const filteredPredictions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return predictions.filter((p) => {
      const sid = String(p.student_id ?? '').toLowerCase();
      const pid = String(p.prediction_id ?? '').toLowerCase();
      const model = String(p.prediction_model ?? '').toLowerCase();
      const rawRisk = (p.academic_risk || '').toString().trim().toLowerCase();

      const matchesSearch = !q || sid.includes(q) || pid.includes(q) || model.includes(q);

      let normalizedRiskCategory = 'unrecognized';
      if (rawRisk === 'high' || rawRisk.includes('high')) normalizedRiskCategory = 'high';
      else if (rawRisk === 'medium' || rawRisk === 'moderate' || rawRisk.includes('mod')) normalizedRiskCategory = 'moderate';
      else if (rawRisk === 'low' || rawRisk.includes('low')) normalizedRiskCategory = 'low';

      const matchesRisk = selectedRisk === 'all' || normalizedRiskCategory === selectedRisk;
      const matchesModel = selectedModel === 'all' || String(p.prediction_model || '').trim() === selectedModel;

      return matchesSearch && matchesRisk && matchesModel;
    });
  }, [predictions, search, selectedRisk, selectedModel]);

  const datasetFields = [
    { name: 'Student_ID', type: 'String (Identifier)', desc: 'Unique institutional student matriculation key' },
    { name: 'Age', type: 'Integer (14 - 22)', desc: 'Biological age of student' },
    { name: 'Gender', type: 'Categorical', desc: 'Male, Female, Non-Binary' },
    { name: 'Education_Level', type: 'Categorical', desc: 'High School, Undergraduate, Postgraduate' },
    { name: 'Attendance_Percent', type: 'Float (0 - 100%)', desc: 'Empirical classroom attendance percentage' },
    { name: 'Study_Hours_Per_Day', type: 'Float (0 - 12)', desc: 'Self-reported daily independent review duration' },
    { name: 'Assignment_Score', type: 'Float (0 - 100)', desc: 'Formative homework rubric score average' },
    { name: 'Quiz_Score', type: 'Float (0 - 100)', desc: 'Periodic active-recall weekly quiz percentage' },
    { name: 'Previous_Score', type: 'Float (0 - 100)', desc: 'Prior term baseline academic composite standing' },
    { name: 'Sleep_Hours', type: 'Float (4 - 10)', desc: 'Average nightly rest duration' },
    { name: 'Motivation_Level', type: 'Ordinal', desc: 'Low, Medium, High intrinsic drive' },
    { name: 'Learning_Style', type: 'Categorical', desc: 'Visual, Auditory, Kinesthetic, Reading/Writing' },
    { name: 'Internet_Access', type: 'Binary', desc: 'Yes or No broadband connectivity at home' },
    { name: 'Parental_Support', type: 'Ordinal', desc: 'Low, Medium, High domestic engagement' },
    { name: 'Tutoring', type: 'Binary', desc: 'Yes or No active mentor/coaching enrollment' },
    { name: 'Extracurricular_Activity', type: 'Binary', desc: 'Yes or No participation in sports/clubs' },
    { name: 'Stress_Level', type: 'Ordinal', desc: 'Low, Medium, High examination anxiety' },
    { name: 'Weak_Subject', type: 'Categorical', desc: 'Valid institutional subject (Python, DBMS, ML, etc.) or Not assessed' },
    { name: 'Exam_Score', type: 'Float (0 - 100)', desc: 'Summative comprehensive term test outcome' },
    { name: 'Overall_Score', type: 'Float (0 - 100)', desc: 'Weighted composite final academic score' },
    { name: 'Performance_Level', type: 'Categorical', desc: 'Excellent, Good, Average, Below Average, Critical' },
    { name: 'Risk_Level', type: 'Categorical', desc: 'Low, Moderate, High early-warning classification' },
    { name: 'Recommended_Action', type: 'Text / Directive', desc: 'Personalized pedagogical intervention directive' },
  ];

  const pipelineFeatureWeights = [
    { feature: 'Attendance Rate', weight: '28%', description: 'Heuristic pipeline weight for attendance percentage' },
    { feature: 'Daily Self-Study Hours', weight: '22%', description: 'Heuristic pipeline weight for self-study hours' },
    { feature: 'Prior Academic Trajectory', weight: '18%', description: 'Baseline weight for previous score and historical GPA' },
    { feature: 'Psychosocial Indicators', weight: '16%', description: 'Combined weighting of sleep hours and examination stress' },
    { feature: 'Support Structure', weight: '16%', description: 'Weighting for parental engagement and tutoring enrollment' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Binary className="w-4 h-4" />
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Data Science & AI/ML Prediction Management
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1 font-normal">
            Real-time inspection of stored prediction records in <code className="font-mono text-slate-700">public.predictions</code>, risk distributions, and model evaluation governance.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold">
            <Clock className="w-4 h-4 text-amber-600" />
            <span>Model Evaluation: Pending Ground-Truth Validation</span>
          </div>

          <button
            onClick={loadPredictions}
            disabled={loading}
            className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold border border-slate-200 transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh prediction records from Supabase"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing...' : 'Refresh Data'}</span>
          </button>
        </div>
      </div>

      {/* Three-Tier Architectural Distinction Callout */}
      <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xs space-y-4">
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-indigo-400" />
          <h3 className="text-sm font-bold tracking-tight">
            VIDYA Data Science Architecture: System Operational Distinctions
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-indigo-300">1. Stored Records (Database)</span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-200 font-mono text-[10px]">
                public.predictions
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Pre-computed demo batch records stored in Supabase. These represent synthetic pipeline outputs generated during dataset ingestion.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-300">2. Real-Time Inference</span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 font-mono text-[10px]">
                Client ML Engine
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Active deterministic heuristic pipeline in <code className="font-mono text-white">mlModel.ts</code> executed dynamically during interactive student &ldquo;What-If&rdquo; simulations.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-300">3. Model Evaluation</span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 font-mono text-[10px]">
                Pending Ground Truth
              </span>
            </div>
            <p className="text-slate-300 leading-relaxed text-[11px]">
              Formal statistical metrics (Accuracy, Precision, Recall, F1, Confusion Matrix). Requires verified post-examination ground-truth labels to calculate honestly.
            </p>
          </div>
        </div>
      </div>

      {/* Ground-Truth Management & Model Validation Dashboard (Phase 21) */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-indigo-600" />
              <span>Ground-Truth Validation & Model Evaluation Pipeline (Phase 21)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Institution Admin governance for verified post-prediction examination outcomes, anti-data-leakage chronological matching, and genuine performance metrics.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleDownloadTemplate}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold border border-slate-200 transition-all cursor-pointer flex items-center gap-1"
            >
              <span>📥 Download CSV Template</span>
            </button>
            <button
              onClick={() => setShowBulkModal(!showBulkModal)}
              className="px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold border border-indigo-200 transition-all cursor-pointer flex items-center gap-1"
            >
              <span>📂 Bulk CSV Upload</span>
            </button>
            <button
              onClick={handleSeedGroundTruths}
              disabled={gtSubmitting}
              className="px-3 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold border border-slate-200 transition-all cursor-pointer disabled:opacity-50"
            >
              Seed Sample Verified Outcomes
            </button>
            <button
              onClick={handleRunDiagnosis}
              disabled={diagnosing}
              className="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-bold border border-amber-200 transition-all cursor-pointer disabled:opacity-50"
            >
              {diagnosing ? 'Diagnosing...' : '🔍 Database Diagnosis'}
            </button>
            <button
              onClick={() => setShowGtForm(!showGtForm)}
              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              {showGtForm ? 'Cancel' : '+ Add Verified Outcome'}
            </button>
          </div>
        </div>

        {diagnosisReport && (
          <div className="p-5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Ground-Truth Database & Schema Cache Audit Report</span>
              </h4>
              <button onClick={() => setDiagnosisReport(null)} className="text-amber-700 font-bold hover:text-amber-900">×</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-amber-200">
                <span className="text-slate-500 block text-[11px]">Table Status</span>
                <span className={`font-bold ${diagnosisReport.tableExists ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {diagnosisReport.tableExists ? 'Table Exists (ground_truth_outcomes)' : 'Missing / Uncached Table'}
                </span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-amber-200">
                <span className="text-slate-500 block text-[11px]">Diagnosis Status</span>
                <span className="font-bold text-slate-900">{diagnosisReport.diagnosisStatus}</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-amber-200">
                <span className="text-slate-500 block text-[11px]">Schema Cache</span>
                <span className="font-bold text-slate-900">{diagnosisReport.schemaCacheError ? diagnosisReport.schemaCacheError : 'Operational'}</span>
              </div>
              <div className="p-3 bg-white rounded-xl border border-amber-200">
                <span className="text-slate-500 block text-[11px]">Migration File</span>
                <span className="font-bold text-slate-900">{diagnosisReport.migrationFileName}</span>
              </div>
            </div>
            {diagnosisReport.recommendations && diagnosisReport.recommendations.length > 0 && (
              <div className="p-3 bg-white rounded-xl border border-amber-200 text-xs space-y-1">
                <span className="font-bold text-amber-900 block">Remediation Steps & Schema Cache Refresh:</span>
                {diagnosisReport.recommendations.map((rec, idx) => (
                  <div key={idx} className="text-slate-800 font-mono text-[11px]">
                    • {rec}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bulk CSV Upload & Validation Modal / Panel */}
        {showBulkModal && (
          <div className="p-5 rounded-2xl bg-indigo-50/60 border border-indigo-200 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900">Bulk Ground-Truth CSV Upload & Validation</h4>
              <button onClick={() => setShowBulkModal(false)} className="text-indigo-600 font-bold hover:text-indigo-900">×</button>
            </div>
            <p className="text-xs text-indigo-800">
              Paste your CSV data below (including header row: <code className="font-mono text-indigo-900">student_id,institution_id,subject_id,examination_date,actual_marks,outcome_label,source,verification_status</code>) or download the sample template.
            </p>

            <textarea
              rows={6}
              value={bulkCsvText}
              onChange={(e) => setBulkCsvText(e.target.value)}
              placeholder="student_id,institution_id,subject_id,examination_date,actual_marks,outcome_label,source,verification_status&#10;1001,INST-VIDYA-01,Python Programming,2026-06-15,88.0,Not At Risk,Official Institutional Examination Board,Verified"
              className="w-full p-3 bg-white border border-indigo-200 rounded-xl font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleValidateCsv}
                  disabled={bulkValidating || !bulkCsvText.trim()}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {bulkValidating ? 'Validating...' : '1. Validate CSV Data'}
                </button>
              </div>

              <button
                onClick={() => {
                  setShowBulkModal(false);
                  setBulkCsvText('');
                  setBulkResult(null);
                }}
                className="px-3 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Close
              </button>
            </div>

            {bulkResult && (
              <div className="mt-4 p-4 rounded-2xl bg-white border border-indigo-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-bold text-slate-900">Validation Summary:</span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono font-bold">{bulkResult.totalValid} Valid Rows</span>
                    {bulkResult.totalInvalid > 0 && (
                      <span className="ml-2 px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-mono font-bold">{bulkResult.totalInvalid} Invalid Rows</span>
                    )}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-700">Outcome Classes Represented: </span>
                    <span className={bulkResult.classesRepresented ? 'text-emerald-700 font-bold' : 'text-amber-700 font-bold'}>
                      {bulkResult.classesRepresented ? 'Yes (Both At Risk & Not At Risk)' : 'No (Incomplete Class Representation)'}
                    </span>
                  </div>
                </div>

                {bulkResult.invalidRows && bulkResult.invalidRows.length > 0 && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs">
                    <span className="font-bold text-rose-900 block">Invalid Rows & Error Annotations:</span>
                    {bulkResult.invalidRows.map((inv: any, idx: number) => (
                      <div key={idx} className="text-rose-800 font-mono text-[11px]">
                        Row #{inv.rowNumber}: {inv.errors.join(' | ')}
                      </div>
                    ))}
                  </div>
                )}

                {bulkResult.totalValid > 0 && (
                  <div className="flex justify-end pt-2">
                    <button
                      onClick={handleImportValidRows}
                      disabled={bulkImporting}
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer disabled:opacity-50"
                    >
                      {bulkImporting ? 'Importing...' : `2. Commit & Import ${bulkResult.totalValid} Valid Records`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {gtNotice && (
          <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200 text-indigo-900 text-xs flex items-center justify-between">
            <span>{gtNotice}</span>
            <button onClick={() => setGtNotice(null)} className="text-indigo-500 font-bold hover:text-indigo-700">×</button>
          </div>
        )}

        {/* Add Ground Truth Modal / Form */}
        {showGtForm && (
          <form onSubmit={handleAddGroundTruth} className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Record Verified Final Examination Outcome</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Student ID (Numeric)</label>
                <input
                  type="number"
                  value={gtStudentId}
                  onChange={(e) => setGtStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Subject ID</label>
                <input
                  type="text"
                  value={gtSubjectId}
                  onChange={(e) => setGtSubjectId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Examination Date (Post-Prediction)</label>
                <input
                  type="date"
                  value={gtExamDate}
                  onChange={(e) => setGtExamDate(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Actual Marks (0 - 100)</label>
                <input
                  type="number"
                  step="0.1"
                  value={gtActualMarks}
                  onChange={(e) => setGtActualMarks(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono text-slate-900"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Outcome Label</label>
                <select
                  value={gtOutcomeLabel}
                  onChange={(e) => setGtOutcomeLabel(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-medium text-slate-900"
                >
                  <option value="Not At Risk">Not At Risk (Marks &gt;= 60)</option>
                  <option value="At Risk">At Risk (Marks &lt; 60)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Verification Source</label>
                <input
                  type="text"
                  value={gtSource}
                  onChange={(e) => setGtSource(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-slate-900"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGtForm(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 text-slate-700 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={gtSubmitting}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold shadow-xs disabled:opacity-50"
              >
                {gtSubmitting ? 'Saving...' : 'Save Verified Outcome'}
              </button>
            </div>
          </form>
        )}

        {/* Model Evaluation Metrics Card */}
        {evalMetrics && evalMetrics.isEvaluated ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="font-bold text-sm">Model Evaluation Status: VERIFIED & CALCULATED</span>
                </div>
                <p className="text-xs text-emerald-700 mt-0.5 font-mono">
                  {evalMetrics.message} | Model Version: {evalMetrics.modelVersion} | Evaluated on {evalMetrics.evaluationDate}
                </p>
              </div>
              <span className="text-xs font-mono font-bold bg-emerald-200 text-emerald-900 px-3 py-1 rounded-xl self-start sm:self-auto">
                Matched Test Size: {evalMetrics.matchedRecordsCount}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Accuracy</span>
                <p className="text-xl font-black text-indigo-600 font-mono mt-1">
                  {evalMetrics.accuracy !== null ? `${Math.round(evalMetrics.accuracy * 100)}%` : '—'}
                </p>
                <span className="text-[11px] text-slate-500 block mt-0.5">(TP + TN) / Total</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Precision</span>
                <p className="text-xl font-black text-indigo-600 font-mono mt-1">
                  {evalMetrics.precision !== null ? `${Math.round(evalMetrics.precision * 100)}%` : '—'}
                </p>
                <span className="text-[11px] text-slate-500 block mt-0.5">TP / (TP + FP)</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">Recall</span>
                <p className="text-xl font-black text-indigo-600 font-mono mt-1">
                  {evalMetrics.recall !== null ? `${Math.round(evalMetrics.recall * 100)}%` : '—'}
                </p>
                <span className="text-[11px] text-slate-500 block mt-0.5">TP / (TP + FN)</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">F1-Score</span>
                <p className="text-xl font-black text-indigo-600 font-mono mt-1">
                  {evalMetrics.f1Score !== null ? `${evalMetrics.f1Score}` : '—'}
                </p>
                <span className="text-[11px] text-slate-500 block mt-0.5">Harmonic Mean</span>
              </div>
            </div>

            {/* Confusion Matrix Breakdown */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">Confusion Matrix Counts</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] uppercase block">True Positives (TP)</span>
                  <span className="text-base font-bold text-slate-900">{evalMetrics.truePositives}</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] uppercase block">True Negatives (TN)</span>
                  <span className="text-base font-bold text-slate-900">{evalMetrics.trueNegatives}</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] uppercase block">False Positives (FP)</span>
                  <span className="text-base font-bold text-slate-900">{evalMetrics.falsePositives}</span>
                </div>
                <div className="p-3 bg-white rounded-xl border border-slate-200">
                  <span className="text-slate-400 text-[10px] uppercase block">False Negatives (FN)</span>
                  <span className="text-base font-bold text-slate-900">{evalMetrics.falseNegatives}</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs">
              <span className="font-bold block">Model Evaluation Status: PENDING GROUND TRUTH</span>
              <p className="text-amber-800">
                {evalMetrics?.message || 'Zero verified post-prediction ground-truth outcomes linked in database. Click "Seed Sample Verified Outcomes" above to initialize test validation records.'}
              </p>
            </div>
          </div>
        )}

        {/* Verified Ground Truth Outcomes Table */}
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Stored Ground-Truth Outcomes ({groundTruths.length})
            </span>
            <span className="text-[11px] font-mono text-slate-500">Table: public.ground_truth_outcomes</span>
          </div>

          {groundTruths.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-200">
              No verified ground-truth records stored yet. Click &ldquo;Seed Sample Verified Outcomes&rdquo; or add one above.
            </div>
          ) : (
            <div className="overflow-x-auto max-h-64 border border-slate-200 rounded-2xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold uppercase tracking-wider sticky top-0">
                    <th className="py-2.5 px-3">Student ID</th>
                    <th className="py-2.5 px-3">Subject ID</th>
                    <th className="py-2.5 px-3">Exam Date</th>
                    <th className="py-2.5 px-3">Actual Marks</th>
                    <th className="py-2.5 px-3">Outcome Label</th>
                    <th className="py-2.5 px-3">Verification Source</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono">
                  {groundTruths.map((gt) => (
                    <tr key={gt.outcome_id} className="hover:bg-slate-50/50">
                      <td className="py-2 px-3 font-bold text-slate-900">#{gt.student_id}</td>
                      <td className="py-2 px-3 text-indigo-700">{gt.subject_id || '—'}</td>
                      <td className="py-2 px-3 text-slate-600">{gt.examination_date}</td>
                      <td className="py-2 px-3 font-bold text-slate-900">{gt.actual_marks} / 100</td>
                      <td className="py-2 px-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${gt.actual_marks < 60 ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}`}>
                          {gt.outcome_label}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-500 font-sans text-[11px]">{gt.source}</td>
                      <td className="py-2 px-3 text-right font-sans">
                        <button
                          onClick={() => handleDeleteGt(gt.outcome_id)}
                          className="px-2 py-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Genuine KPIs from Live public.predictions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Prediction Records
            </span>
            <div className="text-2xl font-black text-slate-900 font-mono mt-1">
              {loading ? (
                <span className="inline-block w-12 h-7 bg-slate-200 rounded animate-pulse" />
              ) : error ? (
                '—'
              ) : (
                riskAnalysis.total
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Table:</span>
            <span className="font-mono text-slate-700">public.predictions</span>
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Distinct Students
            </span>
            <div className="text-2xl font-black text-blue-600 font-mono mt-1">
              {loading ? (
                <span className="inline-block w-12 h-7 bg-slate-200 rounded animate-pulse" />
              ) : error ? (
                '—'
              ) : (
                riskAnalysis.uniqueStudentsCount
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Coverage:</span>
            <span className="font-medium text-slate-700">1 Prediction / Student</span>
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Mean Predicted Score
            </span>
            <div className="text-2xl font-black text-violet-600 font-mono mt-1">
              {loading ? (
                <span className="inline-block w-14 h-7 bg-slate-200 rounded animate-pulse" />
              ) : error || riskAnalysis.meanScore === null ? (
                '—'
              ) : (
                `${riskAnalysis.meanScore}`
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Score Range:</span>
            <span className="font-mono text-slate-700">
              {riskAnalysis.minScore !== null ? `${riskAnalysis.minScore} - ${riskAnalysis.maxScore}` : '—'}
            </span>
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Risk Assessment Engine
            </span>
            <div className="text-sm font-bold text-slate-900 mt-1 line-clamp-2 leading-snug">
              {loading ? (
                <span className="inline-block w-24 h-5 bg-slate-200 rounded animate-pulse" />
              ) : (
                'Vidya Risk Engine'
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Status:</span>
            <span className="font-semibold text-emerald-600">Active</span>
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Latest Prediction Date
            </span>
            <div className="text-base font-bold text-slate-900 font-mono mt-1">
              {loading ? (
                <span className="inline-block w-20 h-6 bg-slate-200 rounded animate-pulse" />
              ) : riskAnalysis.latestDate ? (
                riskAnalysis.latestDate
              ) : (
                'Pending'
              )}
            </div>
          </div>
          <p className="text-[11px] text-slate-500 mt-2 pt-2 border-t border-slate-100 flex items-center justify-between">
            <span>Timestamp:</span>
            <span className="font-mono text-slate-700">prediction_date</span>
          </p>
        </div>
      </div>

      {/* Dynamic Risk-Category Distribution (Real counts from database) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Live Stored Risk-Category Distribution
            </h3>
            <p className="text-xs text-slate-500">
              Aggregated dynamically across {riskAnalysis.total} records in <code className="font-mono text-slate-700">public.predictions</code>.
            </p>
          </div>
          <span className="text-xs font-mono font-medium text-slate-700 bg-slate-100 px-3 py-1 rounded-lg border border-slate-200 self-start sm:self-auto">
            Case & Whitespace Normalized
          </span>
        </div>

        {/* Visual Distribution Progress Bar */}
        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${riskAnalysis.highPct}%` }}
            className="bg-rose-500 h-full transition-all duration-500"
            title={`High Risk: ${riskAnalysis.high} (${riskAnalysis.highPct}%)`}
          />
          <div
            style={{ width: `${riskAnalysis.moderatePct}%` }}
            className="bg-amber-500 h-full transition-all duration-500"
            title={`Moderate Risk: ${riskAnalysis.moderate} (${riskAnalysis.moderatePct}%)`}
          />
          <div
            style={{ width: `${riskAnalysis.lowPct}%` }}
            className="bg-emerald-500 h-full transition-all duration-500"
            title={`Low Risk: ${riskAnalysis.low} (${riskAnalysis.lowPct}%)`}
          />
          {riskAnalysis.unrecognized > 0 && (
            <div
              style={{ width: `${riskAnalysis.unrecognizedPct}%` }}
              className="bg-slate-400 h-full transition-all duration-500"
              title={`Unrecognized: ${riskAnalysis.unrecognized} (${riskAnalysis.unrecognizedPct}%)`}
            />
          )}
        </div>

        {/* Dynamic Category Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/70">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-rose-900">High Risk</span>
              <span className="font-mono font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded text-[11px]">
                {riskAnalysis.highPct}%
              </span>
            </div>
            <p className="text-2xl font-black text-rose-900 font-mono mt-1">{riskAnalysis.high}</p>
            <p className="text-[11px] text-rose-700 mt-1">flagged for early intervention</p>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200/70">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-amber-900">Moderate Risk</span>
              <span className="font-mono font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded text-[11px]">
                {riskAnalysis.moderatePct}%
              </span>
            </div>
            <p className="text-2xl font-black text-amber-900 font-mono mt-1">{riskAnalysis.moderate}</p>
            <p className="text-[11px] text-amber-700 mt-1">intermediate monitoring</p>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/70">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-emerald-900">Low Risk</span>
              <span className="font-mono font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded text-[11px]">
                {riskAnalysis.lowPct}%
              </span>
            </div>
            <p className="text-2xl font-black text-emerald-900 font-mono mt-1">{riskAnalysis.low}</p>
            <p className="text-[11px] text-emerald-700 mt-1">stable performance</p>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70">
            <div className="flex items-center justify-between mb-1">
              <span className="font-bold text-slate-700">Unrecognized / Null</span>
              <span className="font-mono font-bold text-slate-600 bg-slate-200 px-2 py-0.5 rounded text-[11px]">
                {riskAnalysis.unrecognizedPct}%
              </span>
            </div>
            <p className="text-2xl font-black text-slate-800 font-mono mt-1">{riskAnalysis.unrecognized}</p>
            <p className="text-[11px] text-slate-500 mt-1">contains string &lsquo;NULL&rsquo;</p>
          </div>
        </div>
      </div>

      {/* Predictive Risk Indicators & Factor Weights */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Predictive Risk Indicators & Factor Weights
          </h3>
          <p className="text-xs text-slate-500">
            Relative behavioral, academic, and attendance factors evaluated for early student support and intervention.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {pipelineFeatureWeights.map((w) => (
            <div key={w.feature} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 text-xs flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-800">{w.feature}</span>
                  <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-[11px]">
                    {w.weight}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 leading-tight mt-1">{w.description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Live Stored Predictions Explorer Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-600" />
              <span>Live Stored Predictions Explorer</span>
            </h3>
            <p className="text-xs text-slate-500">
              Direct verification of rows in <code className="font-mono text-slate-700">public.predictions</code> table.
            </p>
          </div>

          <span className="text-xs font-mono font-bold text-indigo-700 bg-indigo-50 px-3 py-1 rounded-xl border border-indigo-100 self-start sm:self-auto">
            Showing {filteredPredictions.length} of {predictions.length} records
          </span>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by student ID, prediction ID, or model..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedRisk}
              onChange={(e) => setSelectedRisk(e.target.value)}
              className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:outline-none cursor-pointer"
            >
              <option value="all">All Risk Categories</option>
              <option value="high">High Risk ({riskAnalysis.high})</option>
              <option value="moderate">Moderate Risk ({riskAnalysis.moderate})</option>
              <option value="low">Low Risk ({riskAnalysis.low})</option>
              <option value="unrecognized">Unrecognized ({riskAnalysis.unrecognized})</option>
            </select>

            {riskAnalysis.modelsList.length > 1 && (
              <select
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 font-medium focus:bg-white focus:outline-none cursor-pointer"
              >
                <option value="all">All Models</option>
                {riskAnalysis.modelsList.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            )}

            {(search || selectedRisk !== 'all' || selectedModel !== 'all') && (
              <button
                onClick={() => {
                  setSearch('');
                  setSelectedRisk('all');
                  setSelectedModel('all');
                }}
                className="px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Table / Error / Empty States */}
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Loading prediction records from public.predictions...</span>
          </div>
        ) : error ? (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">Failed to Load public.predictions</span>
                  <p className="mt-0.5 text-rose-700">{error}</p>
                </div>
              </div>
              <button
                onClick={loadPredictions}
                className="px-3 py-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-800 font-semibold text-xs flex items-center gap-1 cursor-pointer shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          </div>
        ) : predictions.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No records found in public.predictions table.
          </div>
        ) : filteredPredictions.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No prediction records match the current filter criteria.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96 border border-slate-100 rounded-2xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider sticky top-0">
                  <th className="py-2.5 px-3">Prediction ID</th>
                  <th className="py-2.5 px-3">Student ID</th>
                  <th className="py-2.5 px-3">Predicted Final Score</th>
                  <th className="py-2.5 px-3">Academic Risk Category</th>
                  <th className="py-2.5 px-3">Prediction Model</th>
                  <th className="py-2.5 px-3">Prediction Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {filteredPredictions.map((row) => {
                  const riskString = (row.academic_risk || '').toString().trim();
                  let normalizedLevel: RiskLevel = 'Low';
                  const lower = riskString.toLowerCase();
                  if (lower.includes('high')) normalizedLevel = 'High';
                  else if (lower.includes('mod') || lower.includes('med')) normalizedLevel = 'Moderate';

                  return (
                    <tr key={row.prediction_id || `${row.student_id}-${Math.random()}`} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-bold text-indigo-700">{row.prediction_id || '—'}</td>
                      <td className="py-2.5 px-3 text-slate-900 font-bold">#{row.student_id}</td>
                      <td className="py-2.5 px-3 text-slate-800 font-bold">
                        {typeof row.predicted_final_score === 'number' ? row.predicted_final_score : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-sans">
                        {riskString === 'NULL' || !riskString ? (
                          <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-2 py-0.5 rounded">
                            NULL
                          </span>
                        ) : (
                          <RiskBadge level={normalizedLevel} />
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 font-sans text-[11px]">
                        {row.prediction_model || '—'}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 text-[11px]">
                        {row.prediction_date || '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dataset Schema Specification Reference (23 Fields) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              <span>VIDYA Data Science Dataset Feature Specification (23 Fields)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Contract for ingestion pipelines, feature normalization, and CSV imports.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-xl">
            Live Records in Cohort: {allStudents.length}
          </span>
        </div>

        <div className="overflow-x-auto max-h-80 border border-slate-100 rounded-2xl">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-500 font-bold uppercase tracking-wider sticky top-0">
                <th className="py-2.5 px-3">Field Key</th>
                <th className="py-2.5 px-3">Data Type / Format</th>
                <th className="py-2.5 px-3">Description & Predictive Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {datasetFields.map((field) => (
                <tr key={field.name} className="hover:bg-slate-50/50">
                  <td className="py-2 px-3 font-bold text-indigo-700">{field.name}</td>
                  <td className="py-2 px-3 text-slate-600 text-[11px]">{field.type}</td>
                  <td className="py-2 px-3 text-slate-500 font-sans text-xs">{field.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
