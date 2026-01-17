"""Pydantic schemas for The Interaction Auditor."""

from pydantic import BaseModel
from enum import Enum
from typing import Optional


class SpeechActType(str, Enum):
    DIRECTIVE = "directive"
    COMMISSIVE = "commissive"
    ACCEPTANCE = "acceptance"
    OBJECTION = "objection"
    CLARIFICATION = "clarification"
    HEDGE = "hedge"
    INFO = "info"


class CommitmentStrength(str, Enum):
    EXPLICIT = "explicit"
    IMPLIED = "implied"
    HEDGE = "hedge"


class VerifierStatus(str, Enum):
    SUPPORTED = "supported"
    WEAKLY_SUPPORTED = "weakly_supported"
    CONTRADICTED = "contradicted"


class Completeness(str, Enum):
    COMPLETE = "complete"
    INCOMPLETE = "incomplete"


class Alignment(str, Enum):
    ALIGNED = "aligned"
    PARTIAL = "partial"
    MISALIGNED = "misaligned"


class EvidenceSpan(BaseModel):
    message_index: int
    speaker: str
    text: str
    

class SpeechAct(BaseModel):
    message_index: int
    speaker: str
    text: str
    act_type: SpeechActType
    target: Optional[str] = None
    confidence: str = "high"


class LinkedDirective(BaseModel):
    directive_index: int
    directive_text: str
    speaker: str


class Commitment(BaseModel):
    id: str
    owner: Optional[str] = None
    action: str
    deadline_raw: Optional[str] = None
    deadline_normalized: Optional[str] = None
    deadline_is_vague: bool = False
    deliverable: Optional[str] = None
    deliverable_inferred: bool = False
    dependencies: list[str] = []
    strength: CommitmentStrength
    verifier_status: VerifierStatus = VerifierStatus.SUPPORTED
    completeness: Completeness = Completeness.INCOMPLETE
    alignment: Alignment = Alignment.ALIGNED
    missing_fields: list[str] = []
    evidence: EvidenceSpan
    linked_directive: Optional[LinkedDirective] = None
    counterevidence: Optional[str] = None


class ConsentEntry(BaseModel):
    decision: str
    agreed_by: list[str]
    objections: list[str] = []
    decision_type: str = "explicit"
    scope: Optional[str] = None
    referenced_decision: bool = True
    impact: str = "binding"


class Risk(BaseModel):
    risk_type: str
    description: str
    severity: str = "medium"
    severity_reason: Optional[str] = None
    evidence: Optional[EvidenceSpan] = None
    secondary_evidence: Optional[EvidenceSpan] = None


class ClarificationPrompt(BaseModel):
    question: str
    target: str
    related_to: str


class AuditResult(BaseModel):
    health_score: int
    health_breakdown: dict
    commitments: list[Commitment]
    consent_log: list[ConsentEntry]
    risks: list[Risk]
    speech_acts: list[SpeechAct]
    clarification_prompts: list[ClarificationPrompt] = []
    

class ThreadInput(BaseModel):
    thread: str
