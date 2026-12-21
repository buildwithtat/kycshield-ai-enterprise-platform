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

### Prerequisites

Install the following before starting the project:

1. **Git** - https://git-scm.com/downloads
2. **Docker Desktop** - https://www.docker.com/products/docker-desktop/
3. **WSL 2** for Windows - Docker Desktop can enable this during setup
4. At least **8 GB RAM** recommended
5. At least **10 GB free disk space** for Docker images and the Ollama model

Verify Docker:

```powershell
docker --version
docker compose version
docker info
```

Docker Desktop must be running before executing the next commands.

### 1. Clone the Repository

```powershell
git clone https://github.com/TatPractice/Agentic_AI_Lngchn_grph_crewAI.git
cd Agentic_AI_Lngchn_grph_crewAI
```

If you renamed the GitHub repository, replace the clone URL with the new repository URL.

### 2. Start the Complete Application

From the directory containing `docker-compose.yml`, run:

```powershell
docker compose up --build
```

The first startup downloads container images and the Ollama model. This can take several minutes depending on your internet connection.

To start in the background:

```powershell
docker compose up --build -d
```

### 3. Wait for Ollama Model Download

Check model download progress:

```powershell
docker compose logs -f ollama-model
```

Verify that Ollama has the model:

```powershell
docker compose exec ollama ollama list
```

The `llama3.2:1b` model should appear after downloading.

### 4. Open the Application

| Component | URL |
|---|---|
| KYCShield dashboard | http://localhost:5173 |
| Spring Boot API | http://localhost:8080 |
| FastAPI Swagger documentation | http://localhost:8000/docs |
| Keycloak administration | http://localhost:8180 |
| Ollama API | http://localhost:11434 |
| PostgreSQL | `localhost:5432` |

Open http://localhost:5173 to use the dashboard.

### 5. Run a Test Assessment

1. Enter an applicant assessment in the **AI assessment** text box.
2. Include `Applicant: Applicant Name` to display the applicant name in case lists.
3. Select **Run AI analysis**.
4. Wait for the analysis spinner to finish.
5. Open **Cases** to view the persisted result.

Example:

```text
Applicant: Maya Sharma
Document: Valid Indian passport P8291456
Proof of address: Electricity bill dated 5 December 2026
Assessment request: Verify identity and residential address.
```

### 6. Check Container Status

```powershell
docker compose ps
docker compose logs --tail=100
```

To inspect one service:

```powershell
docker compose logs -f ai-service
docker compose logs -f spring-api
docker compose logs -f react-ui
```

### 7. Stop the Application

Stop containers while preserving PostgreSQL and Ollama data:

```powershell
docker compose down
```

Restart later:

```powershell
docker compose up -d
```

Stop containers and delete application volumes, including KYC records and the downloaded Ollama model:

```powershell
docker compose down -v
```

Only use `down -v` when you want to remove all persisted local data.

## API smoke tests

```powershell
curl http://localhost:8080/api/v1/health
curl http://localhost:8000/health
```

The AI endpoint accepts an ID and text:

```powershell
curl -X POST http://localhost:8000/analyze -H "Content-Type: application/json" -d '{\"kyc_id\":\"KYC-001\",\"text\":\"John Smith supplied a valid passport and a Netherlands proof-of-address document.\"}'
```

## Health Checks

Verify the core services:

```powershell
curl http://localhost:8080/api/v1/health
curl http://localhost:8000/health
curl http://localhost:5173
```

## PostgreSQL Access

The Docker database can be accessed from a VS Code terminal:

```powershell
docker compose exec postgres psql -U kyc -d kyc
```

Run SQL inside `psql`:

```sql
\dt
SELECT kyc_id, ai_status, risk_score, created_at
FROM kyc_documents
ORDER BY created_at DESC;
\q
```

SQLTools connection details:

| Setting | Value |
|---|---|
| Server | `localhost` |
| Port | `5432` |
| Database | `kyc` |
| Username | `kyc` |
| Password | `kyc` |
| Driver | PostgreSQL |

## Keycloak Login

The project imports a demonstration Keycloak realm:

| Setting | Value |
|---|---|
| Realm | `kyc` |
| Username | `kyc-analyst` |
| Password | `kyc-analyst` |
| Admin username | `admin` |
| Admin password | `admin` |

The current React dashboard is available without completing the Keycloak login flow.

## Troubleshooting

### Docker Desktop is not running

Start Docker Desktop and wait until it reports that Docker Engine is running:

```powershell
docker info
```

### Port already in use

Stop the existing project or process using ports `5173`, `5432`, `8000`, `8080`, `8180`, or `11434`.

```powershell
docker compose down
docker compose ps
```

### Ollama model is downloading

The first startup can take time because `llama3.2:1b` is approximately 1.3 GB.

```powershell
docker compose logs -f ollama-model
docker compose exec ollama ollama list
```

The AI service has a fallback review result while Ollama is unavailable.

### React UI does not show new cases

Wait for the loading spinner to finish, then reload the browser:

```text
http://localhost:5173
```

If the issue continues:

```powershell
docker compose logs ai-service
docker compose logs spring-api
docker compose restart ai-service spring-api react-ui
```

### Container builds fail

Rebuild images without cached React or Spring build layers:

```powershell
docker compose build --no-cache
docker compose up -d
```
