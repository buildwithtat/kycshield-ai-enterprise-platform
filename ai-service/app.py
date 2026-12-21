import os
import uuid

import httpx
import psycopg
from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="KYCShield AI Service")
OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3.2:1b")
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://kyc:kyc@localhost:5432/kyc")


class AnalysisRequest(BaseModel):
    kyc_id: str = Field(min_length=1)
    text: str = Field(min_length=1)


@app.get("/health")
def health():
    return {"status": "ok", "service": "ai"}


@app.get("/cases")
def cases():
    try:
        with psycopg.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    SELECT kyc_id, document_type, risk_score, ai_status, created_at, content
                    FROM kyc_documents
                    ORDER BY created_at DESC
                    LIMIT 50
                    """
                )
                rows = cur.fetchall()
        cases = []
        for row in rows:
            content = row[5] or ""
            customer = "New applicant"
            for line in content.splitlines():
                if line.lower().startswith("applicant:"):
                    customer = line.split(":", 1)[1].strip()
                    break
            cases.append({
                "id": row[0],
                "customer": customer,
                "status": row[3] or "REVIEW",
                "riskScore": round(float(row[2] or 50)),
                "createdAt": row[4].isoformat(),
            })
        return {
            "cases": cases
        }
    except psycopg.Error:
        return {"cases": []}


@app.post("/analyze")
async def analyze(payload: AnalysisRequest):
    prompt = (
        "You are a KYC compliance analyst. Evaluate the text for identity, "
        "document, and proof-of-address signals. Return a concise JSON object "
        "with keys: decision (APPROVED|REVIEW|REJECTED), risk_score (0-100), "
        "summary, flags (array). Text: " + payload.text
    )

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            response = await client.post(
                f"{OLLAMA_URL}/api/generate",
                json={"model": OLLAMA_MODEL, "prompt": prompt, "stream": False},
            )
            response.raise_for_status()
            llm_output = response.json().get("response", "")
    except httpx.HTTPError:
        llm_output = '{"decision":"REVIEW","risk_score":50,"summary":"LLM unavailable","flags":["MANUAL_REVIEW"]}'

    risk_score = 50.0
    decision = "REVIEW"
    lowered = payload.text.lower()
    if "valid" in lowered and "passport" in lowered:
        risk_score = 20.0
        decision = "APPROVED"
    if "fraud" in lowered or "fake" in lowered:
        risk_score = 90.0
        decision = "REJECTED"

    stored = False
    try:
        with psycopg.connect(DATABASE_URL) as conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO kyc_documents (id, kyc_id, document_type, content, risk_score, ai_status)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    """,
                    (str(uuid.uuid4()), payload.kyc_id, "AI_ANALYSIS", payload.text, risk_score, decision),
                )
            stored = True
    except psycopg.Error:
        pass

    return {
        "kyc_id": payload.kyc_id,
        "decision": decision,
        "risk_score": risk_score,
        "llm_output": llm_output,
        "stored": stored,
    }
