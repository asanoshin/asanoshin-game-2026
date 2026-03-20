from fastapi import APIRouter, HTTPException
from services.supabase_client import supabase
from models.schemas import QuestionAnswerUpdate

router = APIRouter()


@router.get("/api/questions")
def get_questions():
    try:
        result = supabase.table("quiz_questions").select(
            "id, question_number, category, question_text, created_at"
        ).order("question_number").execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/api/questions/all")
def get_questions_all():
    try:
        result = supabase.table("quiz_questions").select("*").order("question_number").execute()
        return result.data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.patch("/api/questions/{question_id}/answer")
def update_question_answer(question_id: int, body: QuestionAnswerUpdate):
    try:
        result = supabase.table("quiz_questions").update(
            {"correct_answer": body.correct_answer}
        ).eq("id", question_id).execute()
        if not result.data:
            raise HTTPException(status_code=404, detail="Question not found")
        return result.data[0]
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
