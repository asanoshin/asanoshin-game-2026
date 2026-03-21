# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

晨安晨心 2026 春酒活動遊戲系統。一個即時互動的團隊競賽 web app，包含多種遊戲活動的計分、答題、抽籤功能，設計用於投影展示與手機端參與。

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite 8 + Tailwind CSS 4 + Framer Motion
- **Backend**: Python FastAPI
- **Database**: Supabase (PostgreSQL + Realtime)
- **Deployment**:
  - **Frontend**: Vercel（手動部署，非 GitHub 連結）
  - **Backend**: Heroku（用 git subtree push）

## Deployment Commands

```bash
# Frontend → Vercel（手動部署）
cd frontend && vercel --prod

# Backend → Heroku（subtree push，只推 backend/ 目錄）
git push heroku $(git subtree split --prefix backend main):main --force

# 注意：Vercel 未連結 GitHub，每次改前端都要手動 vercel --prod
# 注意：只有後端有變更時才需要推 Heroku
```

## Development Commands

```bash
# Frontend
cd frontend && npm run dev      # Vite dev server
cd frontend && npm run build    # tsc + vite build
cd frontend && npm run lint     # ESLint

# Backend
cd backend && uvicorn main:app --reload  # FastAPI dev server (port 8000)
```

## Supabase 資料重設

```bash
# 清空答案、分數、抽籤（保留隊伍和題目）
cd backend && python3 -c "
import os; os.environ['SUPABASE_URL']='...'; os.environ['SUPABASE_KEY']='...'
from supabase import create_client
sb = create_client(os.environ['SUPABASE_URL'], os.environ['SUPABASE_KEY'])
sb.table('quiz_answers').delete().neq('id', 0).execute()
sb.table('quiz_event_scores').delete().neq('id', 0).execute()
sb.table('quiz_guess_who_draws').delete().neq('id', 0).execute()
sb.table('quiz_game_state').update({'status': 'waiting', 'current_question': 0}).eq('id', 1).execute()
"
```

## Environment Variables

Frontend (`.env` in `frontend/`):
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_KEY` — Supabase anon key
- `VITE_API_URL` — Backend API URL (defaults to `http://localhost:8000`)

Backend (`.env` in `backend/`):
- `SUPABASE_URL`
- `SUPABASE_KEY`

## Architecture

### Data Flow Pattern

前端採用**雙通道**架構：
1. **REST API** (`frontend/src/lib/api.ts` → FastAPI backend) — 用於寫入操作（提交答案、更新分數、切換遊戲狀態）
2. **Supabase Realtime** (`frontend/src/lib/supabase.ts` → 直連 Supabase) — 用於讀取和即時訂閱（遊戲狀態變更、分數更新、答案提交通知）

Custom hooks (`useGameState`, `useScoreboard`, `useAnswers`) 封裝了 Supabase realtime subscription 邏輯，初始載入 + 自動同步。

### Game State Machine

`quiz_game_state` 是單列表（`id=1`），`status` 欄位控制投影畫面顯示：
`waiting` → `secret_santa` → `drawing_relay` → `quiz_active` ↔ `quiz_revealing` → `oh_my_goose` → `guess_who` → `awards`

主持人透過 HostDashboard 切換狀態，Scoreboard 頁面即時響應顯示對應內容。

### Team Selection Lock

答題頁面 (`/play`) 採用**雙重鎖定**機制：
1. **localStorage** (`quiz_selected_team`) — 裝置記住已選的組，重新進入自動跳到答題
2. **Supabase** (`quiz_event_scores` with `game_name='team_claimed'`) — 跨裝置鎖定，一組只能被一台手機佔用，其他裝置看到已佔的組為灰色不可點

### Quiz Flow

每組**自行推進**題目（非主持人控制）：
- 選完隊伍後，一次看一題，提交後按「下一題」
- 全部答完顯示答對數統計
- 計分板 `quiz_active` 狀態只顯示 QR code + 標題，不顯示題目

### Frontend Routes

| Route | 用途 | 使用者 |
|---|---|---|
| `/` | 首頁（主持人 + 計分板按鈕） | 主持人 |
| `/play` | 選隊伍 + 答題（合併頁面） | 玩家（手機，透過 QR code 進入） |
| `/host` | 主持人控制台 | 主持人 |
| `/scoreboard` | 計分板投影 | 投影幕 |
| `/guess-who` | 猜猜我是誰抽籤 | 各組代表（透過 QR code 進入） |
| `/results` | 結果頁 | 所有人 |

### Backend Routers

所有 API 路徑以 `/api/` 開頭。Backend 是純 REST 代理層，透過 supabase-py 操作資料庫：
- `teams.py` — 隊伍與成員查詢、分數彙總
- `questions.py` — 題目 CRUD（`/api/questions` 不含答案，`/api/questions/all` 含答案）
- `answers.py` — 答案提交、評判、**自動排名計分**（judge 時重算所有隊伍 quiz 分數）
- `game.py` — 遊戲狀態讀取/更新
- `event_scores.py` — 各活動積分 upsert

### Database Schema

7 張表（皆有 `quiz_` 前綴），定義在 `supabase/seed.sql`：
- `quiz_teams` / `quiz_members` — 4 組隊伍及成員
- `quiz_questions` — 22 題問答
- `quiz_answers` — 答案（unique on `team_id, question_id`）
- `quiz_game_state` — 單列遊戲狀態
- `quiz_event_scores` — 遊戲積分 + team_claimed 鎖定（unique on `team_id, game_name`）
- `quiz_guess_who_draws` — 猜猜我是誰抽籤結果

Realtime 已啟用於：`quiz_answers`, `quiz_game_state`, `quiz_teams`, `quiz_event_scores`

### QR Codes

- `/play` 答題入口 → `frontend/public/qrcode.svg`（計分板 `quiz_active` 時顯示）
- `/guess-who` 抽籤入口 → `frontend/public/guess-who/qrcode.svg`（計分板 `guess_who` 時顯示 + 抽籤頁面選組畫面）

## Design System

統一配色（inline styles，非 Tailwind theme）：
- 背景：`#F7F3EE`（米色）
- 主文字：`#3D3229`（深棕）
- 次要文字：`#A0917B`
- 隊伍色：coral `#D4725C` / ocean `#5B8FA8` / forest `#6B8E5A` / gold `#C4A24E`
- 邊框/分隔：`#E8E0D4`
- 字體：Noto Sans TC

5 個計分遊戲 key：`secret_santa`, `drawing_relay`, `quiz`, `oh_my_goose`, `guess_who`
