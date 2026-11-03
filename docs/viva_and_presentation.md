# VIDYA: PRESENTATION OUTLINE & 60 VIVA VOCE QUESTIONS & ANSWERS

---

## Part 1: Presentation Structure (20 Slides)
- **Slide 1:** Title Slide (Vidya: AI-Powered Personalized Learning & Student Analytics)
- **Slide 2:** Executive Summary & Vision ("Learn Smarter. Grow Better.")
- **Slide 3:** Problem Statement (Late Intervention, One-Size Education, Fragmented Data)
- **Slide 4:** Platform Overview & Core Modules
- **Slide 5:** Multi-Tenant Architecture & Security (Supabase RLS)
- **Slide 6:** Role-Based Access Control (Owner, Admin, Teacher, Student)
- **Slide 7:** Professional Landing Page & Subscription Tier Catalog
- **Slide 8:** Institution Onboarding & Razorpay Licensing Integration
- **Slide 9:** Student Intelligence Dashboard & Analytics
- **Slide 10:** Explainable AI (XAI) Risk Prediction Methodology
- **Slide 11:** Ground-Truth Audit & Academic Integrity Policy (Pending Validation)
- **Slide 12:** Teacher & Class Performance Analytics
- **Slide 13:** RAG Knowledge Retrieval Architecture
- **Slide 14:** Multilingual AI Tutor (English, Telugu, Hindi)
- **Slide 15:** Voice-Based Learning & Speech Synthesis
- **Slide 16:** Adaptive Learning Paths & Remediation Workflows
- **Slide 17:** Smart Notifications & Event-Driven Alerts
- **Slide 18:** Testing, Verification & Build Results
- **Slide 19:** Limitations & Future Roadmap
- **Slide 20:** Conclusion & Q&A

---

## Part 2: Comprehensive Viva Voce Q&A (60 Questions)

### Architecture & Multi-Tenancy (Q1–Q12)
1. **Q:** What is multi-tenancy and how is it implemented in Vidya?  
   **A:** Multi-tenancy allows multiple institutions to share the same application instance while keeping their data strictly isolated. In Vidya, this is enforced via Supabase PostgreSQL Row-Level Security (RLS) policies keyed on `institution_id`.
2. **Q:** Why use Supabase RLS instead of application-level filtering alone?  
   **A:** Application-level filtering can be bypassed if an API endpoint forgets a `WHERE` clause. RLS operates at the database engine level, guaranteeing that even direct database queries respect tenant boundaries.
3. **Q:** What are the four distinct user roles in Vidya?  
   **A:** Platform Owner, Institution Admin, Teacher, and Student.
4. **Q:** How are role permissions verified?  
   **A:** Through Supabase JWT claims and role checks in middleware and frontend route guards.
5. **Q:** What database powers Vidya?  
   **A:** Supabase PostgreSQL with vector extensions (`pgvector`) for RAG embeddings.
6. **Q:** How does the Express server interact with the React frontend?  
   **A:** The frontend communicates with Express backend routes for webhook processing and secure API proxying, while using the Supabase client directly for authenticated database queries.
7. **Q:** How is environment security maintained?  
   **A:** Sensitive keys (Razorpay secret, Supabase service role key) remain strictly server-side in `.env` files; only public keys are exposed to the client.
8. **Q:** What build tool does Vidya use?  
   **A:** Vite with TypeScript and Tailwind CSS v4.
9. **Q:** How does Vidya handle session management?  
   **A:** Through Supabase Auth session tokens with secure cookie/local storage persistence and automatic token refresh.
10. **Q:** What happens if an unauthorized user attempts to access an admin route?  
    **A:** Route guards intercept the navigation, redirecting the user or displaying an unauthorized access notice.
11. **Q:** How does Vidya ensure high availability?  
    **A:** Through cloud-native deployment on Node.js runtimes with auto-scaling database instances on Supabase.
12. **Q:** What is the purpose of `metadata.json`?  
    **A:** It defines applet capabilities, routing configuration, and security permissions for the AI Studio runtime environment.

### AI, ML & RAG (Q13–Q30)
13. **Q:** What AI model powers Vidya's natural language capabilities?  
    **A:** Google Gemini 2.5 Flash via the `@google/genai` TypeScript SDK.
14. **Q:** What is RAG and why is it used in Vidya's AI Tutor?  
    **A:** Retrieval-Augmented Generation searches institutional curriculum documents and injects relevant snippets into the AI prompt, ensuring factual accuracy and curriculum alignment.
15. **Q:** How does Vidya calculate student academic risk?  
    **A:** By aggregating attendance percentages, formative assessment grades, and RAG engagement telemetry into a weighted risk score.
16. **Q:** What does Explainable AI (XAI) mean in Vidya?  
    **A:** Instead of outputting a black-box score, the model explicitly lists the primary contributing factors (e.g., attendance drop, quiz failure) and recommended remedial actions.
17. **Q:** Why is the model evaluation status currently PENDING?  
    **A:** To maintain strict academic integrity, model metrics (Accuracy, Precision, Recall) are kept PENDING until independently verified post-prediction examination outcomes are linked by institutional academic boards.
18. **Q:** Does Vidya fabricate synthetic ML evaluation numbers?  
    **A:** No. Fabricating metrics violates academic integrity standards. Vidya explicitly discloses pending ground-truth validation.
19. **Q:** What languages are supported by the Multilingual AI Tutor?  
    **A:** English, Telugu, and Hindi.
20. **Q:** How are technical terms handled in multilingual translations?  
    **A:** Technical terms are preserved in English or transliterated to ensure conceptual clarity while explaining in the selected regional language.
21. **Q:** How does voice-based learning work?  
    **A:** Students use browser Speech-to-Text APIs for voice input, and text-to-speech synthesis for audio feedback from the AI Tutor.
22. **Q:** What is an adaptive learning path?  
    **A:** A customized sequence of learning activities generated dynamically based on a student's specific knowledge gaps identified in assessments.
23. **Q:** How are AI prompts protected against prompt injection?  
    **A:** System prompts strictly instruct the model to remain in the persona of an academic tutor and reject off-topic or malicious prompts.
24. **Q:** What embedding model is used for vector search?  
    **A:** Gemini text embedding models stored in PostgreSQL pgvector columns.
25. **Q:** Can teachers override AI recommendations?  
    **A:** Yes, teachers retain full pedagogical control and can approve, modify, or dismiss AI-suggested interventions.
26. **Q:** How frequently are risk predictions updated?  
    **A:** Predictions can be triggered on-demand or updated via scheduled database routines when new grades or attendance logs are ingested.
27. **Q:** What confidence metrics are displayed?  
    **A:** Confidence scores are shown only when supported by calibrated model outputs.
28. **Q:** How do students access their learning profiles?  
    **A:** Through the Student Intelligence Dashboard, which visualizes historical performance, study hours, and strengths/weaknesses.
29. **Q:** What prevents hallucination in the AI Tutor?  
    **A:** Strict RAG grounding where the model is constrained to answer using only the retrieved curriculum context.
30. **Q:** How are student misconceptions identified?  
    **A:** By analyzing incorrect answers on formative quizzes and feeding error patterns into the AI Tutor diagnostic prompt.

### Payments & Subscriptions (Q31–Q45)
31. **Q:** Which payment gateway is integrated into Vidya?  
    **A:** Razorpay.
32. **Q:** Are subscription tiers managed centrally?  
    **A:** Yes, through a centralized plan catalog defining feature entitlements for Starter, Growth, and Enterprise tiers.
33. **Q:** Does Razorpay operate in Live mode or Test mode by default?  
    **A:** Test mode (Sandbox), with clear distinction for production live credentials.
34. **Q:** How are subscription webhooks handled?  
    **A:** Express backend endpoints verify Razorpay webhook signatures and automatically update institutional subscription statuses in the database.
35. **Q:** What happens when an institution's subscription expires?  
    **A:** Access to premium modules is gracefully restricted, prompting renewal via the admin billing portal.
36. **Q:** Can institutions upgrade or downgrade plans?  
    **A:** Yes, through the institution admin billing settings page.
37. **Q:** How is payment security verified?  
    **A:** HMAC-SHA256 signature verification on all Razorpay webhook payloads.
38. **Q:** Are credit card details stored on Vidya servers?  
    **A:** No, all payment transactions are handled securely on Razorpay's PCI-DSS compliant checkout interface.
39. **Q:** What invoices are generated upon payment?  
    **A:** Digital tax invoices containing institutional billing details and subscription duration.
40. **Q:** Can platform owners view global revenue telemetry?  
    **A:** Yes, through the Platform Owner financial analytics dashboard.
41. **Q:** How are trial periods managed?  
    **A:** Trial institutions are flagged in the database with a preset expiration timestamp.
42. **Q:** What feature gating is tied to subscription tiers?  
    **A:** Advanced AI tutoring limits, bulk student import capacity, and custom analytics reporting.
43. **Q:** How are failed payments handled?  
    **A:** Automated notification alerts sent to institution admins and grace period status updates.
44. **Q:** Is multi-currency supported?  
    **A:** INR is primary, with extensible support for USD and other currencies via Razorpay.
45. **Q:** How are refund requests processed?  
    **A:** Initiated manually by platform administrators via the Razorpay merchant dashboard.

### Testing, Security & Operations (Q46–Q60)
46. **Q:** How is code quality maintained?  
    **A:** Through TypeScript type checking (`tsc --noEmit`) and Vite build verification.
47. **Q:** What security measures protect against SQL injection?  
    **A:** Parameterized queries via Supabase JS client and ORM abstractions.
48. **Q:** How are Cross-Site Scripting (XSS) attacks prevented?  
    **A:** React's built-in JSX escaping mechanism automatically sanitizes rendered output.
49. **Q:** What is the strategy for database backups?  
    **A:** Automated daily snapshots managed by Supabase infrastructure.
50. **Q:** How are API rate limits enforced?  
    **A:** Express rate-limiting middleware on proxy and authentication routes.
51. **Q:** What logging mechanisms are in place?  
    **A:** Server-side console and error tracking for API requests and webhook events.
52. **Q:** Can teachers access students outside their assigned classes?  
    **A:** No, database queries and teacher dashboards restrict access to assigned class rosters.
53. **Q:** How are student passwords reset securely?  
    **A:** Through Supabase Auth tokenized email reset links.
54. **Q:** What is the size of the initial dataset?  
    **A:** Scalable to tens of thousands of student records across multiple institutions.
55. **Q:** How does Vidya handle offline connectivity?  
    **A:** Graceful error handling with retry prompts for network interruptions.
56. **Q:** Are accessibility (a11y) standards considered?  
    **A:** Yes, semantic HTML and high-contrast Tailwind color palettes are utilized.
57. **Q:** How is student data privacy ensured under GDPR/FERPA guidelines?  
    **A:** Data minimization, encryption at rest and in transit, and strict role-based access.
58. **Q:** What tools were used for architecture diagramming?  
    **A:** Standardized Mermaid and ASCII system flowcharts documented in `/docs/`.
59. **Q:** How can educational institutions request a live demonstration?  
    **A:** Through the public landing page demo request lead capture form.
60. **Q:** What is the ultimate mission of Vidya EdTech?  
    **A:** To empower every educational institution with intelligent, equitable, and transparent tools that foster holistic student success.
