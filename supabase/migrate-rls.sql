-- ============================================================
-- KMS-100 Forum: Supabase Schema Migration
-- Запустить в Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Добавить новые колонки (если ещё не добавлены)
ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS target_quarter_start INTEGER;
ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS target_quarter_end INTEGER;
ALTER TABLE initiatives ADD COLUMN IF NOT EXISTS user_id TEXT;

-- 2. Создать индекс для user_id
CREATE INDEX IF NOT EXISTS idx_initiatives_user_id ON initiatives(user_id);

-- 3. Обновить политику вставки для анонимных пользователей
-- Старую политику нужно удалить и создать новую
DROP POLICY IF EXISTS "anon_insert" ON initiatives;
CREATE POLICY "anon_insert" ON initiatives
    FOR INSERT
    WITH CHECK (
        char_length(title) <= 500 AND
        char_length(location_audience) <= 500 AND
        char_length(expected_result) <= 2000 AND
        char_length(moderator_note) <= 1000 AND
        char_length(dao_proposal_url) <= 500 AND
        char_length(ton_wallet) <= 64 AND
        (device_hash IS NULL OR char_length(device_hash) <= 64) AND
        (user_id IS NULL OR char_length(user_id) <= 64) AND
        track IN ('routes', 'blagoustroystvo', 'events', 'infopolicy') AND
        stage IN ('pre_forum', 'forum_offline', 'post_forum')
    );

-- 4. Обновить политику чтения для анонимных пользователей
DROP POLICY IF EXISTS "anon_select" ON initiatives;
CREATE POLICY "anon_select" ON initiatives
    FOR SELECT
    USING (moderator_status != 'rejected');

-- 5. Создать политику для чтения своих инициатив
DROP POLICY IF EXISTS "users_read_own_initiatives" ON initiatives;
CREATE POLICY "users_read_own_initiatives" ON initiatives
    FOR SELECT
    USING (user_id IS NOT NULL);
