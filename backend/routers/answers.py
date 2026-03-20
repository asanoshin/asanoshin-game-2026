from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from services.supabase_client import supabase
from models.schemas import AnswerSubmit, AnswerJudge

router = APIRouter()

RANK_SCORES = [5, 3, 2, 1]  # 1st, 2nd, 3rd, 4th


@router.get("/api/answers")
def get_all_answers():
    try:
        result = supabase.table("quiz_answers").select("*").execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/api/answers")
def submit_answer(body: AnswerSubmit):
    try:
        result = supabase.table("quiz_answers").upsert(
            {
                "team_id": body.team_id,
                "question_id": body.question_id,
                "answer_text": body.answer_text,
                "is_correct": None,
                "judged_at": None,
                "submitted_at": datetime.now(timezone.utc).isoformat(),
            },
            on_conflict="team_id,question_id",
        ).execute()
        return result.data[0] if result.data else {}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/api/answers/question/{question_id}")
def get_answers_by_question(question_id: int):
    try:
        result = supabase.table("quiz_answers").select("*").eq("question_id", question_id).execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/api/answers/team/{team_id}")
def get_answers_by_team(team_id: int):
    try:
        result = supabase.table("quiz_answers").select("*").eq("team_id", team_id).execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/api/answers/{answer_id}/judge")
def judge_answer(answer_id: int, body: AnswerJudge):
    try:
        # Update the answer
        result = supabase.table("quiz_answers").update(
            {
                "is_correct": body.is_correct,
                "judged_at": datetime.now(timezone.utc).isoformat(),
            }
        ).eq("id", answer_id).execute()

        if not result.data:
            raise HTTPException(status_code=404, detail="Answer not found")

        answer = result.data[0]

        # Recalculate quiz rankings for ALL teams
        teams_result = supabase.table("quiz_teams").select("id").execute()
        all_teams = teams_result.data

        # Count correct answers per team
        team_counts = []
        for team in all_teams:
            tid = team["id"]
            count_result = supabase.table("quiz_answers").select(
                "id", count="exact"
            ).eq("team_id", tid).eq("is_correct", True).execute()
            team_counts.append({"team_id": tid, "correct": count_result.count or 0})

        # Sort by correct count descending
        team_counts.sort(key=lambda x: x["correct"], reverse=True)

        # Assign rank-based scores with tie handling
        now = datetime.now(timezone.utc).isoformat()
        upsert_data = []
        i = 0
        while i < len(team_counts):
            # Find all teams tied at this position
            j = i
            while j < len(team_counts) and team_counts[j]["correct"] == team_counts[i]["correct"]:
                j += 1
            # All tied teams get the score for rank position i
            rank_score = RANK_SCORES[i] if i < len(RANK_SCORES) else 1
            for k in range(i, j):
                upsert_data.append({
                    "team_id": team_counts[k]["team_id"],
                    "game_name": "quiz",
                    "score": rank_score,
                    "updated_at": now,
                })
            i = j

        supabase.table("quiz_event_scores").upsert(
            upsert_data,
            on_conflict="team_id,game_name",
        ).execute()

        return {**answer, "rankings_updated": True}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
