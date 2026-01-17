"use client";

import { Badge } from "@/components/ui/badge";

interface LinkedDirective {
    directive_index: number;
    directive_text: string;
    speaker: string;
}

interface Commitment {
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
    linked_directive?: LinkedDirective;
    counterevidence: string | null;
}

interface ContractLedgerProps {
    commitments: Commitment[];
    onSelectEvidence: (messageIndex: number) => void;
}

export function ContractLedger({ commitments, onSelectEvidence }: ContractLedgerProps) {
    const getStrengthBadge = (strength: string) => {
        switch (strength) {
            case "explicit":
                return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Explicit</Badge>;
            case "implied":
                return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Implied</Badge>;
            case "hedge":
                return <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30">Hedge</Badge>;
            default:
                return <Badge variant="outline">{strength}</Badge>;
        }
    };

    const getVerifierBadge = (status: string) => {
        switch (status) {
            case "supported":
                return <span className="text-xs px-2 py-1 rounded-full bg-green-500/10 text-green-400">✅ Supported</span>;
            case "weakly_supported":
                return <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/10 text-yellow-400">⚠️ Weak</span>;
            case "contradicted":
                return <span className="text-xs px-2 py-1 rounded-full bg-red-500/10 text-red-400">❌ Contradicted</span>;
            default:
                return null;
        }
    };

    const getAlignmentBadge = (alignment?: string) => {
        if (!alignment || alignment === "aligned") return null;
        if (alignment === "partial") {
            return <span className="text-xs px-2 py-1 rounded-full bg-yellow-500/10 text-yellow-400">↔ Partial</span>;
        }
        return <span className="text-xs px-2 py-1 rounded-full bg-red-500/10 text-red-400">⊗ Misaligned</span>;
    };

    if (commitments.length === 0) {
        return (
            <div className="flex items-center justify-center h-40 text-slate-500">
                No commitments extracted yet
            </div>
        );
    }

    const confirmed = commitments.filter(c => c.strength === "explicit");
    const candidates = commitments.filter(c => c.strength !== "explicit");

    return (
        <div className="space-y-4">
            {/* Summary badges */}
            <div className="flex gap-2 text-xs">
                <Badge variant="outline" className="bg-green-500/10 text-green-400">
                    Confirmed: {confirmed.length}
                </Badge>
                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400">
                    Needs clarification: {candidates.length}
                </Badge>
            </div>

            {/* Contract rows */}
            <div className="space-y-3">
                {commitments.map((c) => (
                    <div
                        key={c.id}
                        className={`p-4 rounded-xl border transition-colors cursor-pointer group ${c.alignment === "partial" || c.alignment === "misaligned"
                                ? "bg-yellow-500/5 border-yellow-500/30"
                                : "bg-slate-800/50 border-slate-700/50 hover:border-slate-600/50"
                            }`}
                        onClick={() => onSelectEvidence(c.evidence.message_index)}
                    >
                        {/* Header: Action + Badges */}
                        <div className="flex items-start justify-between gap-3 mb-3">
                            <div className="flex-1">
                                <p className="text-slate-200 font-medium leading-snug">{c.action}</p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                {getStrengthBadge(c.strength)}
                                {getVerifierBadge(c.verifier_status)}
                                {getAlignmentBadge(c.alignment)}
                            </div>
                        </div>

                        {/* Linked Directive */}
                        {c.linked_directive && (
                            <div className="mb-3 p-2 bg-blue-500/10 rounded-lg border border-blue-500/20">
                                <p className="text-xs text-blue-400">
                                    📌 Directive #{c.linked_directive.directive_index}:
                                    "{c.linked_directive.directive_text.slice(0, 50)}..."
                                </p>
                            </div>
                        )}

                        {/* Details grid with chips */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mb-3">
                            <div>
                                <span className="text-slate-500 text-xs uppercase tracking-wider block mb-1">Owner</span>
                                {c.owner ? (
                                    <span className="text-slate-300">{c.owner}</span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/10 text-red-400 rounded text-xs">
                                        Missing
                                    </span>
                                )}
                            </div>
                            <div>
                                <span className="text-slate-500 text-xs uppercase tracking-wider block mb-1">Deadline</span>
                                {c.deadline_normalized ? (
                                    <span className="text-slate-300">{c.deadline_normalized}</span>
                                ) : c.deadline_is_vague ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-yellow-500/10 text-yellow-400 rounded text-xs">
                                        Vague ({c.deadline_raw})
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/10 text-red-400 rounded text-xs">
                                        Missing
                                    </span>
                                )}
                            </div>
                            <div>
                                <span className="text-slate-500 text-xs uppercase tracking-wider block mb-1">Deliverable</span>
                                {c.deliverable ? (
                                    <span className="text-slate-300">
                                        {c.deliverable}
                                        {c.deliverable_inferred && (
                                            <span className="text-yellow-400 text-xs ml-1">(inferred)</span>
                                        )}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/10 text-red-400 rounded text-xs">
                                        Missing
                                    </span>
                                )}
                            </div>
                            <div>
                                <span className="text-slate-500 text-xs uppercase tracking-wider block mb-1">Completeness</span>
                                {c.completeness === "complete" ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-green-500/10 text-green-400 rounded text-xs">
                                        Complete
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-red-500/10 text-red-400 rounded text-xs">
                                        Incomplete
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Dependencies */}
                        {c.dependencies && c.dependencies.length > 0 && (
                            <div className="mb-3 p-2 bg-purple-500/10 rounded-lg border border-purple-500/20">
                                <p className="text-xs text-purple-400">
                                    🔗 Dependencies: {c.dependencies.join(", ")}
                                </p>
                            </div>
                        )}

                        {/* Evidence link */}
                        <div className="pt-3 border-t border-slate-700/50">
                            <p className="text-xs text-slate-500 group-hover:text-blue-400 transition-colors">
                                📎 Evidence: "{c.evidence.text.slice(0, 60)}..."
                            </p>
                        </div>

                        {/* Counterevidence */}
                        {c.counterevidence && (
                            <div className="mt-2 p-2 bg-red-500/10 rounded-lg border border-red-500/20">
                                <p className="text-xs text-red-400">❌ Contradicted: {c.counterevidence}</p>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}
