import logging
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
from pydantic import BaseModel

from src.tripmate_ai.backend import run_travel_agent

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
PACKAGE_DIR = BASE_DIR / "src" / "tripmate_ai"

app = FastAPI(
    title="TripMate AI",
    description="Multi Agent Travel Planner",
    version="1.0.0"
)

app.mount(
    "/static",
    StaticFiles(directory=str(PACKAGE_DIR / "static")),
    name="static"
)

templates = Jinja2Templates(
    directory=str(PACKAGE_DIR / "templates")
)


class TravelRequest(BaseModel):
    user_query: str
    thread_id: str | None = None


@app.get("/")
def home(request: Request):
    return templates.TemplateResponse(
        request=request,
        name="index.html"
    )


@app.post("/api/chat", status_code=status.HTTP_200_OK)
def chat(request: TravelRequest):
    try:
        if not request.user_query.strip():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User query cannot be empty."
            )

        result = run_travel_agent(
            user_query=request.user_query.strip(),
            thread_id=request.thread_id
        )

        return result

    except HTTPException:
        raise

    except ValueError as e:
        logger.warning("Invalid request: %s", e)
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(e)
        )

    except Exception:
        logger.exception("Travel agent execution failed")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to process your travel request."
        )


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    return FileResponse(PACKAGE_DIR / "static" / "favicon.ico")


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "TripMate AI"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app:app",
        host="127.0.0.1",
        port=8000,
        reload=True
    )