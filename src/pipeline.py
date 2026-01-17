"""The Interaction Auditor - 4-Stage Compiler Pipeline"""

import json
import os
from openai import OpenAI
from .schemas import (
    SpeechAct, SpeechActType, Commitment, CommitmentStrength,
    EvidenceSpan, Risk, ConsentEntry, AuditResult,
    VerifierStatus, Completeness, LinkedDirective, Alignment,
    ClarificationPrompt
)

_client = None

VAGUE_TIME_WORDS = ["asap", "soon", "later", "when i can", "when possible", 
                    "sometime", "eventually", "at some point", "shortly"]

LEADERSHIP_WORDS = ["lead", "own", "responsible", "in charge", "head up", "take the lead"]
SUPPORT_WORDS = ["help", "assist", "support", "contribute", "chip in"]


def get_client():
    global _client
    if _client is None:
        api_key = os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OPENAI_API_KEY environment variable is not set.")
        _client = OpenAI(api_key=api_key)
    return _client


def parse_thread(raw_thread: str) -> list[dict]:
    messages = []
    lines = raw_thread.strip().split('\n')
    
    for i, line in enumerate(lines):
        line = line.strip()
        if not line:
            continue
        if ':' in line:
            speaker, text = line.split(':', 1)
            messages.append({
                "index": i,
                "speaker": speaker.strip(),
                "text": text.strip()
            })
        else:
            if messages:
                messages[-1]["text"] += " " + line
    
    return messages


def is_vague_deadline(deadline: str | None) -> bool:
    if not deadline:
        return False
    return any(vague in deadline.lower().strip() for vague in VAGUE_TIME_WORDS)


def normalize_deadline(deadline_raw: str | None) -> tuple[str | None, bool]:
    if not deadline_raw:
        return None, False
    if is_vague_deadline(deadline_raw):
        return None, True
    return deadline_raw, False


LINTER_PROMPT = """You are a Speech Act classifier. Analyze each message and classify its primary intent.

SPEECH ACT TYPES:
- directive: Request, ask, question, command
- commissive: Promise, commitment, pledge
- acceptance: Agreement, approval, consent
- objection: Pushback, decline, disagreement  
- clarification: Question about scope/details
- hedge: Uncertain commitment ("I'll try", "probably")
- info: Just providing information

Output JSON:
{
  "classifications": [
    {
      "message_index": 0,
      "speaker": "Name",
      "text": "original text",
      "act_type": "directive|commissive|acceptance|objection|clarification|hedge|info",
      "target": "who is addressed (or null)",
      "confidence": "high|medium|low"
    }
  ]
}

Be careful:
- "I'll try"/"probably" → hedge
- "Sounds good"/"OK" → acceptance
- "I will do X" → commissive
"""


def stage_a_linter(messages: list[dict]) -> list[SpeechAct]:
    formatted = "\n".join([f"{m['index']}. {m['speaker']}: {m['text']}" for m in messages])
    
    response = get_client().chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": LINTER_PROMPT},
            {"role": "user", "content": f"Classify these messages and respond in JSON format:\n\n{formatted}"}
        ],
        response_format={"type": "json_object"}
    )
    
    result = json.loads(response.choices[0].message.content)
    
    return [
        SpeechAct(
            message_index=item["message_index"],
            speaker=item["speaker"],
            text=item["text"],
            act_type=SpeechActType(item["act_type"]),
            target=item.get("target"),
            confidence=item.get("confidence", "high")
        )
        for item in result.get("classifications", [])
    ]


EXTRACTOR_PROMPT = """You are a Commitment Extractor. Extract concrete commitments from the conversation.

For each COMMISSIVE or HEDGE, extract:
1. Owner: Who is committing?
2. Action: What are they committing to do?
3. Deadline: When? (exact text or null) - "ASAP", "soon" etc are vague, still include them
4. Deliverable: What tangible output will be produced? (NOT roles like "lead" or "support")
5. Dependencies: External dependencies mentioned IN THE COMMITMENT or the directive it responds to
6. Linked Directive: Which ask does this respond to?

CRITICAL RULES:
- "take the lead" or "help with" are ROLES, not deliverables. Set deliverable=null for these.
- Only mark deliverable_inferred=true if you reasoned about what the output should be
- Dependencies belong to the commitment that ACCEPTS them, not earlier ones
- If directive mentions a dependency and someone says "Will do", that commitment has the dependency

Output JSON:
{
  "commitments": [
    {
      "id": "c1",
      "owner": "Mike",
      "action": "send the report",
      "deadline_raw": "ASAP" or "by Friday" or null,
      "deliverable": "Q4 report" or null,
      "deliverable_inferred": true/false,
      "dependencies": ["Jake's team revenue numbers"],
      "strength": "explicit|implied|hedge",
      "linked_directive_index": 0,
      "linked_directive_text": "Can you send the report?",
      "linked_directive_speaker": "Sarah",
      "evidence": {
        "message_index": 2,
        "speaker": "Mike",
        "text": "exact quote"
      }
    }
  ]
}

STRENGTH:
- explicit: Clear "I will X" or "Will do"
- implied: Reasonable inference
- hedge: Contains "try", "probably", "might"
"""


def stage_b_extractor(messages: list[dict], speech_acts: list[SpeechAct]) -> list[Commitment]:
    formatted = "\n".join([f"{m['index']}. {m['speaker']}: {m['text']}" for m in messages])
    
    directives = [sa for sa in speech_acts if sa.act_type == SpeechActType.DIRECTIVE]
    directives_summary = "\n".join([
        f"Directive #{i} (msg {d.message_index}): {d.speaker}: {d.text}"
        for i, d in enumerate(directives)
    ])
    
    response = get_client().chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": EXTRACTOR_PROMPT},
            {"role": "user", "content": f"Thread:\n{formatted}\n\nDirectives to link to:\n{directives_summary}\n\nExtract all commitments. Respond in JSON format."}
        ],
        response_format={"type": "json_object"}
    )
    
    result = json.loads(response.choices[0].message.content)
    
    commitments = []
    for item in result.get("commitments", []):
        ev = item.get("evidence", {})
        
        linked = None
        if item.get("linked_directive_index") is not None:
            linked = LinkedDirective(
                directive_index=item["linked_directive_index"],
                directive_text=item.get("linked_directive_text", ""),
                speaker=item.get("linked_directive_speaker", "")
            )
        
        deadline_raw = item.get("deadline_raw")
        deadline_normalized, is_vague = normalize_deadline(deadline_raw)
        
        missing = []
        if not item.get("owner"):
            missing.append("owner")
        if not deadline_raw:
            missing.append("deadline")
        elif is_vague:
            missing.append("deadline (vague)")
        if not item.get("deliverable"):
            missing.append("deliverable")
        
        strength = CommitmentStrength(item.get("strength", "implied"))
        
        has_owner = bool(item.get("owner"))
        has_real_deadline = deadline_normalized is not None
        has_explicit_deliverable = item.get("deliverable") and not item.get("deliverable_inferred", False)
        
        is_complete = has_owner and has_real_deadline and has_explicit_deliverable
        completeness = Completeness.COMPLETE if is_complete else Completeness.INCOMPLETE
        
        if strength == CommitmentStrength.HEDGE:
            verifier = VerifierStatus.WEAKLY_SUPPORTED
        elif strength == CommitmentStrength.IMPLIED:
            verifier = VerifierStatus.WEAKLY_SUPPORTED
        else:
            verifier = VerifierStatus.SUPPORTED
        
        action = item.get("action")
        if not action:
            continue
        
        commitments.append(Commitment(
            id=item.get("id", f"c{len(commitments)+1}"),
            owner=item.get("owner"),
            action=action,
            deadline_raw=deadline_raw,
            deadline_normalized=deadline_normalized,
            deadline_is_vague=is_vague,
            deliverable=item.get("deliverable"),
            deliverable_inferred=item.get("deliverable_inferred", False),
            dependencies=item.get("dependencies") or [],
            strength=strength,
            verifier_status=verifier,
            completeness=completeness,
            alignment=Alignment.ALIGNED,
            missing_fields=missing,
            evidence=EvidenceSpan(
                message_index=ev.get("message_index", 0),
                speaker=ev.get("speaker", ""),
                text=ev.get("text", "")
            ),
            linked_directive=linked
        ))
    
    return commitments


def detect_role_mismatch(speech_acts: list[SpeechAct], commitments: list[Commitment]) -> list[Risk]:
    risks = []
    directives = [sa for sa in speech_acts if sa.act_type == SpeechActType.DIRECTIVE]
    
    for directive in directives:
        dir_lower = directive.text.lower()
        asks_leadership = any(word in dir_lower for word in LEADERSHIP_WORDS)
        
        if asks_leadership:
            for c in commitments:
                if c.linked_directive and c.linked_directive.directive_text == directive.text:
                    resp_lower = c.evidence.text.lower()
                    offers_support = any(word in resp_lower for word in SUPPORT_WORDS)
                    offers_leadership = any(word in resp_lower for word in LEADERSHIP_WORDS)
                    
                    if offers_support and not offers_leadership:
                        c.alignment = Alignment.PARTIAL
                        risks.append(Risk(
                            risk_type="role_mismatch",
                            description=f"Role mismatch: Asked for lead → Got support offer",
                            severity="high",
                            severity_reason="Leadership responsibility unclear",
                            evidence=EvidenceSpan(
                                message_index=directive.message_index,
                                speaker=directive.speaker,
                                text=directive.text
                            ),
                            secondary_evidence=c.evidence
                        ))
    
    return risks


def detect_vague_deadline_risks(commitments: list[Commitment]) -> list[Risk]:
    return [
        Risk(
            risk_type="vague_deadline",
            description=f"Vague deadline: \"{c.deadline_raw}\" is not a specific date/time",
            severity="medium",
            severity_reason="Execution timing unclear",
            evidence=c.evidence
        )
        for c in commitments if c.deadline_is_vague
    ]


def detect_dependency_risks(commitments: list[Commitment]) -> list[Risk]:
    risks = []
    for c in commitments:
        for dep in c.dependencies:
            risks.append(Risk(
                risk_type="dependency_unspecified",
                description=f"Dependency: \"{dep}\" — source/timing unspecified",
                severity="medium",
                severity_reason="External blocker may delay execution",
                evidence=c.evidence
            ))
    return risks


CLARIFIER_PROMPT = """You are a Clarification Generator. Review the extracted commitments and detected risks.
Generate natural, concise questions for the participants to resolve ambiguity.

GOALS:
1. Turn vague deadlines (ASAP, soon) into specific dates
2. Turn inferred deliverables into confirmed outputs
3. Clarify roles (lead vs support) when ambiguous
4. Address unacknowledged asks (directives with no commitment)

Output JSON:
{
  "prompts": [
    {
      "question": "@Name: natural question text",
      "target": "Name",
      "related_to": "commitment_id or risk_type"
    }
  ]
}

STAY CONCISE. One question per person per issue is usually enough.
"""


def stage_e_clarifier(
    messages: list[dict],
    commitments: list[Commitment],
    risks: list[Risk]
) -> list[ClarificationPrompt]:
    if not commitments and not risks:
        return []

    context = {
        "commitments": [
            {
                "id": c.id,
                "owner": c.owner,
                "action": c.action,
                "deadline": c.deadline_raw,
                "deliverable": c.deliverable,
                "deliverable_inferred": c.deliverable_inferred,
                "missing": c.missing_fields
            } for c in commitments
        ],
        "risks": [
            {"type": r.risk_type, "desc": r.description, "speaker": r.evidence.speaker}
            for r in risks
        ]
    }

    response = get_client().chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": CLARIFIER_PROMPT},
            {"role": "user", "content": f"Context:\n{json.dumps(context, indent=2)}\n\nGenerate clarification prompts. Respond in JSON."}
        ],
        response_format={"type": "json_object"}
    )

    result = json.loads(response.choices[0].message.content)

    return [
        ClarificationPrompt(
            question=item["question"],
            target=item["target"],
            related_to=item.get("related_to", "general")
        )
        for item in result.get("prompts", [])
    ]


def stage_c_conflict_detector(
    messages: list[dict],
    speech_acts: list[SpeechAct],
    commitments: list[Commitment]
) -> tuple[list[Risk], list[ConsentEntry], list[ClarificationPrompt]]:
    risks = []
    consent_log = []
    
    risks.extend(detect_role_mismatch(speech_acts, commitments))
    risks.extend(detect_vague_deadline_risks(commitments))
    risks.extend(detect_dependency_risks(commitments))
    
    for c in commitments:
        if c.missing_fields:
            filtered = [f for f in c.missing_fields if f != "deadline (vague)"]
            if filtered:
                risks.append(Risk(
                    risk_type="missing_term",
                    description=f"Missing: {', '.join(c.missing_fields)} for '{c.action[:30]}...'",
                    severity="high" if len(filtered) >= 2 else "medium",
                    severity_reason="Incomplete specification",
                    evidence=c.evidence
                ))
        
        if c.strength == CommitmentStrength.HEDGE:
            risks.append(Risk(
                risk_type="vague_commitment",
                description=f"Hedge language: \"{c.evidence.text[:50]}...\"",
                severity="medium",
                severity_reason="Uncertain language reduces accountability",
                evidence=c.evidence
            ))
    
    vague_words = ["sounds good", "ok", "okay", "sure", "fine", "alright", "cool"]
    acceptances = [sa for sa in speech_acts if sa.act_type == SpeechActType.ACCEPTANCE]
    
    for acc in acceptances:
        preceding = [
            sa for sa in speech_acts
            if sa.message_index < acc.message_index
            and sa.act_type in [SpeechActType.COMMISSIVE, SpeechActType.HEDGE]
        ]
        
        is_vague = any(word in acc.text.lower() for word in vague_words)
        has_ref = len(preceding) > 0 and (acc.message_index - preceding[-1].message_index <= 2)
        
        if not has_ref:
            risks.append(Risk(
                risk_type="unanchored_consent",
                description=f"Non-binding: \"{acc.text[:40]}\" — no proposal to agree to",
                severity="low",
                severity_reason="Bystander acknowledgment",
                evidence=EvidenceSpan(message_index=acc.message_index, speaker=acc.speaker, text=acc.text)
            ))
            consent_log.append(ConsentEntry(
                decision="[No clear proposal]",
                agreed_by=[acc.speaker],
                decision_type="unclear",
                referenced_decision=False,
                impact="non-binding"
            ))
        elif is_vague and acc.speaker != preceding[-1].speaker:
            risks.append(Risk(
                risk_type="unanchored_consent",
                description=f"Bystander ack: \"{acc.text[:40]}\" from {acc.speaker}",
                severity="low",
                severity_reason="Third-party acknowledgment",
                evidence=EvidenceSpan(message_index=acc.message_index, speaker=acc.speaker, text=acc.text)
            ))
            consent_log.append(ConsentEntry(
                decision=f"[Bystander: {preceding[-1].text[:30]}...]",
                agreed_by=[acc.speaker],
                decision_type="unclear",
                referenced_decision=False,
                impact="non-binding"
            ))
    
    return risks, consent_log


VERIFIER_PROMPT = """You are a Commitment Verifier. Check each commitment against the original thread.

For each commitment, verify:
1. Is the evidence quote accurate?
2. Is the strength rating correct?
3. Is there any counterevidence?

Output JSON:
{
  "verifications": [
    {
      "commitment_id": "c1",
      "support_verified": true/false,
      "correct_strength": "explicit|implied|hedge",
      "counterevidence": null or "quote that contradicts"
    }
  ]
}

BE STRICT:
- "I'll try"/"probably" → hedge
- "Sounds good" without "I will" → implied
- Later contradiction → counterevidence
"""


def stage_d_verifier(messages: list[dict], commitments: list[Commitment]) -> list[Commitment]:
    if not commitments:
        return commitments
    
    formatted = "\n".join([f"{m['index']}. {m['speaker']}: {m['text']}" for m in messages])
    
    commitments_json = [
        {"id": c.id, "action": c.action, "strength": c.strength.value, "evidence_text": c.evidence.text}
        for c in commitments
    ]
    
    response = get_client().chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": VERIFIER_PROMPT},
            {"role": "user", "content": f"Thread:\n{formatted}\n\nCommitments to verify:\n{json.dumps(commitments_json, indent=2)}\n\nVerify each commitment. Respond in JSON format."}
        ],
        response_format={"type": "json_object"}
    )
    
    result = json.loads(response.choices[0].message.content)
    
    for c in commitments:
        verification = next((v for v in result.get("verifications", []) if v["commitment_id"] == c.id), None)
        if verification:
            if verification.get("correct_strength"):
                c.strength = CommitmentStrength(verification["correct_strength"])
            c.counterevidence = verification.get("counterevidence")
            
            if c.counterevidence:
                c.verifier_status = VerifierStatus.CONTRADICTED
            elif c.strength in [CommitmentStrength.HEDGE, CommitmentStrength.IMPLIED]:
                c.verifier_status = VerifierStatus.WEAKLY_SUPPORTED
            else:
                c.verifier_status = VerifierStatus.SUPPORTED
    
    return commitments


def calculate_health_score(
    speech_acts: list[SpeechAct],
    commitments: list[Commitment],
    risks: list[Risk]
) -> tuple[int, dict]:
    directives = [sa for sa in speech_acts if sa.act_type == SpeechActType.DIRECTIVE]
    D = len(directives)
    
    acknowledged_indices = set()
    committed_indices = set()
    
    for c in commitments:
        if c.linked_directive:
            acknowledged_indices.add(c.linked_directive.directive_index)
            if c.strength == CommitmentStrength.EXPLICIT:
                committed_indices.add(c.linked_directive.directive_index)
    
    acknowledged = len(acknowledged_indices)
    committed = len(committed_indices)
    
    incomplete = len([c for c in commitments if c.completeness.value == "incomplete"])
    missing_fields = sum(len(c.missing_fields) for c in commitments)
    vague_deadlines = len([r for r in risks if r.risk_type == "vague_deadline"])
    hedges = len([c for c in commitments if c.strength == CommitmentStrength.HEDGE])
    role_mismatches = len([r for r in risks if r.risk_type == "role_mismatch"])
    
    if D == 0:
        committed_ratio, ack_ratio = 1.0, 1.0
    else:
        committed_ratio, ack_ratio = committed / D, acknowledged / D
    
    base = 50 * committed_ratio + 30 * ack_ratio + 20
    penalty = 3 * incomplete + 5 * hedges + 4 * role_mismatches + 2 * vague_deadlines
    score = max(0, min(100, int(base - penalty)))
    
    return score, {
        "directives": D,
        "acknowledged": acknowledged,
        "committed": committed,
        "incomplete_commitments": incomplete,
        "missing_fields": missing_fields,
        "vague_deadlines": vague_deadlines,
        "hedges": hedges,
        "role_mismatches": role_mismatches,
        "formula": f"(50×{committed}/{max(D,1)} + 30×{acknowledged}/{max(D,1)} + 20) − 3×{incomplete} − 5×{hedges} − 4×{role_mismatches} − 2×{vague_deadlines} = {score}"
    }


def run_audit_pipeline(thread: str) -> AuditResult:
    messages = parse_thread(thread)
    
    if not messages:
        return AuditResult(
            health_score=0,
            health_breakdown={"error": "No messages parsed"},
            commitments=[],
            consent_log=[],
            risks=[Risk(risk_type="parse_error", description="Could not parse. Use format: 'Speaker: message'", severity="high")],
            speech_acts=[],
            clarification_prompts=[]
        )
    
    speech_acts = stage_a_linter(messages)
    commitments = stage_b_extractor(messages, speech_acts)
    risks, consent_log = stage_c_conflict_detector(messages, speech_acts, commitments)
    verified = stage_d_verifier(messages, commitments)
    clarifications = stage_e_clarifier(messages, verified, risks)
    score, breakdown = calculate_health_score(speech_acts, verified, risks)
    
    return AuditResult(
        health_score=score,
        health_breakdown=breakdown,
        commitments=verified,
        consent_log=consent_log,
        risks=risks,
        speech_acts=speech_acts,
        clarification_prompts=clarifications
    )
