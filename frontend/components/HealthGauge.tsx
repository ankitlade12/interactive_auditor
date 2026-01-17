"use client";

import { motion } from "framer-motion";
import { useState } from "react";

interface HealthGaugeProps {
    score: number;
    breakdown?: {
        directives: number;
        acknowledged?: number;
        committed?: number;
        incomplete_commitments?: number;
        missing_fields?: number;
        vague_deadlines?: number;
        hedges: number;
        role_mismatches?: number;
        formula?: string;
    };
}

export function HealthGauge({ score, breakdown }: HealthGaugeProps) {
    const [showTooltip, setShowTooltip] = useState(false);

    const getColor = (s: number) => {
        if (s >= 70) return "#22c55e";
        if (s >= 40) return "#eab308";
        return "#ef4444";
    };

    const color = getColor(score);
    const circumference = 2 * Math.PI * 45;
    const strokeDashoffset = circumference - (score / 100) * circumference;

    const D = breakdown?.directives ?? 0;
    const ack = breakdown?.acknowledged ?? 0;
    const committed = breakdown?.committed ?? 0;

    return (
        <div className="relative flex flex-col items-center gap-4 p-6 bg-gradient-to-br from-slate-800/50 to-slate-900/50 rounded-2xl border border-slate-700/50 backdrop-blur-sm">
            <div className="flex items-center gap-2">
                <h3 className="text-sm font-medium text-slate-400 uppercase tracking-wider">
                    Agreement Health
                </h3>
                <button
                    className="w-5 h-5 rounded-full bg-slate-700 text-slate-400 text-xs hover:bg-slate-600 transition-colors flex items-center justify-center"
                    onMouseEnter={() => setShowTooltip(true)}
                    onMouseLeave={() => setShowTooltip(false)}
                    onClick={() => setShowTooltip(!showTooltip)}
                >
                    ?
                </button>
            </div>

            {showTooltip && breakdown?.formula && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="absolute top-16 left-1/2 -translate-x-1/2 z-50 p-4 bg-slate-800 border border-slate-600 rounded-lg shadow-xl text-xs max-w-sm"
                >
                    <p className="text-slate-300 font-mono mb-2 text-center">{breakdown.formula}</p>
                    <div className="text-slate-500 space-y-1">
                        <p>• Base = 50×(Commit%) + 30×(Ack%) + 20</p>
                        <p>• −3 per incomplete commitment</p>
                        <p>• −5 per hedge</p>
                        <p>• −4 per role mismatch</p>
                        <p>• −2 per vague deadline</p>
                    </div>
                </motion.div>
            )}

            <div className="relative w-32 h-32">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="45" fill="none" stroke="rgba(148, 163, 184, 0.1)" strokeWidth="8" />
                    <motion.circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="none"
                        stroke={color}
                        strokeWidth="8"
                        strokeLinecap="round"
                        strokeDasharray={circumference}
                        initial={{ strokeDashoffset: circumference }}
                        animate={{ strokeDashoffset }}
                        transition={{ duration: 1.5, ease: "easeOut" }}
                        style={{ filter: `drop-shadow(0 0 8px ${color})` }}
                    />
                </svg>

                <div className="absolute inset-0 flex items-center justify-center">
                    <motion.span
                        className="text-4xl font-bold"
                        style={{ color }}
                        initial={{ opacity: 0, scale: 0.5 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.5, duration: 0.5 }}
                    >
                        {score}
                    </motion.span>
                </div>
            </div>

            {breakdown && (
                <div className="grid grid-cols-2 gap-2 w-full text-xs">
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Directives</span>
                        <span className="font-mono text-blue-400">{D}</span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Acknowledged</span>
                        <span className="font-mono text-yellow-400">{ack}/{D}</span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Committed</span>
                        <span className="font-mono text-green-400">{committed}/{D}</span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Incomplete</span>
                        <span className="font-mono text-red-400">{breakdown.incomplete_commitments ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Missing Fields</span>
                        <span className="font-mono text-red-400">{breakdown.missing_fields ?? 0}</span>
                    </div>
                    <div className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg">
                        <span className="text-slate-400">Hedges</span>
                        <span className="font-mono text-orange-400">{breakdown.hedges}</span>
                    </div>
                    {(breakdown.vague_deadlines ?? 0) > 0 && (
                        <div className="flex items-center justify-between px-3 py-2 bg-yellow-500/10 rounded-lg border border-yellow-500/20">
                            <span className="text-yellow-400">Vague Deadlines</span>
                            <span className="font-mono text-yellow-400">{breakdown.vague_deadlines}</span>
                        </div>
                    )}
                    {(breakdown.role_mismatches ?? 0) > 0 && (
                        <div className="flex items-center justify-between px-3 py-2 bg-red-500/10 rounded-lg border border-red-500/20">
                            <span className="text-red-400">Role Mismatches</span>
                            <span className="font-mono text-red-400">{breakdown.role_mismatches}</span>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
