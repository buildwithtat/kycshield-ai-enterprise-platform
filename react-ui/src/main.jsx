import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";

function App() {
  const [cases, setCases] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [activeView, setActiveView] = useState("Overview");
  const [isCasesLoading, setIsCasesLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [text, setText] = useState("John Smith supplied a valid passport and a Netherlands proof-of-address document.");
  const navigationLocked = isCasesLoading || isAnalyzing;

  useEffect(() => {
    refreshCases();
  }, []);

  async function refreshCases() {
    setIsCasesLoading(true);
    try {
      const response = await fetch("/api/v1/cases");
      if (!response.ok) throw new Error("Unable to load cases");
      const latestCases = await response.json();
      setCases(latestCases);
    } catch {
      setCases([
        { id: "KYC-1042", customer: "Jordan Lee", status: "APPROVED", riskScore: 18 },
        { id: "KYC-1043", customer: "Morgan Patel", status: "REVIEW", riskScore: 54 },
        { id: "KYC-1044", customer: "Alex Chen", status: "REJECTED", riskScore: 91 }
      ]);
    } finally {
      setIsCasesLoading(false);
    }
  }

  async function runAnalysis() {
    setIsAnalyzing(true);
    setAnalysis(null);
    try {
      const kycId = `KYC-${Date.now().toString().slice(-6)}`;
      const response = await fetch("/api/v1/cases/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kyc_id: kycId, text })
      });
      if (!response.ok) throw new Error("Unable to run AI assessment");
      const result = await response.json();
      setAnalysis(result);
      await refreshCases();
    } catch (error) {
      setAnalysis({ decision: "ERROR", risk_score: 0, error: error.message });
    } finally {
      setIsAnalyzing(false);
    }
  }

  return (
    <main>
      <aside>
        <div className="brand"><span>K</span> KYCSHIELD AI</div>
        <nav>
          <button disabled={navigationLocked} className={activeView === "Overview" ? "active" : ""} onClick={() => setActiveView("Overview")}>◆ Overview</button>
          <button disabled={navigationLocked} className={activeView === "Cases" ? "active" : ""} onClick={() => setActiveView("Cases")}>◫ Cases</button>
          <button disabled={navigationLocked} className={activeView === "Documents" ? "active" : ""} onClick={() => setActiveView("Documents")}>⌁ Documents</button>
          <button disabled={navigationLocked} className={activeView === "Risk models" ? "active" : ""} onClick={() => setActiveView("Risk models")}>◈ Risk models</button>
          <button disabled={navigationLocked} className={activeView === "Audit log" ? "active" : ""} onClick={() => setActiveView("Audit log")}>⊙ Audit log</button>
        </nav>
        <div className="analyst">AK <div><strong>Analyst</strong><small>Compliance team</small></div></div>
      </aside>
      <section className="content">
        <header><div><p>COMPLIANCE WORKSPACE</p><h1>{activeView === "Overview" ? "KYC Overview" : activeView}</h1></div><span className="secure">● System operational</span></header>
        {activeView === "Cases" ? (
          <article className="panel">
            <div className="panel-head"><h2>All KYC cases</h2><button disabled={navigationLocked} onClick={() => setActiveView("Overview")}>Back to overview</button></div>
            {isCasesLoading ? (
              <div className="component-loader" role="status" aria-label="Loading KYC cases"><span className="spinner" />Loading cases...</div>
            ) : (
            <table><thead><tr><th>CASE ID</th><th>CUSTOMER</th><th>STATUS</th><th>RISK</th><th>ACTION</th></tr></thead>
              <tbody>{cases.map(c => <tr key={c.id}><td>{c.id}</td><td>{c.customer}</td><td><span className={`badge ${c.status.toLowerCase()}`}>{c.status}</span></td><td>{c.riskScore}%</td><td><button className="case-action" disabled={navigationLocked} onClick={() => setActiveView("Overview")}>Open</button></td></tr>)}</tbody>
            </table>
            )}
          </article>
        ) : activeView !== "Overview" ? (
          <article className="panel empty-view">
            <h2>{activeView}</h2>
            <p>{activeView} functionality is ready for integration with the compliance workflow.</p>
            <button className="analyze" disabled={navigationLocked} onClick={() => setActiveView("Overview")}>Return to overview</button>
          </article>
        ) : (
          <>
            <div className="stats">
              <article><small>Open cases</small><strong>128</strong><span className="green">↗ 12 this week</span></article>
              <article><small>High risk</small><strong>24</strong><span className="red">Requires review</span></article>
              <article><small>Automated decisions</small><strong>87%</strong><span className="green">↑ 4.2%</span></article>
              <article><small>Avg. review time</small><strong>18m</strong><span className="green">↓ 6m</span></article>
            </div>
            <div className="grid">
              <article className="panel">
                <div className="panel-head"><h2>Recent cases</h2><button disabled={navigationLocked} onClick={() => setActiveView("Cases")}>View all</button></div>
                {isCasesLoading ? (
                  <div className="component-loader" role="status" aria-label="Loading recent cases"><span className="spinner" />Loading cases...</div>
                ) : (
                <table><thead><tr><th>CASE ID</th><th>CUSTOMER</th><th>STATUS</th><th>RISK</th></tr></thead>
                  <tbody>{cases.map(c => <tr key={c.id}><td>{c.id}</td><td>{c.customer}</td><td><span className={`badge ${c.status.toLowerCase()}`}>{c.status}</span></td><td>{c.riskScore}%</td></tr>)}</tbody>
                </table>
                )}
              </article>
              <article className="panel ai">
                <div className="panel-head"><h2>AI assessment</h2><span>Ollama</span></div>
                <textarea disabled={isAnalyzing} value={text} onChange={e => setText(e.target.value)} aria-label="KYC evidence" />
                <button className="analyze" disabled={isAnalyzing} onClick={runAnalysis}>
                  {isAnalyzing ? <><span className="spinner small" />Analyzing case...</> : "Run AI analysis"}
                </button>
                {isAnalyzing && <div className="component-loader analysis-loader" role="status"><span className="spinner" />Processing document and saving result...</div>}
                {analysis && !isAnalyzing && <div className="result"><strong>{analysis.decision}</strong><span>Risk {analysis.risk_score}%</span></div>}
              </article>
            </div>
          </>
        )}
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
