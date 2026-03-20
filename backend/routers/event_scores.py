from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from services.supabase_client import supabase
from models.schemas import EventScoreBatch

router = APIRouter()


@router.get("/api/event-scores")
def get_event_scores():
    try:
        result = supabase.table("quiz_event_scores").select("*").execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/api/event-scores")
def batch_update_event_scores(body: EventScoreBatch):
    try:
        now = datetime.now(timezone.utc).isoformat()
        upsert_data = [
            {
                "team_id": s.team_id,
                "game_name": s.game_name,
                "score": s.score,
                "updated_at": now,
            }
            for s in body.scores
        ]
        result = supabase.table("quiz_event_scores").upsert(
            upsert_data,
            on_conflict="team_id,game_name",
        ).execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
