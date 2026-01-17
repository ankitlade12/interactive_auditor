"""
Commitment Compiler - FastAPI Backend

Exposes the /audit endpoint to process conversation threads.
"""

import os
import logging
from dotenv import load_dotenv

load_dotenv()

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from .schemas import ThreadInput, AuditResult
from .pipeline import run_audit_pipeline, run_audit_pipeline_streaming

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Commitment Compiler",
    description="Compile messy conversation threads into structured Execution Contracts",
    version="1.0.0",
)

# CORS for frontend - use environment variable for flexibility
frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
allowed_origins = [frontend_url]
# Also allow localhost variants for development
if "localhost" in frontend_url:
    allowed_origins.extend(["http://localhost:3000", "http://127.0.0.1:3000"])

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "name": "Commitment Compiler",
        "description": "Compile conversations into contracts",
        "endpoints": {
            "/audit": "POST - Audit a conversation thread",
            "/health": "GET - Health check",
        },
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
    try:
        return run_audit_pipeline(input.thread)
    except ValueError as e:
        logger.error(f"Validation error: {e}")
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        logger.error(f"Pipeline error: {e}")
        raise HTTPException(
            status_code=500,
            detail="An error occurred while processing the thread. Please try again.",
        )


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


@app.post("/audit/stream")
def audit_thread_streaming(input: ThreadInput):
    """
    Stream audit progress using Server-Sent Events.

    Each event contains:
    - stage: Current pipeline stage
    - message: Human-readable progress message
    - progress: Percentage complete (0-100)
    - complete: Whether the audit is finished
    - result: Final AuditResult (only on complete=True)
    """
    import json

    def event_generator():
        try:
            for update in run_audit_pipeline_streaming(input.thread):
                # Format as SSE event
                data = json.dumps(update)
                yield f"data: {data}\n\n"
        except Exception as e:
            logger.error(f"Streaming error: {e}")
            error_data = json.dumps(
                {"stage": "error", "message": str(e), "complete": True, "result": None}
            )
            yield f"data: {error_data}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
