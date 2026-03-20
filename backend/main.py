from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import teams, questions, answers, game, event_scores

app = FastAPI(title="Quiz Game API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(teams.router)
app.include_router(questions.router)
app.include_router(answers.router)
app.include_router(game.router)
app.include_router(event_scores.router)


@app.get("/")
def root():
    return {"status": "ok", "app": "quiz-game-api"}
