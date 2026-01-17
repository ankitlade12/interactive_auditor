"use client";

import { Badge } from "@/components/ui/badge";

interface Risk {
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
}

interface RiskReportProps {
    risks: Risk[];
    onSelectEvidence: (messageIndex: number) => void;
}

export function RiskReport({ risks, onSelectEvidence }: RiskReportProps) {
    const getRiskIcon = (type: string) => {
        switch (type) {
            case "vague_commitment":
                return "🌫️";
            case "missing_term":
                return "❓";
            case "unacknowledged_ask":
                return "🔕";
            case "unanchored_consent":
                return "⚓";
            case "role_mismatch":
                return "🔁";
            case "vague_deadline":
                return "⏰";
            case "dependency_unspecified":
                return "🔗";
            case "collision":
                return "💥";
            default:
                return "⚠️";
        }
    };

    const getRiskLabel = (type: string) => {
        switch (type) {
            case "vague_commitment":
                return "Vague Commitment";
            case "missing_term":
                return "Missing Term";
            case "unacknowledged_ask":
                return "Unacknowledged Ask";
            case "unanchored_consent":
                return "Non-binding Consent";
            case "role_mismatch":
                return "Role Mismatch";
            case "vague_deadline":
                return "Vague Deadline";
            case "dependency_unspecified":
                return "Dependency";
            case "collision":
                return "Logic Collision";
            default:
                return type;
        }
    };

    const getSeverityBadge = (severity: string, reason?: string) => {
        const colors: Record<string, string> = {
            high: "bg-red-500/20 text-red-400 border-red-500/30",
            medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
            low: "bg-slate-500/20 text-slate-400 border-slate-500/30",
        };

        return (
            <div className="flex flex-col items-end gap-1">
                <Badge className={colors[severity] || colors.medium}>{severity}</Badge>
                {reason && <span className="text-[10px] text-slate-500 max-w-[120px] text-right">{reason}</span>}
            </div>
        );
    };

    if (risks.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-40 text-green-400">
                <span className="text-4xl mb-2">✅</span>
                <span>No risks detected</span>
            </div>
        );
    }

    // Group risks by type
    const risksByType = risks.reduce((acc, risk) => {
        if (!acc[risk.risk_type]) {
            acc[risk.risk_type] = [];
        }
        acc[risk.risk_type].push(risk);
        return acc;
    }, {} as Record<string, Risk[]>);

    // Priority order
    const typeOrder = [
        "role_mismatch",
        "missing_term",
        "vague_deadline",
        "vague_commitment",
        "dependency_unspecified",
        "unanchored_consent",
    ];

    const sortedTypes = Object.keys(risksByType).sort((a, b) => {
        const aIdx = typeOrder.indexOf(a);
        const bIdx = typeOrder.indexOf(b);
        return (aIdx === -1 ? 999 : aIdx) - (bIdx === -1 ? 999 : bIdx);
    });

    return (
        <div className="space-y-4">
            {/* Summary badges */}
            <div className="flex flex-wrap gap-2">
                {sortedTypes.map((type) => (
                    <Badge key={type} variant="outline" className="px-3 py-1">
                        {getRiskIcon(type)} {getRiskLabel(type)}: {risksByType[type].length}
                    </Badge>
                ))}
            </div>

            {/* Risk list grouped by type */}
            {sortedTypes.map((type) => (
                <div key={type} className="space-y-2">
                    <h4 className="text-xs text-slate-500 uppercase tracking-wider flex items-center gap-2">
                        {getRiskIcon(type)} {getRiskLabel(type)}
                    </h4>
                    {risksByType[type].map((risk, i) => (
                        <div
                            key={i}
                            className="p-3 bg-slate-800/50 rounded-lg border border-slate-700/50 hover:border-slate-600/50 transition-colors cursor-pointer group"
                            onClick={() => risk.evidence && onSelectEvidence(risk.evidence.message_index)}
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="flex-1">
                                    <p className="text-sm text-slate-300">{risk.description}</p>

                                    {risk.evidence && (
                                        <p className="text-xs text-slate-500 mt-1 group-hover:text-blue-400 transition-colors">
                                            📍 {risk.evidence.speaker}: "{risk.evidence.text.slice(0, 40)}..."
                                        </p>
                                    )}

                                    {risk.secondary_evidence && (
                                        <p className="text-xs text-slate-500 mt-1">
                                            ↳ {risk.secondary_evidence.speaker}: "{risk.secondary_evidence.text.slice(0, 40)}..."
                                        </p>
                                    )}
                                </div>
                                {getSeverityBadge(risk.severity, risk.severity_reason)}
                            </div>
                        </div>
                    ))}
                </div>
            ))}
        </div>
    );
}
