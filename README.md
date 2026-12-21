# KYCShield AI — Enterprise Compliance Platform

KYCShield AI is an enterprise-grade, local-first KYC compliance platform integrating React, Spring Boot, Keycloak, FastAPI, Ollama, PostgreSQL + pgvector, AWS IAM, and CloudTrail.

## AI Workflow

The AI workflow is designed to keep document analysis local and auditable.

```text
React UI
  -> Spring Boot API
  -> FastAPI AI service
  -> Ollama local LLM
  -> FastAPI normalizes the result
  -> PostgreSQL + pgvector stores the assessment
  -> Spring Boot returns the result
  -> React refreshes the case list
```

### How FastAPI is Used

FastAPI provides the AI integration layer. It exposes:

| Endpoint | Purpose |
|---|---|
| `POST /analyze` | Receives a case ID and KYC document text, obtains an assessment, and persists the result |
| `GET /cases` | Returns persisted cases from PostgreSQL |
| `GET /health` | Reports AI service availability |
| `GET /docs` | Provides the interactive Swagger API interface |

Spring Boot forwards UI analysis requests to FastAPI instead of calling Ollama or PostgreSQL directly. This keeps the AI provider and database logic isolated from the business API.

### What is Sent to Ollama

FastAPI sends a compliance-focused prompt containing the applicant text to the Ollama `/api/generate` endpoint:

```json
{
  "model": "llama3.2:1b",
  "prompt": "You are a KYC compliance analyst. Evaluate the text for identity, document, and proof-of-address signals...",
  "stream": false
}
```

The Ollama container is configured through `OLLAMA_URL` and `OLLAMA_MODEL`.

### What is Received from Ollama

Ollama returns generated text. It can include a free-form explanation or JSON-like compliance content. FastAPI currently preserves this response as `llm_output` and also applies deterministic application-level KYC rules for the persisted dashboard result:

| Text Signal | Decision | Risk Score |
|---|---|---|
| Contains `valid` and `passport` | `APPROVED` | `20` |
| Contains `fraud` or `fake` | `REJECTED` | `90` |
| No decisive signal | `REVIEW` | `50` |
| Ollama connection fails | `REVIEW` | `50` |

This fallback ensures the platform remains usable while Ollama is unavailable or still downloading its model.

### AI Assessment Result

The analysis response returned to Spring Boot and React contains:

```json
{
  "kyc_id": "KYC-901234",
  "decision": "APPROVED",
  "risk_score": 20,
  "llm_output": "Generated Ollama analysis text",
  "stored": true
}
```

PostgreSQL stores the case ID, document text, document type, AI decision, risk score, and timestamp. The pgvector column is available for future semantic document retrieval and similarity search.

### Running an AI Assessment

1. Open http://localhost:5173.
2. Enter applicant and document details in the **AI assessment** box.
3. Select **Run AI analysis**.
4. FastAPI sends the text to Ollama and stores the assessment.
5. React refreshes the recent-cases and all-cases views.

Example:

```text
Applicant: Maya Sharma
Document: Valid Indian passport P8291456
Proof of address: Electricity bill dated 5 December 2026
Assessment request: Verify identity and residential address.
```

## Services

| Service | URL |
|---|---|
| React UI | http://localhost:5173 |
| Spring KYC API | http://localhost:8080 |
| FastAPI AI | http://localhost:8000/docs |
| Keycloak | http://localhost:8180 |
| PostgreSQL | localhost:5432 |
| Ollama | http://localhost:11434 |

## Quick start

```powershell
docker compose up --build
```

Then open the React UI and log in with `kyc-analyst` / `kyc-analyst`.

## API smoke tests

```powershell
curl http://localhost:8080/api/v1/health
curl http://localhost:8000/health
```

The AI endpoint accepts an ID and text:

```powershell
curl -X POST http://localhost:8000/analyze -H "Content-Type: application/json" -d '{\"kyc_id\":\"KYC-001\",\"text\":\"John Smith supplied a valid passport and a Netherlands proof-of-address document.\"}'
```
