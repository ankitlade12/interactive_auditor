"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { HealthGauge } from "@/components/HealthGauge";
import { ContractLedger } from "@/components/ContractLedger";
import { RiskReport } from "@/components/RiskReport";
import { ConsentLog } from "@/components/ConsentLog";
import { ThreadViewer } from "@/components/ThreadViewer";
import { SAMPLE_THREADS } from "@/lib/sample_threads";

interface ClarificationPrompt {
  question: string;
  target: string;
  related_to: string;
}

interface AuditResult {
  health_score: number;
  health_breakdown: {
    directives: number;
    acknowledged?: number;
    committed?: number;
    missing_terms: number;
    vague_deadlines?: number;
    hedges: number;
    role_mismatches?: number;
    formula?: string;
  };
  commitments: Array<{
    id: string;
    owner: string | null;
    action: string;
    deadline_raw: string | null;
    deadline_normalized: string | null;
    deadline_is_vague?: boolean;
    deliverable: string | null;
    deliverable_inferred?: boolean;
    dependencies?: string[];
    strength: "explicit" | "implied" | "hedge";
    verifier_status: "supported" | "weakly_supported" | "contradicted";
    completeness: "complete" | "incomplete";
    alignment?: "aligned" | "partial" | "misaligned";
    missing_fields: string[];
    evidence: {
      message_index: number;
      speaker: string;
      text: string;
    };
    linked_directive?: {
      directive_index: number;
      directive_text: string;
      speaker: string;
    };
    counterevidence: string | null;
  }>;
  consent_log: Array<{
    decision: string;
    agreed_by: string[];
    objections: string[];
    decision_type: string;
    scope?: string;
    referenced_decision?: boolean;
    impact?: string;
  }>;
  risks: Array<{
    risk_type: string;
    description: string;
    severity: string;
    severity_reason?: string;
    evidence?: {
      message_index: number;
      speaker: string;
      text: string;
    };
    secondary_evidence?: {
      message_index: number;
      speaker: string;
      text: string;
    };
  }>;
  speech_acts: Array<{
    message_index: number;
    speaker: string;
    text: string;
    act_type: string;
    target: string | null;
    confidence: string;
  }>;
  clarification_prompts?: ClarificationPrompt[];
}

interface StreamingProgress {
  stage: string;
  message: string;
  progress: number;
  complete: boolean;
}

interface HistoryEntry {
  id: string;
  timestamp: string;
  thread_preview: string;
  health_score: number;
  result: AuditResult;
}

const HISTORY_KEY = "commitment_compiler_history";
const MAX_HISTORY = 5;

export default function Home() {
  const [thread, setThread] = useState("");
  const [result, setResult] = useState<AuditResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const [streamProgress, setStreamProgress] = useState<StreamingProgress | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  // Load history from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(HISTORY_KEY);
      if (stored) {
        setHistory(JSON.parse(stored));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Save result to history when audit completes
  useEffect(() => {
    if (result && thread) {
      const entry: HistoryEntry = {
        id: Date.now().toString(),
        timestamp: new Date().toLocaleString(),
        thread_preview: thread.slice(0, 50) + (thread.length > 50 ? "..." : ""),
        health_score: result.health_score,
        result,
      };

      setHistory((prev) => {
        const updated = [entry, ...prev.slice(0, MAX_HISTORY - 1)];
        try {
          localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
        } catch {
          // Ignore localStorage errors
        }
        return updated;
      });
    }
  }, [result, thread]);

  const loadFromHistory = useCallback((entry: HistoryEntry) => {
    setThread(entry.result.speech_acts.map(s => `${s.speaker}: ${s.text}`).join("\n"));
    setResult(entry.result);
  }, []);

  const handleAudit = useCallback(async () => {
    if (!thread.trim()) return;

    setIsLoading(true);
    setError(null);
    setStreamProgress(null);
    setResult(null);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

      // Use streaming endpoint
      const response = await fetch(`${apiUrl}/audit/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread }),
      });

      if (!response.ok) {
        throw new Error("Failed to audit thread");
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE events from buffer
        const lines = buffer.split("\n");
        buffer = lines.pop() || ""; // Keep incomplete line in buffer

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const data = JSON.parse(line.slice(6));
              setStreamProgress({
                stage: data.stage,
                message: data.message,
                progress: data.progress || 0,
                complete: data.complete,
              });

              if (data.complete && data.result) {
                setResult(data.result);
              }
            } catch {
              // Ignore parse errors for incomplete JSON
            }
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setIsLoading(false);
    }
  }, [thread]);

  const handleSelectEvidence = useCallback((messageIndex: number) => {
    setHighlightedIndex(messageIndex);

    // Scroll to message
    const element = document.getElementById(`msg-${messageIndex}`);
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    // Clear highlight after 3 seconds
    setTimeout(() => setHighlightedIndex(null), 3000);
  }, []);

  const loadSample = useCallback((index: number = 0) => {
    const sample = SAMPLE_THREADS[index];
    if (sample) {
      setThread(sample.thread);
    }
  }, []);

  const exportMarkdown = useCallback(() => {
    if (!result) return;

    let md = `# Interaction Receipt\n\n`;
    md += `**Agreement Health Score:** ${result.health_score}/100\n\n`;
    md += `**Metrics:** Directives: ${result.health_breakdown.directives}, Acknowledged: ${result.health_breakdown.acknowledged ?? 0}, Committed: ${result.health_breakdown.committed ?? 0}\n\n`;

    md += `## Commitments\n\n`;

    result.commitments.forEach((c, i) => {
      const deadline = c.deadline_normalized || (c.deadline_is_vague ? `Vague (${c.deadline_raw})` : "Missing");
      const deliverable = c.deliverable ? (c.deliverable_inferred ? `${c.deliverable} (inferred)` : c.deliverable) : "Missing";

      md += `### ${i + 1}. ${c.action}\n`;
      md += `- **Owner:** ${c.owner || "Unassigned"}\n`;
      md += `- **Deadline:** ${deadline}\n`;
      md += `- **Deliverable:** ${deliverable}\n`;
      md += `- **Strength:** ${c.strength}\n`;
      md += `- **Completeness:** ${c.completeness}\n`;
      md += `- **Evidence:** "${c.evidence.text}"\n\n`;
    });

    md += `## Risks\n\n`;
    result.risks.forEach((r, i) => {
      md += `${i + 1}. **${r.risk_type}** (${r.severity}): ${r.description}\n`;
    });

    // Clarification prompts
    if (result.clarification_prompts && result.clarification_prompts.length > 0) {
      md += `\n## Open Clarifications\n\n`;
      md += `Copy and paste these to resolve ambiguity:\n\n`;
      result.clarification_prompts.forEach((p, i) => {
        md += `${i + 1}. @${p.target}: ${p.question}\n`;
      });
    }

    // Download
    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "interaction-receipt.md";
    a.click();
    URL.revokeObjectURL(url);
  }, [result]);

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950">
      {/* Header */}
      <header className="border-b border-slate-800/50 backdrop-blur-sm sticky top-0 z-50 bg-slate-950/80">
        <div className="max-w-[1800px] mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center">
              <span className="text-xl">📋</span>
            </div>
            <div>
              <h1 className="text-xl font-bold text-white">Commitment Compiler</h1>
              <p className="text-xs text-slate-400">Compile conversations into contracts</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative group">
              <Button variant="outline" size="sm" className="pr-8">
                📋 Load Sample
              </Button>
              <div className="absolute right-0 top-full mt-1 w-64 bg-slate-800 border border-slate-700 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                {SAMPLE_THREADS.map((sample, index) => (
                  <button
                    key={sample.id}
                    onClick={() => loadSample(index)}
                    className="w-full px-3 py-2 text-left hover:bg-slate-700 first:rounded-t-lg last:rounded-b-lg transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-1.5 py-0.5 rounded ${sample.category === "slack" ? "bg-purple-500/20 text-purple-400" :
                        sample.category === "email" ? "bg-blue-500/20 text-blue-400" :
                          sample.category === "meeting" ? "bg-green-500/20 text-green-400" :
                            "bg-orange-500/20 text-orange-400"
                        }`}>
                        {sample.category}
                      </span>
                      <span className="text-sm text-slate-300">{sample.title}</span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{sample.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* History dropdown */}
            {history.length > 0 && (
              <div className="relative group">
                <Button variant="outline" size="sm">
                  📜 History ({history.length})
                </Button>
                <div className="absolute right-0 top-full mt-1 w-72 bg-slate-800 border border-slate-700 rounded-lg shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
                  {history.map((entry) => (
                    <button
                      key={entry.id}
                      onClick={() => loadFromHistory(entry)}
                      className="w-full px-3 py-2 text-left hover:bg-slate-700 first:rounded-t-lg last:rounded-b-lg transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-slate-500">{entry.timestamp}</span>
                        <span className={`text-xs px-1.5 py-0.5 rounded ${entry.health_score >= 70 ? "bg-green-500/20 text-green-400" :
                            entry.health_score >= 40 ? "bg-yellow-500/20 text-yellow-400" :
                              "bg-red-500/20 text-red-400"
                          }`}>
                          {entry.health_score}/100
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-0.5 truncate">{entry.thread_preview}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {result && (
              <>
                <Button variant="outline" size="sm" onClick={exportMarkdown}>
                  📄 Export MD
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "audit-result.json";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  📋 Export JSON
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content - Split Pane */}
      <div className="max-w-[1800px] mx-auto p-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 min-h-[calc(100vh-140px)]">

          {/* Left Pane - Input */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-slate-200">Thread Input</h2>
              <span className="text-xs text-slate-500">Format: Speaker: message</span>
            </div>

            <div className="flex-1 flex flex-col bg-slate-900/50 rounded-2xl border border-slate-800/50 overflow-hidden">
              {/* Input area or parsed view */}
              {!result ? (
                <div className="flex-1 flex flex-col p-4">
                  <Textarea
                    value={thread}
                    onChange={(e) => setThread(e.target.value)}
                    placeholder={`Paste your Slack/Email thread here...\n\nExample:\nAlice: Can you review the proposal?\nBob: Sure, I'll take a look by tomorrow.\nAlice: Great, thanks!`}
                    className="flex-1 min-h-[400px] bg-transparent border-0 resize-none focus-visible:ring-0 text-slate-300 placeholder:text-slate-600"
                  />

                  <div className="pt-4 border-t border-slate-800/50 space-y-3">
                    {/* Progress indicator during streaming */}
                    {isLoading && streamProgress && (
                      <div className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs text-slate-400 uppercase tracking-wider">
                            {streamProgress.stage === "stage_a" && "🔍 Classifying Speech Acts"}
                            {streamProgress.stage === "stage_b" && "📋 Extracting Commitments"}
                            {streamProgress.stage === "stage_c" && "⚠️ Detecting Conflicts"}
                            {streamProgress.stage === "stage_d" && "✅ Verifying Evidence"}
                            {streamProgress.stage === "stage_e" && "💬 Generating Clarifications"}
                            {streamProgress.stage === "parsing" && "📝 Parsing Thread"}
                            {streamProgress.stage === "complete" && "✨ Complete!"}
                          </span>
                          <span className="text-xs text-slate-500">{streamProgress.progress}%</span>
                        </div>
                        <div className="w-full bg-slate-700/50 rounded-full h-1.5 overflow-hidden">
                          <motion.div
                            className="h-full bg-gradient-to-r from-blue-500 to-purple-500"
                            initial={{ width: 0 }}
                            animate={{ width: `${streamProgress.progress}%` }}
                            transition={{ duration: 0.3 }}
                          />
                        </div>
                        <p className="text-xs text-slate-500 mt-2">{streamProgress.message}</p>
                      </div>
                    )}

                    <Button
                      onClick={handleAudit}
                      disabled={!thread.trim() || isLoading}
                      className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500"
                    >
                      {isLoading ? (
                        <span className="flex items-center gap-2">
                          <motion.span
                            animate={{ rotate: 360 }}
                            transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                          >
                            ⚙️
                          </motion.span>
                          {streamProgress ? streamProgress.message : "Starting..."}
                        </span>
                      ) : (
                        "🔍 Audit Thread"
                      )}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex-1 overflow-auto">
                  <ThreadViewer
                    rawThread={thread}
                    speechActs={result.speech_acts}
                    highlightedIndex={highlightedIndex}
                  />
                </div>
              )}
            </div>

            {/* Reset button when result is shown */}
            {result && (
              <Button
                variant="outline"
                className="mt-4"
                onClick={() => {
                  setResult(null);
                  setHighlightedIndex(null);
                }}
              >
                ← New Audit
              </Button>
            )}

            {error && (
              <div className="mt-4 p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                {error}
              </div>
            )}
          </div>

          {/* Right Pane - Results */}
          <div className="flex flex-col">
            <h2 className="text-lg font-semibold text-slate-200 mb-4">Audit Results</h2>

            <AnimatePresence mode="wait">
              {!result ? (
                <motion.div
                  key="empty"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex-1 flex items-center justify-center bg-slate-900/50 rounded-2xl border border-slate-800/50"
                >
                  <div className="text-center text-slate-500">
                    <span className="text-4xl mb-4 block">🔍</span>
                    <p>Paste a thread and click "Audit" to see results</p>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="results"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="flex-1 flex flex-col gap-6"
                >
                  {/* Health Gauge */}
                  <HealthGauge
                    score={result.health_score}
                    breakdown={result.health_breakdown}
                  />

                  {/* Tabs for different views */}
                  <div className="flex-1 bg-slate-900/50 rounded-2xl border border-slate-800/50 overflow-hidden">
                    <Tabs defaultValue="contract" className="h-full flex flex-col">
                      <TabsList className="w-full justify-start rounded-none border-b border-slate-800/50 bg-transparent p-0">
                        <TabsTrigger
                          value="contract"
                          className="data-[state=active]:bg-slate-800/50 rounded-none border-b-2 border-transparent data-[state=active]:border-blue-500 px-6"
                        >
                          📋 Ledger ({result.commitments.length})
                        </TabsTrigger>
                        <TabsTrigger
                          value="consent"
                          className="data-[state=active]:bg-slate-800/50 rounded-none border-b-2 border-transparent data-[state=active]:border-purple-500 px-6"
                        >
                          ✓ Consent ({result.consent_log.length})
                        </TabsTrigger>
                        <TabsTrigger
                          value="risks"
                          className="data-[state=active]:bg-slate-800/50 rounded-none border-b-2 border-transparent data-[state=active]:border-red-500 px-6"
                        >
                          ⚠️ Risks ({result.risks.length})
                        </TabsTrigger>
                        <TabsTrigger
                          value="clarify"
                          className="data-[state=active]:bg-slate-800/50 rounded-none border-b-2 border-transparent data-[state=active]:border-green-500 px-6"
                        >
                          💬 Clarify ({result.clarification_prompts?.length || 0})
                        </TabsTrigger>
                      </TabsList>

                      <div className="flex-1 overflow-auto p-4">
                        <TabsContent value="contract" className="m-0 h-full">
                          <ContractLedger
                            commitments={result.commitments}
                            onSelectEvidence={handleSelectEvidence}
                          />
                        </TabsContent>
                        <TabsContent value="consent" className="m-0 h-full">
                          <ConsentLog entries={result.consent_log} />
                        </TabsContent>
                        <TabsContent value="risks" className="m-0 h-full">
                          <RiskReport
                            risks={result.risks}
                            onSelectEvidence={handleSelectEvidence}
                          />
                        </TabsContent>
                        <TabsContent value="clarify" className="m-0 h-full">
                          {result.clarification_prompts && result.clarification_prompts.length > 0 ? (
                            <div className="space-y-4">
                              <div className="flex items-center justify-between">
                                <p className="text-xs text-slate-500 uppercase tracking-wider">
                                  Clarification prompts
                                </p>
                                <button
                                  className="px-3 py-1.5 text-xs bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
                                  onClick={() => {
                                    const allPrompts = result.clarification_prompts!
                                      .map(p => `@${p.target}: ${p.question}`)
                                      .join('\n\n');
                                    navigator.clipboard.writeText(allPrompts);
                                  }}
                                >
                                  📋 Copy all as reply
                                </button>
                              </div>

                              {(() => {
                                const grouped = result.clarification_prompts!.reduce((acc, p) => {
                                  const key = p.target;
                                  if (!acc[key]) acc[key] = [];
                                  acc[key].push(p);
                                  return acc;
                                }, {} as Record<string, typeof result.clarification_prompts>);

                                return Object.entries(grouped).map(([target, prompts]) => (
                                  <div key={target} className="space-y-2">
                                    <h4 className="text-xs text-slate-400 font-medium">
                                      For @{target}
                                    </h4>
                                    {prompts!.map((p, i) => (
                                      <div
                                        key={i}
                                        className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50 hover:border-green-500/30 transition-colors cursor-pointer group"
                                        onClick={() => navigator.clipboard.writeText(`@${p.target}: ${p.question}`)}
                                      >
                                        <p className="text-sm text-slate-300">{p.question}</p>
                                        <p className="text-xs text-slate-500 mt-1 group-hover:text-green-400">
                                          Click to copy
                                        </p>
                                      </div>
                                    ))}
                                  </div>
                                ));
                              })()}
                            </div>
                          ) : (
                            <div className="flex flex-col items-center justify-center h-40 text-green-400">
                              <span className="text-4xl mb-2">✅</span>
                              <span>No clarifications needed</span>
                            </div>
                          )}
                        </TabsContent>
                      </div>
                    </Tabs>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </main>
  );
}
