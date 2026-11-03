# VIDYA: AI-POWERED PERSONALIZED LEARNING & STUDENT PERFORMANCE ANALYTICS PLATFORM
## Comprehensive Academic Project Report

---

## Abstract
Modern educational institutions face critical challenges in monitoring student performance, identifying academic risk early, and delivering personalized interventions at scale. Traditional administrative systems rely on lagging indicators (end-of-term examinations) rather than continuous, multi-dimensional telemetry (attendance, formative assessments, engagement, and RAG knowledge interactions). 

Vidya is an enterprise-grade EdTech platform architected to solve these challenges through a unified multi-tenant architecture. It combines Retrieval-Augmented Generation (RAG) powered by Gemini 2.5 Flash, an Explainable AI (XAI) student risk prediction engine, multilingual voice-enabled AI tutoring, adaptive learning path generators, role-based institutional dashboards, and automated Razorpay subscription licensing. This report presents the complete architecture, methodology, implementation, and evaluation framework of the Vidya platform.

---

## 1. Introduction
The educational landscape is undergoing a digital transformation. While Learning Management Systems (LMS) record grades and attendance, they frequently fail to synthesize disparate data streams into actionable pedagogical insights. Teachers manage overloaded classrooms where early signs of student disengagement or academic decline go unnoticed until irreversible.

Vidya bridges this gap by providing an intelligent, secure, and privacy-compliant ecosystem. It serves four distinct user roles—Platform Owners, Institution Admins, Teachers, and Students—with tailored workflows, cryptographic tenant isolation, real-time analytics, and localized multilingual AI assistance.

---

## 2. Problem Statement
Educational institutions encounter three primary bottlenecks:
1. **Late Intervention:** Risk identification occurs post-examination, preventing timely pedagogical support.
2. **One-Size-Fits-All Instruction:** Classroom instruction rarely adapts to individual student learning velocities, knowledge gaps, or linguistic preferences (e.g., Telugu, Hindi, English).
3. **Fragmented Oversight:** Institution administrators lack unified visibility into cross-class attendance trends, teacher workload, subscription status, and institutional ROI.

---

## 3. Existing vs. Proposed Systems

| Feature / Dimension | Existing LMS & SIS Systems | Vidya EdTech Platform |
| :--- | :--- | :--- |
| **Risk Detection** | End-of-term grade averages | Continuous multi-factor AI scoring (Attendance + Formative + RAG + Engagement) |
| **AI Integration** | None or basic chatbot | Gemini-powered RAG AI Tutor with step-by-step scaffolding and voice input |
| **Personalization** | Static curriculum | Dynamic adaptive learning paths tailored to student weakness vectors |
| **Multilingual Support** | English only | Native support for English, Telugu, and Hindi |
| **Security & Multi-tenancy** | Weak separation | Strict Row-Level Security (RLS) with institution ID scoping |
| **Licensing** | Manual invoicing | Automated Razorpay subscription management with tier-based feature gating |

---

## 4. Objectives and Scope
### Objectives
- Build a multi-tenant institutional analytics platform with isolated database schemas.
- Implement an explainable AI risk prediction pipeline highlighting contributing factors (attendance, marks, engagement).
- Deploy an interactive RAG-based AI tutor supporting multilingual text and voice interaction.
- Provide comprehensive dashboards for students, teachers, institution admins, and platform owners.
- Integrate secure subscription licensing via Razorpay.

### Scope
Vidya is designed for secondary schools, colleges, and coaching institutions seeking an end-to-end intelligent learning and management system.

---

## 5. Literature Survey
Academic literature on predictive modeling in education emphasizes that early warning systems (EWS) significantly reduce dropout rates when combined with actionable interventions. Studies on Retrieval-Augmented Generation (RAG) demonstrate that grounding large language models in curriculum-specific vector databases eliminates hallucinations and ensures pedagogical alignment. Vidya synthesizes these findings into a unified production architecture.

---

## 6. System Requirements
### Hardware & Infrastructure
- Cloud Hosting: Node.js runtime environment (Vite / Express backend).
- Database: Supabase PostgreSQL with vector extension (pgvector).
- AI Engine: Google Gemini API (@google/genai SDK).

### Software Stack
- Frontend: React 19, TypeScript, Tailwind CSS, Lucide Icons.
- Backend: Node.js, Express, TypeScript (tsx execution).
- Database & Auth: Supabase JS Client, PostgreSQL RLS.
- Payments: Razorpay SDK (Test/Live webhook support).

---

## 7. Technology Stack Selection Rationale
- **React 19 & TypeScript:** Ensures type safety, component reusability, and high-performance client-side rendering.
- **Tailwind CSS v4:** Provides a modern design system without heavy custom stylesheet overhead.
- **Supabase & PostgreSQL:** Offers robust relational data integrity coupled with row-level security essential for multi-tenant educational software.
- **Google Gemini SDK:** Delivers state-of-the-art multilingual natural language understanding and RAG grounding.

---

## 8. System Architecture
Vidya employs a modern client-server architecture with secure API proxy routes and database-level isolation.
- **Client Tier:** Single-page React application consuming REST endpoints and Supabase subscriptions.
- **Server Tier:** Express.js middleware handling Razorpay webhooks, administrative orchestration, and secure Gemini API proxying.
- **Data Tier:** PostgreSQL database with tables for `institutions`, `profiles`, `students`, `academic_performance`, `attendance`, `predictions`, `learning_paths`, `tutor_sessions`, and `subscriptions`.

---

## 9. Database Design & Schema Overview
Key database tables:
- `institutions`: Tenant metadata, subscription status, plan tier.
- `profiles`: User accounts mapped to roles (`platform_owner`, `institution_admin`, `teacher`, `student`) and `institution_id`.
- `students`: Student demographic and enrollment details.
- `academic_performance`: Subject-wise marks, quiz scores, and term evaluations.
- `student_attendance`: Daily attendance logs and percentage tracking.
- `predictions`: AI-generated risk scores, contributing factors, and confidence metrics.
- `learning_paths`: Custom adaptive milestones assigned to students.

---

## 10. Module Descriptions
1. **Landing & Public Portal:** High-impact institutional introduction, pricing tiers, feature breakdown, and contact/demo lead capture.
2. **Institution Onboarding & Licensing:** Multi-step wizard registering institutions, admin accounts, and automated Razorpay checkout.
3. **Student Intelligence Dashboard:** Real-time attendance, subject breakdown, study plan completion, and explainable AI risk factors.
4. **Teacher & Class Analytics:** Class-level averages, attendance heatmaps, at-risk student alerts, and intervention tracking.
5. **AI Tutor & Multilingual Voice Lab:** Context-aware academic assistant supporting English, Telugu, and Hindi with speech synthesis and voice input.
6. **Adaptive Learning Engine:** Generates customized remediation steps based on formative assessment failures.
7. **Institution Admin Portal:** Staff management, class scheduling, subscription tier monitoring, and system configuration.
8. **Platform Owner Control Center:** Global telemetry, tenant management, billing oversight, and system health checks.

---

## 11. ML Methodology & Explainable Risk Forecasting
Vidya calculates student academic risk scores using deterministic heuristic weighting combined with historical telemetry features:
- Attendance Percentage (< 75% triggers elevated risk).
- Formative Assessment and Examination Marks.
- RAG engagement and homework completion frequency.

### Explainability
Every prediction outputs:
- **Risk Tier:** Low, Medium, High, Critical.
- **Primary Contributing Factors:** e.g., "Attendance dropped by 14% over 30 days", "Mathematics quiz score fell below 50% threshold".
- **Recommended Actions:** Targeted remediation suggestions for teachers and students.

---

## 12. RAG Architecture & Knowledge Retrieval
The RAG subsystem indexes curriculum documents, textbook chapters, and syllabus guidelines into vector embeddings. When a student queries the AI Tutor:
1. The query is embedded and compared against the institutional knowledge base.
2. Relevant context snippets are retrieved.
3. Gemini 2.5 Flash generates a pedagogically sound, grade-appropriate response grounded strictly in the retrieved curriculum.

---

## 13. Security, Multi-Tenancy & Authorization
- **Row-Level Security (RLS):** Supabase RLS policies guarantee that queries are filtered by `institution_id`, preventing cross-tenant data leakage.
- **Role-Based Access Control (RBAC):** Middleware and UI route guards enforce strict permission boundaries for students, teachers, admins, and platform owners.

---

## 14. Testing, Verification & Results
- **Build Verification:** Automated TypeScript compilation (`tsc --noEmit`) and Vite bundling tests pass without errors.
- **Role Auditing:** Verified complete session separation and authorization checks across all four user roles.
- **Payment Integration:** Razorpay subscription checkout tested successfully in Test Mode with signature verification.

---

## 15. Limitations & Ground-Truth Status
- **ML Ground-Truth Status:** Currently marked as **PENDING** in the analytics dashboard because verified post-prediction examination outcome labels are awaiting official institutional sign-off. Synthetic labels are strictly prohibited to maintain academic integrity.
- **Payment Gateway:** Currently operating in Razorpay Test Mode; live production keys require merchant activation.

---

## 16. Future Scope
- Integration with biometric attendance hardware.
- Advanced predictive analytics using deep learning transformer models for multi-year trajectory forecasting.
- Native mobile applications for iOS and Android.

---

## 17. Conclusion
Vidya successfully delivers a production-grade, secure, and intelligent EdTech platform. By combining robust multi-tenant architecture, explainable AI risk prediction, multilingual RAG tutoring, and automated subscription management, Vidya empowers educational institutions to foster proactive student success and administrative excellence.

---

## 18. References
1. Vaswani, A., et al. (2017). "Attention Is All You Need." *Advances in Neural Information Processing Systems*.
2. Baker, R. S., & Inventado, P. S. (2014). "Educational Data Mining and Learning Analytics." *Learning Analytics Primer*.
3. Supabase Documentation. (2025). *Row Level Security and PostgreSQL Multi-Tenancy*.
4. Google GenAI SDK Documentation. (2025). *Gemini API Integration Patterns*.
