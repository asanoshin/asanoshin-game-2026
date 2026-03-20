from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from services.supabase_client import supabase
from models.schemas import GameStateUpdate

router = APIRouter()


@router.get("/api/game/state")
def get_game_state():
    try:
        result = supabase.table("quiz_game_state").select("*").eq("id", 1).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Game state not found")
        return result.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/api/game/state")
def update_game_state(body: GameStateUpdate):
    try:
        update_data = {"updated_at": datetime.now(timezone.utc).isoformat()}
        if body.current_question is not None:
            update_data["current_question"] = body.current_question
        if body.status is not None:
            update_data["status"] = body.status

        result = supabase.table("quiz_game_state").update(update_data).eq("id", 1).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Game state not found")
        return result.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
