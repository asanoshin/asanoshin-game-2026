from pydantic import BaseModel
from typing import Optional


class AnswerSubmit(BaseModel):
    team_id: int
    question_id: int
    answer_text: str


class AnswerJudge(BaseModel):
    is_correct: bool


class GameStateUpdate(BaseModel):
    current_question: Optional[int] = None
    status: Optional[str] = None


class QuestionAnswerUpdate(BaseModel):
    correct_answer: str


class EventScoreUpdate(BaseModel):
    team_id: int
    game_name: str
    score: int


class EventScoreBatch(BaseModel):
    scores: list[EventScoreUpdate]
