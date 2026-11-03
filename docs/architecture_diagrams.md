# VIDYA: SYSTEM ARCHITECTURE & WORKFLOW DIAGRAMS

---

## 1. System Architecture Diagram
```
+-----------------------------------------------------------------+
|                       CLIENT TIER (React 19)                    |
|  [Public Landing]  [Institution Onboarding]  [Student Dashboard]|
|  [Teacher Portal]  [Admin Console]           [AI Tutor / Voice] |
+-----------------------------------------------------------------+
                                  |
                   HTTPS / REST API & Supabase JS SDK
                                  |
+-----------------------------------------------------------------+
|                   SERVER & PROXY TIER (Node.js)                 |
|  [Express Middleware]  [Razorpay Webhook Handler]  [Gemini Proxy] |
+-----------------------------------------------------------------+
                                  |
               PostgreSQL RLS & Google GenAI API Calls
                                  |
+-----------------------------------------------------------------+
|               DATA & AI SERVICE TIER (Supabase)                 |
|  [PostgreSQL + pgvector]  [Row-Level Security]  [Gemini 2.5]    |
+-----------------------------------------------------------------+
```

---

## 2. Use Case Diagram
- **Platform Owner:** Manages global institutions, subscription billing tiers, and system analytics.
- **Institution Admin:** Onboards staff, assigns classes, manages student enrollment, and tracks institutional revenue/subscriptions.
- **Teacher:** Monitors class performance, views attendance heatmaps, tracks at-risk students, and assigns interventions.
- **Student:** Interacts with AI Tutor, completes adaptive learning paths, tracks attendance, and views personal analytics.

---

## 3. Data Flow Diagram (RAG & AI Tutor)
```
[Student Query] ---> [Express Proxy] ---> [Vector Embedding Search]
                                                  |
                                          [Retrieved Context]
                                                  |
                                                  v
[Response to Student] <--- [Gemini 2.5 Flash Gen] <---+
```

---

## 4. Database ER Diagram Summary
- `institutions` (1) <---> (N) `profiles`
- `institutions` (1) <---> (N) `students`
- `students` (1) <---> (N) `academic_performance`
- `students` (1) <---> (N) `student_attendance`
- `students` (1) <---> (N) `predictions`
- `students` (1) <---> (N) `learning_paths`

---

## 5. ML Risk Prediction Workflow
1. Scheduled or on-demand telemetry aggregation (`attendance`, `grades`, `engagement`).
2. Feature vector construction.
3. Heuristic & model scoring -> Risk Category (Low/Medium/High/Critical).
4. Generation of Explainable Contributing Factors.
5. Storage in `predictions` table with `PENDING` ground-truth validation tag.
