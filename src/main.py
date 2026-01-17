"""
The Interaction Auditor - FastAPI Backend

Exposes the /audit endpoint to process conversation threads.
"""

from dotenv import load_dotenv
load_dotenv()

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .schemas import ThreadInput, AuditResult
from .pipeline import run_audit_pipeline

app = FastAPI(
    title="The Interaction Auditor",
    description="Compile messy conversation threads into structured Execution Contracts",
    version="1.0.0"
)

# CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "The Interaction Auditor",
        "description": "Compile conversations into contracts",
        "endpoints": {
            "/audit": "POST - Audit a conversation thread",
            "/health": "GET - Health check"
        }
    }


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/audit", response_model=AuditResult)
def audit_thread(input: ThreadInput):
    """
    Audit a conversation thread.
    
    Input format:
    ```
    Speaker1: Message text
    Speaker2: Response text
    ```
    
    Returns:
    - health_score: 0-100 Agreement Health
    - commitments: Extracted commitments with evidence
    - consent_log: Who agreed to what
    - risks: Vague commitments, missing terms, etc.
    """
    return run_audit_pipeline(input.thread)


# Sample thread for testing
SAMPLE_THREAD = """Sarah: Hey team, can someone take the lead on the Q4 presentation?
Mike: I can probably help with that.
Sarah: Great! When can you have a draft ready?
Mike: ASAP, I'll try to get something together.
Lisa: Sounds good to me.
Sarah: @Mike please make sure to include the revenue numbers from Jake's team.
Mike: Will do."""


@app.get("/sample")
def get_sample():
    """Get a sample thread for testing."""
    return {"thread": SAMPLE_THREAD}
