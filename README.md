# Commitment Compiler

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/downloads/)
[![Next.js 14](https://img.shields.io/badge/Next.js-14+-black.svg)](https://nextjs.org/)
[![OpenAI](https://img.shields.io/badge/OpenAI-GPT--4o-green.svg)](https://openai.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**Compile conversations into contracts — Transform messy Slack/Email threads into structured Execution Contracts with verifiable commitments, consent logs, and risk detection.**

## Quick Highlights

- **5-Stage Compiler Pipeline**: Speech acts, commitment extraction, verification, risk analysis, clarification
- **Agreement Health Score**: Mathematical formula with acknowledgment credit and penalty deductions
- **Evidence-Linked Commitments**: Every commitment traced back to the exact source quote
- **Dual Verification**: LLM extraction + verification pass for accuracy
- **Clarification Prompts**: Copy-paste ready questions to resolve ambiguity
- **Consent Log**: Track decisions, agreements, and objections with scope

## The Problem

Team communication is broken:

- **Slack threads** end with implicit agreements nobody remembers
- **Email chains** contain buried commitments without clear owners
- **"Sure, I'll try"** is not the same as "I will do this by Friday"
- **No audit trail** of who agreed to what, when
- **Ambiguity** leads to dropped balls and finger-pointing

## The Solution

Commitment Compiler treats conversation as a **protocol**, not just text:

- **Speech acts are classified** (Directive, Commissive, Acceptance, Hedge, Objection)
- **Commitments are extracted** with 4 required pillars (Owner, Action, Deadline, Deliverable)
- **Gaps are detected** (missing terms, vague deadlines, unacknowledged asks)
- **Risks are surfaced** (hedges, role mismatches, contradictions)
- **Clarifications are generated** (actionable questions to resolve ambiguity)

---

## Architecture Overview

### High-Level Workflow

```mermaid
graph LR
    subgraph "STAGE A: CLASSIFICATION"
        T["Raw Thread<br/>Slack/Email"] --> SA["Speech Act Classifier<br/>GPT-4o"]
        SA --> CL["Classified Messages<br/>Directive, Commissive, Hedge..."]
    end
    
    subgraph "STAGE B: EXTRACTION"
        CL --> EX["Commitment Extractor<br/>4-Pillar Schema"]
        EX --> CM["Commitments<br/>Owner, Action, Deadline, Deliverable"]
    end
    
    subgraph "STAGE C: VERIFICATION"
        CM --> VF["Verifier Pass<br/>Evidence Validation"]
        VF --> VR["Verified Commitments<br/>Strength + Alignment"]
    end
    
    subgraph "STAGE D: ANALYSIS"
        VR --> RA["Risk Analyzer<br/>Gap Detection"]
        RA --> RK["Risks<br/>Hedge, Mismatch, Vague"]
    end
    
    subgraph "STAGE E: OUTPUT"
        RK --> CG["Dynamic Clarifier<br/>GPT-4o"]
        CG --> HS["Health Score<br/>+ Execution Receipt"]
    end
    
    style T fill:#e1f5ff
    style CM fill:#fff4e1
    style VR fill:#c8e6c9
    style RK fill:#ffcdd2
    style HS fill:#f3e5f5
```

### System Architecture

```mermaid
graph TB
    UI["NEXT.JS DASHBOARD<br/>Split-Pane IDE Layout"]
    
    subgraph "FRONTEND LAYER"
        TI["Thread Input<br/>Raw Conversation"]
        HG["Health Gauge<br/>Animated Score"]
        CL["Contract Ledger<br/>Commitment Table"]
        RL["Risk Report<br/>Issue Cards"]
        CN["Consent Log<br/>Decision Tracker"]
        CP["Clarify Tab<br/>Copy-Paste Prompts"]
    end
    
    subgraph "API LAYER"
        FP["FastAPI Backend<br/>/audit Endpoint"]
    end
    
    subgraph "PIPELINE LAYER"
        SA["Stage A<br/>Speech Act Classifier"]
        EB["Stage B<br/>Commitment Extractor"]
        VF["Stage C<br/>Verifier Pass"]
        RA["Stage D<br/>Risk Analyzer"]
        CG["Stage E<br/>Dynamic Clarifier"]
        HS["Health Calculator<br/>Score + Breakdown"]
    end
    
    subgraph "LLM LAYER"
        GPT["OpenAI GPT-4o<br/>JSON Mode"]
    end
    
    UI --> TI
    UI --> HG
    UI --> CL
    UI --> RL
    UI --> CN
    UI --> CP
    
    TI --> FP
    FP --> SA
    SA --> EB
    EB --> VF
    VF --> RA
    RA --> CG
    CG --> HS
    HS --> FP
    
    SA --> GPT
    EB --> GPT
    VF --> GPT
    RA --> GPT
    CG --> GPT
    
    style UI fill:#e1f5ff,stroke:#0288d1,stroke-width:2px
    style FP fill:#c8e6c9,stroke:#388e3c,stroke-width:2px
    style GPT fill:#ffe0b2,stroke:#e64a19,stroke-width:2px
```

---

## The Mathematical Core

### Agreement Health Formula

The health score balances acknowledgment credit with penalty deductions:

$$Health = (50 \times \frac{Committed}{Directives} + 30 \times \frac{Acknowledged}{Directives} + 20) - Penalties$$

### Penalty Breakdown

| Penalty | Points | Trigger |
|---------|--------|---------|
| Incomplete Commitment | -3 | Missing required fields (owner, deadline, deliverable) |
| Hedge Detected | -5 | "try", "probably", "might", "ASAP" |
| Role Mismatch | -4 | Commitment doesn't match ask scope |
| Vague Deadline | -2 | Non-specific time reference |

### Score Thresholds

| Score | Classification | Meaning |
|-------|----------------|---------|
| **70-100** | Healthy | Clear commitments, minimal gaps |
| **40-69** | At Risk | Some ambiguity, action needed |
| **0-39** | Critical | Major gaps, immediate clarification required |

---

## Pipeline Stages

### Stage A: Speech Act Classification (Linter)

Classifies each message using pragmatics theory:

| Act Type | Description | Example |
|----------|-------------|---------|
| **Directive** | Ask, request, question | "Can you review this by Friday?" |
| **Commissive** | Promise, commitment | "I'll have it done by EOD" |
| **Acceptance** | Agreement, consent | "Sounds good, I'm in" |
| **Hedge** | Uncertain commitment | "I'll try to get to it" |
| **Objection** | Pushback, decline | "I can't take this on right now" |
| **Assertive** | Statement of fact | "The report is ready" |

### Stage B: Commitment Extraction

Extracts the **4 Pillars** for each commitment:

| Pillar | Required | Example |
|--------|----------|---------|
| **Owner** | Yes | "Mike" |
| **Action** | Yes | "send the Q4 report" |
| **Deadline** | Recommended | "by Friday" or "ASAP" (vague) |
| **Deliverable** | Recommended | "Q4 presentation slides" |

Also tracks:
- **Dependencies**: External blockers mentioned
- **Linked Directive**: Which ask this responds to
- **Evidence**: Exact quote from thread

### Stage C: Verifier Pass

Validates each commitment:

- **Evidence Check**: Quote exists verbatim in thread
- **Strength Rating**: Explicit / Implied / Hedge
- **Alignment Check**: Commitment scope matches directive
- **Counterevidence Scan**: Looks for contradictions

### Stage D: Risk Analysis

Detects gaps and issues:

| Risk Type | Severity | Description |
|-----------|----------|-------------|
| `unacknowledged_ask` | High | Directive with no response |
| `hedge_commitment` | Medium | Weak language detected |
| `missing_deadline` | Medium | No time reference |
| `missing_owner` | Medium | No clear owner |
| `vague_deadline` | Low | Non-specific time ("soon", "ASAP") |
| `role_mismatch` | Medium | Commitment doesn't match ask |

### Stage E: Dynamic Clarifier

Uses GPT-4o to generate natural, context-aware questions to resolve ambiguity:

```
@Mike: By what specific date can you have the Q4 presentation ready?
@Mike: What will the Q4 presentation deliverable include?
```

---

## Features

### Dashboard
- **Split-Pane Layout** — Thread on left, results on right
- **Animated Health Gauge** — Visual score with formula breakdown
- **Real-Time Progress** — Live progress bar with stage-by-stage updates
- **Evidence Click-through** — Click commitment to highlight source message
- **Hedge Highlighting** — "probably", "ASAP", "try" marked visually

### Contract Ledger
- **Commitment Table** — Owner, Action, Deadline, Deliverable
- **Completeness Badges** — Complete / Incomplete status
- **Strength Indicators** — Explicit / Implied / Hedge
- **Missing Field Warnings** — Red highlights for gaps

### Risk Report
- **Severity Grouping** — High / Medium / Low sections
- **Evidence Links** — Click to see source message
- **Actionable Descriptions** — What to do about each risk

### Consent Log
- **Decision Tracking** — Who agreed to what
- **Objection Recording** — Dissent captured
- **Scope Tagging** — task, process, delegation

### Clarify Tab
- **Per-Person Grouping** — Questions organized by recipient
- **One-Click Copy** — Click any prompt to copy
- **Copy All Button** — Export all prompts at once

### Export
- **Markdown Receipt** — Full audit as downloadable .md file
- **JSON Export** — Structured data for programmatic use
- **Audit History** — Last 5 audits saved locally with quick recall

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | Next.js 14 + React | Split-pane dashboard |
| **Styling** | Tailwind CSS + shadcn/ui | Modern UI components |
| **Animations** | Framer Motion | Health gauge, transitions |
| **Backend** | FastAPI + Python | /audit endpoint |
| **LLM Engine** | OpenAI GPT-4o | Classification + extraction |
| **Validation** | Pydantic 2.0 | Schema enforcement |
| **Package Manager** | uv | Fast Python dependency management |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- OpenAI API Key

### Installation

```bash
# Clone and navigate
git clone https://github.com/ankitlade12/commitment-compiler.git
cd commitment-compiler

# Backend setup
uv sync
cp .env.example .env
# Edit .env and add: OPENAI_API_KEY=your_key_here

# Start backend
uv run uvicorn src.main:app --reload --port 8000

# Frontend setup (new terminal)
cd frontend
npm install
npm run dev
```

### Usage

1. Open [http://localhost:3000](http://localhost:3000)
2. Paste a Slack/Email thread (format: `Speaker: message` or Slack JSON export)
3. Or hover **Load Sample** → select a sample scenario
4. Click **Audit Thread** and watch the progress bar
5. Review commitments, risks, and health score
6. Copy clarification prompts to resolve gaps
7. Export as Markdown or JSON

---

## Example

### Input Thread

```
Sarah: Hey team, can someone take the lead on the Q4 presentation?
Mike: I can probably help with that.
Sarah: Great! When can you have a draft ready?
Mike: ASAP, I'll try to get something together.
Lisa: Sounds good to me.
Sarah: @Mike please make sure to include the revenue numbers from Jake's team.
Mike: Will do.
```

### Output Analysis

| Metric | Value |
|--------|-------|
| Health Score | 41/100 |
| Directives | 3 |
| Acknowledged | 2/3 |
| Committed | 1/3 |
| Incomplete | 2 |
| Hedges | 1 |

### Detected Risks

1. **hedge_commitment** (Medium): "I can probably help" — weak commitment language
2. **vague_deadline** (Low): "ASAP" is not a specific deadline
3. **missing_deliverable** (Medium): No clear output specified for presentation

### Generated Clarifications

```
@Mike: By what specific date can you have the Q4 presentation draft ready?
@Mike: What specific deliverable will you produce for the Q4 presentation?
```

---

## Project Structure

```
commitment-compiler/
├── src/
│   ├── main.py              # FastAPI app and /audit endpoint
│   ├── pipeline.py          # 5-stage compiler pipeline
│   └── schemas.py           # Pydantic models (SpeechAct, Commitment, Risk)
├── frontend/
│   ├── app/
│   │   └── page.tsx         # Main dashboard component
│   └── components/
│       ├── HealthGauge.tsx  # Animated score display
│       ├── ContractLedger.tsx # Commitment table
│       ├── RiskReport.tsx   # Risk cards
│       ├── ConsentLog.tsx   # Decision tracker
│       └── ThreadViewer.tsx # Annotated thread display
├── .env.example             # Environment template
├── pyproject.toml           # Python dependencies
└── README.md                # This file
```

---

## Configuration

### Local Development

```bash
# Backend .env file
OPENAI_API_KEY=your_key_here    # Required: OpenAI API key
FRONTEND_URL=http://localhost:3000  # Optional: CORS origin

# Frontend .env.local file
NEXT_PUBLIC_API_URL=http://localhost:8000  # Optional: API URL
```

### Deployment

**Frontend (Vercel):**
```bash
cd frontend && vercel deploy
```
Set `NEXT_PUBLIC_API_URL` to your backend URL.

**Backend (Railway/Render):**
```bash
railway up  # or use render.toml
```
Set `OPENAI_API_KEY` and `FRONTEND_URL` for CORS.

---

## Hackathon Innovation

### Why This Stands Out

1. **Novel Problem Space**
   - First tool to treat conversations as compilable protocols
   - Fills gap between chat and project management

2. **Linguistic Foundation**
   - Based on Speech Act Theory (Austin, Searle)
   - Pragmatics-based classification, not just keyword matching

3. **Compiler Metaphor**
   - 5-stage pipeline mirrors compilation (lex, parse, analyze, optimize, emit)
   - Deterministic health formula, not vibe-based scoring

4. **Actionable Output**
   - Copy-paste clarification prompts
   - Exportable markdown receipt
   - Evidence-linked commitments

5. **Full-Stack Implementation**
   - Production-ready FastAPI backend
   - Polished Next.js dashboard
   - Real-time evidence highlighting

### The Gap We Fill

| Feature | Chat Tools | Project Management | Commitment Compiler |
|---------|-----------|-------------------|---------------------|
| Conversation Storage | Yes | No | Yes |
| Commitment Extraction | No | Manual | Automatic |
| Gap Detection | No | No | Yes |
| Health Scoring | No | No | Yes |
| Clarification Prompts | No | No | Yes |
| Evidence Linking | No | No | Yes |

---

## Future Enhancements

- **Multi-Thread Analysis** — Compare commitments across channels
- **Calendar Integration** — Auto-create events from deadlines
- **Slack Bot** — Real-time audit as conversations happen
- **Team Analytics** — Track commitment patterns over time
- **Custom Prompts** — Configure clarification question templates

---

## License

MIT License - see LICENSE file

---

**Built for United Hacks V6**

*"Most AI tools focus on content. We focus on commitments."*
