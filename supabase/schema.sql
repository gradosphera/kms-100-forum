-- Supabase schema for KMS-100 Forum Initiative Collector
-- Deploy via: supabase link && supabase db push
-- Or manually in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS initiatives (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    external_uid UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    stage TEXT NOT NULL DEFAULT 'pre_forum',
    track TEXT NOT NULL,
    title TEXT NOT NULL,
    location_audience TEXT NOT NULL,
    expected_result TEXT,
    target_year TEXT NOT NULL,
    moderator_status TEXT NOT NULL DEFAULT 'pending',
    moderator_note TEXT,
    dao_proposal_url TEXT,
    ton_wallet TEXT,
    reward_status TEXT DEFAULT 'none' NOT NULL,
    device_hash TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_initiatives_stage ON initiatives(stage);
CREATE INDEX IF NOT EXISTS idx_initiatives_track ON initiatives(track);
CREATE INDEX IF NOT EXISTS idx_initiatives_status ON initiatives(moderator_status);
CREATE INDEX IF NOT EXISTS idx_initiatives_external_uid ON initiatives(external_uid);
CREATE INDEX IF NOT EXISTS idx_initiatives_created_at ON initiatives(created_at DESC);

-- Row Level Security
ALTER TABLE initiatives ENABLE ROW LEVEL SECURITY;

-- Anonymous users can read (except rejected)
CREATE POLICY "anon_select" ON initiatives
    FOR SELECT
    USING (moderator_status != 'rejected');

-- Anonymous users can insert with length constraints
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
        track IN ('routes', 'blagoustroystvo', 'events', 'infopolicy') AND
        target_year IN ('2027-2028', '2029-2030', '2032', '2027–2028', '2029–2030', 'К 100-летию в 2032 г.') AND
        stage IN ('pre_forum', 'forum_offline', 'post_forum')
    );

-- Authenticated / service_role can update
CREATE POLICY "authenticated_update" ON initiatives
    FOR UPDATE
    USING (auth.role() = 'authenticated' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');

-- Authenticated / service_role can delete
CREATE POLICY "authenticated_delete" ON initiatives
    FOR DELETE
    USING (auth.role() = 'authenticated' OR current_setting('request.jwt.claims', true)::json->>'role' = 'service_role');
