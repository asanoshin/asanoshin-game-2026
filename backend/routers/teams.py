from fastapi import APIRouter, HTTPException
from services.supabase_client import supabase

router = APIRouter()


@router.get("/api/teams")
def get_teams():
    try:
        teams = supabase.table("quiz_teams").select("*, quiz_members(*)").execute()
        return teams.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/api/teams/scores")
def get_teams_scores():
    try:
        teams = supabase.table("quiz_teams").select("*, quiz_event_scores(*)").execute()
        result = []
        for team in teams.data:
            scores = team.get("quiz_event_scores", [])
            total = sum(s["score"] for s in scores)
            result.append({
                "id": team["id"],
                "name": team["name"],
                "event_scores": scores,
                "total_score": total,
            })
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
