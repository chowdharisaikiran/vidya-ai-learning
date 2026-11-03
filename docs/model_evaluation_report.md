# VIDYA: MODEL EVALUATION & GROUND-TRUTH AUDIT REPORT (PHASE 21)

---

## 1. Executive Summary
This document outlines the architecture, feature set, explainability mechanisms, and evaluation status of Vidya’s Academic Risk Prediction Engine. In compliance with strict academic integrity standards, this report documents the **Phase 21 Ground-Truth Validation & Model Evaluation Pipeline**. 

The platform supports both states:
1. **PENDING State:** When no verified post-prediction examination records are linked, the platform explicitly displays PENDING rather than fabricating metrics.
2. **VERIFIED State:** When Institution Admins record certified examination outcomes in `public.ground_truth_outcomes`, the system performs anti-data-leakage chronological matching (`prediction_date < examination_date`) and dynamically calculates genuine Confusion Matrix counts (True Positives, True Negatives, False Positives, False Negatives), Accuracy, Precision, Recall, and F1-Score.

---

## 2. ML Pipeline Architecture & Data Integrity Rules
The risk prediction pipeline operates across three stages:
1. **Data Ingestion:** Aggregates student telemetry including daily attendance, formative assessment scores, quiz completion rates, and learning profiles.
2. **Explainable Risk Scoring:** Assigns a risk category (Low, Moderate, High) and extracts primary contributing factors.
3. **Ground-Truth Validation (`public.ground_truth_outcomes`):** Stores official institutional examination outcomes including student ID, subject ID, examination date, actual marks (0-100), outcome label, source, and verification status.

---

## 3. Anti-Data-Leakage Chronological Validation
To prevent data leakage and retrospective bias:
- Every ground-truth outcome must be accompanied by an official <code class="font-mono">examination_date</code>.
- The evaluation engine matches predictions against outcomes strictly where <code class="font-mono">prediction_date < examination_date</code>.
- Predictions generated after the examination date are ignored for testing to maintain strict out-of-sample temporal validation.

---

## 4. Evaluation Metrics Formulation
From valid matched records, metrics are computed as:
- **Accuracy:** $(TP + TN) / (TP + TN + FP + FN)$
- **Precision:** $TP / (TP + FP)$
- **Recall:** $TP / (TP + FN)$
- **F1-Score:** $2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}$

---

## 5. Conclusion
Vidya's machine learning module prioritizes transparency, pedagogical utility, and scientific honesty over misleading vanity metrics. The explainable risk engine and ground-truth validation dashboard provide robust institutional auditing capabilities.
