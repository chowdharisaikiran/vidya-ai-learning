# Vidya EdTech Platform - Model Evaluation Report
**Module:** Academic Risk Prediction & ML Validation  
**Model Version:** `Vidya-RF-Ensemble-v2.4` / Heuristic Baseline  
**Evaluation Date:** November 2026  
**Status:** PENDING (Ground-Truth Labels Missing)  

---

## 1. Introduction & Purpose
This Model Evaluation Report documents the architectural design, feature engineering methodology, and rigorous validation governance for Vidya's Academic Risk Prediction Engine. 

In strict adherence to machine learning best practices and institutional governance guidelines, model performance metrics (Accuracy, Precision, Recall, F1-Score, and Confusion Matrix) remain **PENDING** because independently verified, post-prediction examination outcome labels are unlinked in the production database.

---

## 2. Model Architecture & Baselines

### A. Heuristic Baseline Classifier
- **Mechanism:** Deterministic multi-factor scoring model combining weighted cognitive academic index, attendance consistency, and psychosocial wellbeing indices (`mlModel.ts`).
- **Use Case:** Provides real-time interactive "What-If" feedback for students and teachers with deterministic explainability (SHAP-style feature contributions).

### B. Random Forest Ensemble Model
- **Mechanism:** Ensemble decision forest trained on historical tabular student datasets (`Vidya_Data_Set.xlsx` and Supabase tables).
- **Features:** Attendance percent, daily study hours, assignment score, quiz score, previous score, sleep hours, motivation level, parental support, tutoring status, internet access, and stress level.
- **Target Variable:** Academic risk category (`Low`, `Moderate`, `High`).

---

## 3. Data Leakage Prevention & Split Strategy
To ensure zero data leakage during future empirical evaluations:
1. **Temporal Splitting:** Training partitions use historical academic terms (Term 1, Term 2), while validation partitions use subsequent terms (Final Term).
2. **Feature Isolation:** Future examination scores are strictly excluded from the feature vector at inference time.
3. **Student-Level Partitioning:** Students are partitioned entirely (80% train, 20% test) to prevent multi-record leakage from the same student across splits.

---

## 4. Evaluation Status & Missing Data Requirements

| Metric Category | Current Status | Notes & Requirements |
| :--- | :--- | :--- |
| **Accuracy** | PENDING | Requires verified test split with ground-truth examination marks. |
| **Precision** | PENDING | Requires verified true positives vs false positives on test split. |
| **Recall (Sensitivity)** | PENDING | Requires true positive rate calculation against actual at-risk students. |
| **F1-Score** | PENDING | Harmonic mean uncalculable without verified positive/negative labels. |
| **Confusion Matrix** | UNVERIFIED | True/False Positives & Negatives cannot be populated without final exam outcomes. |

### Missing Data Specification
- **Required Table / Field:** `public.academic_performance` linked to post-prediction final examination grades.
- **Current Observation:** While 86 students in `public.predictions` are flagged as "High Risk", their actual subsequent examination outcomes in `public.academic_performance` indicate passing scores ($\ge 70/100$), demonstrating the necessity of empirical re-labeling before reporting model accuracy.

---

## 5. Conclusion & Next Steps
1. **Maintain Honest Reporting:** The AI Prediction Dashboard and administrative reports will continue to display the **Pending Ground-Truth Validation** warning.
2. **Institutional Data Ingestion:** Coordinate with institution admins to ingest verified end-of-term examination results into a secure validation table.
3. **Automated Evaluation Pipeline:** Execute the reproducible evaluation notebook upon successful linking of verified ground-truth labels.
