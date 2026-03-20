-- ============================================
-- Quiz Game Tables for 晨安晨心 2026 年度活動
-- ============================================

-- 1. teams
CREATE TABLE IF NOT EXISTS quiz_teams (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. members
CREATE TABLE IF NOT EXISTS quiz_members (
  id SERIAL PRIMARY KEY,
  team_id INT REFERENCES quiz_teams(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 3. questions
CREATE TABLE IF NOT EXISTS quiz_questions (
  id SERIAL PRIMARY KEY,
  question_number INT NOT NULL UNIQUE,
  category TEXT,
  question_text TEXT NOT NULL,
  correct_answer TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. answers
CREATE TABLE IF NOT EXISTS quiz_answers (
  id SERIAL PRIMARY KEY,
  team_id INT REFERENCES quiz_teams(id) ON DELETE CASCADE,
  question_id INT REFERENCES quiz_questions(id) ON DELETE CASCADE,
  answer_text TEXT NOT NULL,
  is_correct BOOLEAN,
  submitted_at TIMESTAMPTZ DEFAULT now(),
  judged_at TIMESTAMPTZ,
  UNIQUE(team_id, question_id)
);

-- 5. game_state (single row)
CREATE TABLE IF NOT EXISTS quiz_game_state (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  current_question INT DEFAULT 0,
  status TEXT DEFAULT 'waiting',
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. event_scores (整場活動積分)
CREATE TABLE IF NOT EXISTS quiz_event_scores (
  id SERIAL PRIMARY KEY,
  team_id INT REFERENCES quiz_teams(id) ON DELETE CASCADE,
  game_name TEXT NOT NULL,
  score INT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(team_id, game_name)
);

-- ============================================
-- Enable Realtime
-- ============================================
ALTER PUBLICATION supabase_realtime ADD TABLE quiz_answers;
ALTER PUBLICATION supabase_realtime ADD TABLE quiz_game_state;
ALTER PUBLICATION supabase_realtime ADD TABLE quiz_teams;
ALTER PUBLICATION supabase_realtime ADD TABLE quiz_event_scores;

-- ============================================
-- Seed: teams
-- ============================================
INSERT INTO quiz_teams (id, name) VALUES
  (1, '第一組'),
  (2, '第二組'),
  (3, '第三組'),
  (4, '第四組');

-- ============================================
-- Seed: members
-- ============================================
INSERT INTO quiz_members (team_id, name, role) VALUES
  (1, '劉新政', '醫師'),
  (1, '李宛庭', '醫師'),
  (1, '周庭妤', '行政人員'),
  (1, '張哲銘', '藥師'),
  (1, '黃靖淳', '藥師'),
  (2, '許維仁', '醫師'),
  (2, '陳筱尹', '行政人員'),
  (2, '黃育庭', '護理師'),
  (2, '呂閔瑄', '行政人員'),
  (2, '王宜薇', '醫師'),
  (3, '陳怡方', '醫師'),
  (3, '池和倫', '護理師'),
  (3, '杜淑樺', '藥師'),
  (3, '曾麗子', '護理師'),
  (3, '潘研', '行政人員'),
  (4, '林庭瑋', '醫師'),
  (4, '張錫正', '藥師'),
  (4, '周宥維', '行政人員'),
  (4, '魏玉芝', '藥師');

-- ============================================
-- Seed: questions (答案稍後填入)
-- ============================================
INSERT INTO quiz_questions (question_number, category, question_text) VALUES
  (1,  '診所環境/設備', '一診的局部治療台，各有幾個噴頭？（兩個分院相同）'),
  (2,  '診所環境/設備', '晨安候診區總共有幾張板鄧？'),
  (3,  '診所環境/設備', '晨心前台冷氣是什麼牌子的？'),
  (4,  '診所環境/設備', '晨心一診的畫是什麼動物？'),
  (5,  '診所業務/制度', '40天大的小孩，還沒有辦健保卡，可不可以用健保身份打預防針？'),
  (6,  '診所業務/制度', '晨安近期發生最大的事件是什麼？'),
  (7,  '診所業務/制度', '診所的 LINE 官方帳號，目前累積了多少位好友？（最接近者得標，不可看手機）'),
  (8,  '診所業務/制度', '看診小工具，要看雲端病歷時，要點擊哪裡？'),
  (9,  '診所業務/制度', '在藥局，妙利散是不是屬於每天要點的高單物品？'),
  (10, '診所業務/制度', '冰箱溫度異常（疫苗）時，如果是冰箱壞了通報衛生所會被罰錢嗎？'),
  (11, '診所人員', '王宜薇醫師上班的時候，是什麼卡通圖案的衣服？'),
  (12, '診所人員', '說出診所三個會畫畫的人？'),
  (13, '診所人員', '魏藥師有幾個小孩？'),
  (14, '診所人員', '新政的身高是幾公分？'),
  (15, '診所人員', '潘妍的腳踏車是什麼顏色？'),
  (16, '診所人員', '林庭瑋醫師在台北的哪一個診所看診？'),
  (17, '學科知識', '原子序17的元素是誰？'),
  (18, '學科知識', '第二次世界大戰是在哪一年結束？'),
  (19, '學科知識', '植物體內負責將根部吸收的水分與無機鹽運送到莖、葉等部位的組織，稱為什麼？'),
  (20, '學科知識', '從 5 位男生、3 位女生中，選出 2 人，且至少要有 1 位女生，共有幾種選法？'),
  (21, '學科知識', '《師說》是誰寫的？'),
  (22, '學科知識', '牛頓第二運動定律是用哪一個公式表示？');

-- ============================================
-- Seed: game_state
-- ============================================
INSERT INTO quiz_game_state (id, current_question, status) VALUES (1, 0, 'waiting');

-- ============================================
-- Seed: event_scores (5 games × 4 teams = 20 rows)
-- ============================================
INSERT INTO quiz_event_scores (team_id, game_name, score) VALUES
  (1, 'secret_santa', 0), (1, 'drawing_relay', 0), (1, 'oh_my_goose', 0), (1, 'quiz', 0), (1, 'guess_who', 0),
  (2, 'secret_santa', 0), (2, 'drawing_relay', 0), (2, 'oh_my_goose', 0), (2, 'quiz', 0), (2, 'guess_who', 0),
  (3, 'secret_santa', 0), (3, 'drawing_relay', 0), (3, 'oh_my_goose', 0), (3, 'quiz', 0), (3, 'guess_who', 0),
  (4, 'secret_santa', 0), (4, 'drawing_relay', 0), (4, 'oh_my_goose', 0), (4, 'quiz', 0), (4, 'guess_who', 0);
