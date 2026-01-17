"use client";

import { Badge } from "@/components/ui/badge";

interface ConsentEntry {
    decision: string;
    agreed_by: string[];
    objections: string[];
    decision_type: string;
    scope?: string;
    referenced_decision?: boolean;
    impact?: string;
}

interface ConsentLogProps {
    entries: ConsentEntry[];
}

export function ConsentLog({ entries }: ConsentLogProps) {
    if (entries.length === 0) {
        return (
            <div className="flex items-center justify-center h-40 text-slate-500">
                No decisions/consent recorded yet
            </div>
        );
    }

    // Separate binding vs non-binding
    const nonBinding = entries.filter(e => e.impact === "non-binding" || e.referenced_decision === false);
    const binding = entries.filter(e => !nonBinding.includes(e));

    return (
        <div className="space-y-4">
            {/* Summary */}
            <div className="flex gap-2 text-xs">
                <Badge variant="outline" className="bg-green-500/10 text-green-400">
                    Binding: {binding.length}
                </Badge>
                <Badge variant="outline" className="bg-yellow-500/10 text-yellow-400">
                    Non-binding: {nonBinding.length}
                </Badge>
            </div>

            {/* Binding consent */}
            {binding.length > 0 && (
                <div className="space-y-2">
                    <h4 className="text-xs text-slate-500 uppercase tracking-wider">Binding Decisions</h4>
                    {binding.map((entry, i) => (
                        <ConsentCard key={i} entry={entry} />
                    ))}
                </div>
            )}

            {/* Non-binding (bystander) acknowledgments */}
            {nonBinding.length > 0 && (
                <div className="space-y-2">
                    <h4 className="text-xs text-slate-500 uppercase tracking-wider">Bystander Acknowledgments</h4>
                    {nonBinding.map((entry, i) => (
                        <ConsentCard key={i} entry={entry} />
                    ))}
                </div>
            )}
        </div>
    );
}

function ConsentCard({ entry }: { entry: ConsentEntry }) {
    const isUnanchored = entry.referenced_decision === false || entry.decision_type === "unclear";
    const isNonBinding = entry.impact === "non-binding";

    return (
        <div
            className={`p-4 rounded-xl border ${isUnanchored || isNonBinding
                ? "bg-yellow-500/5 border-yellow-500/30"
                : "bg-slate-800/50 border-slate-700/50"
                }`}
        >
            {/* Warning for non-binding */}
            {(isUnanchored || isNonBinding) && (
                <div className="flex items-center gap-2 mb-3 text-yellow-400">
                    <span>⚠️</span>
                    <span className="text-xs font-medium uppercase tracking-wider">
                        {isNonBinding ? "Non-binding (Bystander)" : "Unanchored Consent"}
                    </span>
                </div>
            )}

            {/* Decision */}
            <p className={`font-medium mb-3 ${isUnanchored || isNonBinding ? "text-yellow-300" : "text-slate-200"}`}>
                {entry.decision.length > 100
                    ? entry.decision.slice(0, 100) + "..."
                    : entry.decision}
            </p>

            {/* Consent type with impact */}
            <div className="flex items-center gap-2 mb-3 flex-wrap">
                <Badge
                    className={
                        entry.decision_type === "explicit"
                            ? "bg-green-500/20 text-green-400 border-green-500/30"
                            : entry.decision_type === "unclear"
                                ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                                : "bg-slate-500/20 text-slate-400 border-slate-500/30"
                    }
                >
                    {entry.decision_type === "explicit"
                        ? "✓ Explicit"
                        : entry.decision_type === "unclear"
                            ? "? Unclear"
                            : "~ Implied"}
                </Badge>
                {entry.impact && (
                    <Badge variant="outline" className={
                        entry.impact === "binding"
                            ? "text-green-400 border-green-500/30"
                            : "text-yellow-400 border-yellow-500/30"
                    }>
                        {entry.impact === "binding" ? "Binding" : "Non-binding"}
                    </Badge>
                )}
            </div>

            {/* Scope */}
            {entry.scope && (
                <div className="mb-3 text-xs">
                    <span className="text-slate-500">Scope: </span>
                    <span className="text-slate-400">{entry.scope}</span>
                </div>
            )}

            {/* Agreed by */}
            <div className="flex flex-wrap gap-2">
                <span className="text-xs text-slate-500">Consented by:</span>
                {entry.agreed_by.map((person, j) => (
                    <Badge key={j} variant="outline" className="bg-green-500/10 text-green-400 border-green-500/20">
                        {person}
                    </Badge>
                ))}
            </div>

            {/* Objections */}
            {entry.objections.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-2">
                    <span className="text-xs text-slate-500">Objections:</span>
                    {entry.objections.map((person, j) => (
                        <Badge key={j} variant="outline" className="bg-red-500/10 text-red-400 border-red-500/20">
                            {person}
                        </Badge>
                    ))}
                </div>
            )}
        </div>
    );
}
