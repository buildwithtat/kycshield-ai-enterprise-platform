CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS kyc_documents (
    id UUID PRIMARY KEY,
    kyc_id VARCHAR(100) NOT NULL,
    document_type VARCHAR(100),
    content TEXT NOT NULL,
    embedding vector(768),
    risk_score DOUBLE PRECISION,
    ai_status VARCHAR(50) DEFAULT 'PENDING',
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
