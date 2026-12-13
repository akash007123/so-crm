# SoSapient CRM — Production Real-Time AI Assistant Architecture

## 1. End-to-End Request Flow
```text
Authenticated CRM User (React Drawer /src/components/ai-assistant)
   │  POST /api/v1/ai/chat/stream (Bearer JWT + X-Requested-With)
   ▼
Express Auth + AI Rate Limiter (requireAuth -> aiRateLimiter -> Zod validator)
   │
   ▼
Intent & Security Classifier (intentService.js)
   ├── Prompt injection / role escalation / secret-extraction guard
   ├── Language detection (English / Hindi / Hinglish)
   └── Coreference resolution from verified prior conversation sources
   │
   ▼
Hybrid Query Planner (queryPlanner.js)
   ├── Live Transactional Tools (crmToolRegistry.js -> MongoDB with strict RBAC filter)
   │     ├── leadTools, dealTools, activityTools, employeeTools, analyticsTools
   │     └── actionTools (prepare confirmed mutations -> NEVER auto-executes)
   └── Hybrid RAG Vector Retrieval (retrievalService.js -> vectorSearchService.js)
         ├── Pre-filters AIKnowledgeChunk by role, ownerId, managerId
         ├── MongoDB Atlas $vectorSearch (when VECTOR_PROVIDER=mongodb_atlas)
         │   OR exact cosine similarity + hybrid lexical boost on MongoDB chunks
         └── Post-verifies source access before attaching context
   │
   ▼
Context Builder & Response Validator (contextBuilder.js + responseValidator.js)
   ├── Detects empty results, multi-match ambiguity, or RBAC denials
   ├── Builds structured clickable Source Cards (real /app/* routes only)
   └── Prevents fabricated metrics, phone numbers, dates, or statuses
   │
   ▼
Provider-Independent LLM Layer (llmProvider.js -> geminiProvider.js | openaiProvider.js)
   ├── Streams grounded natural-language answer via SSE (text/event-stream)
   ├── Defaults to Gemini (`gemini-4-hydrogen` + `gemini-embedding-2`)
   └── Optional OpenAI adapter (`OPENAI_API_KEY`) configurable by Admin
   │
   ▼
Persistence & Audit (AIConversation, AIMessage, AIUsageLog, AuditLog)
```

---

## 2. Zero-Hallucination & Security Guarantees
- **Live Source of Truth**: Counts, deal values, pipeline totals, follow-up due dates, and statuses always come from live RBAC-filtered MongoDB queries.
- **Ambiguity Detection**: Multi-match contact/company lookups explicitly present matching candidates with record codes rather than guessing.
- **Confirmed Write Actions**: Status changes, notes, follow-ups, and deal stage moves create a `pendingAction` card and only execute after explicit user confirmation (`POST /api/v1/ai/actions/confirm`), re-checking RBAC/ownership and writing an `AuditLog` entry.
- **No Fake Fallback Answers**: Missing provider keys or upstream API errors propagate cleanly as transparent error events.
- **Zero Client Secrets**: `GEMINI_API_KEY` and `OPENAI_API_KEY` live strictly in server-side `process.env`.
