"use client";

import { useMemo } from "react";

interface SpeechAct {
    message_index: number;
    speaker: string;
    text: string;
    act_type: string;
    target: string | null;
    confidence: string;
}

interface ThreadViewerProps {
    rawThread: string;
    speechActs: SpeechAct[];
    highlightedIndex: number | null;
}

export function ThreadViewer({ rawThread, speechActs, highlightedIndex }: ThreadViewerProps) {
    // Parse thread into messages
    const messages = useMemo(() => {
        const lines = rawThread.trim().split('\n');
        const parsed: { index: number; speaker: string; text: string }[] = [];

        lines.forEach((line, i) => {
            line = line.trim();
            if (!line) return;

            if (line.includes(':')) {
                const [speaker, ...textParts] = line.split(':');
                parsed.push({
                    index: i,
                    speaker: speaker.trim(),
                    text: textParts.join(':').trim()
                });
            }
        });

        return parsed;
    }, [rawThread]);

    // Use proper Speech Act Theory terminology
    const getActBadge = (actType: string) => {
        const badges: Record<string, { color: string; label: string }> = {
            directive: { color: "bg-blue-500/20 text-blue-400 border-blue-500/30", label: "Directive" },
            commissive: { color: "bg-green-500/20 text-green-400 border-green-500/30", label: "Commissive" },
            acceptance: { color: "bg-purple-500/20 text-purple-400 border-purple-500/30", label: "Acceptance" },
            objection: { color: "bg-red-500/20 text-red-400 border-red-500/30", label: "Objection" },
            hedge: { color: "bg-orange-500/20 text-orange-400 border-orange-500/30", label: "Hedge" },
            clarification: { color: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30", label: "Clarification" },
            info: { color: "bg-slate-500/20 text-slate-400 border-slate-500/30", label: "Info" },
        };

        return badges[actType] || badges.info;
    };

    // Highlight hedge words with labels
    const highlightHedges = (text: string) => {
        const hedgePatterns = [
            { pattern: /\b(probably)\b/gi, label: "hedge" },
            { pattern: /\b(maybe)\b/gi, label: "hedge" },
            { pattern: /\b(try|trying)\b/gi, label: "hedge" },
            { pattern: /\b(might)\b/gi, label: "hedge" },
            { pattern: /\b(should be able)\b/gi, label: "hedge" },
            { pattern: /\b(hopefully)\b/gi, label: "hedge" },
            { pattern: /\b(ASAP)\b/gi, label: "vague-time" },
            { pattern: /\b(soon)\b/gi, label: "vague-time" },
            { pattern: /\b(later)\b/gi, label: "vague-time" },
        ];

        let result = text;

        hedgePatterns.forEach(({ pattern, label }) => {
            result = result.replace(pattern, (match) => {
                const color = label === "vague-time" ? "bg-yellow-500/30 text-yellow-300" : "bg-orange-500/30 text-orange-300";
                return `<mark class="${color} px-1 rounded underline decoration-dashed" title="${label}">${match}</mark>`;
            });
        });

        return result;
    };

    if (!rawThread.trim()) {
        return (
            <div className="flex items-center justify-center h-full text-slate-500">
                <p>Paste a conversation thread to analyze</p>
            </div>
        );
    }

    return (
        <div className="space-y-2 p-4">
            {messages.map((msg) => {
                const speechAct = speechActs.find(sa => sa.message_index === msg.index);
                const isHighlighted = highlightedIndex === msg.index;
                const actBadge = speechAct ? getActBadge(speechAct.act_type) : null;

                return (
                    <div
                        key={msg.index}
                        id={`msg-${msg.index}`}
                        className={`p-3 rounded-lg transition-all duration-300 ${isHighlighted
                                ? "bg-blue-500/20 border-2 border-blue-500/50 ring-2 ring-blue-500/30"
                                : "bg-slate-800/30 border border-slate-700/30"
                            }`}
                    >
                        <div className="flex items-start justify-between gap-2 mb-1">
                            <span className="font-semibold text-slate-300">{msg.speaker}</span>
                            {actBadge && (
                                <span className={`text-xs px-2 py-0.5 rounded-full border ${actBadge.color}`}>
                                    {actBadge.label}
                                </span>
                            )}
                        </div>
                        <p
                            className="text-slate-400 text-sm"
                            dangerouslySetInnerHTML={{ __html: highlightHedges(msg.text) }}
                        />
                    </div>
                );
            })}
        </div>
    );
}
