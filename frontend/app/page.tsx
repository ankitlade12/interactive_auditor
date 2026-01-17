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

const SAMPLE_THREAD = `Sarah: Hey team, can someone take the lead on the Q4 presentation?
Mike: I can probably help with that.
Sarah: Great! When can you have a draft ready?
Mike: ASAP, I'll try to get something together.
Lisa: Sounds good to me.
Sarah: @Mike please make sure to include the revenue numbers from Jake's team.
Mike: Will do.`;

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

export default function Home() {
  const [thread, setThread] = useState("");
  const [result, setResult] = useState<AuditResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);

  const handleAudit = useCallback(async () => {
    if (!thread.trim()) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("http://localhost:8000/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ thread }),
      });

      if (!response.ok) {
        throw new Error("Failed to audit thread");
      }

      const data = await response.json();
      setResult(data);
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

  const loadSample = useCallback(() => {
    setThread(SAMPLE_THREAD);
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
              <h1 className="text-xl font-bold text-white">The Interaction Auditor</h1>
              <p className="text-xs text-slate-400">Compile conversations into contracts</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" size="sm" onClick={loadSample}>
              Load Sample
            </Button>
            {result && (
              <Button variant="outline" size="sm" onClick={exportMarkdown}>
                Export Receipt
              </Button>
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

                  <div className="pt-4 border-t border-slate-800/50">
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
                          Auditing...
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
