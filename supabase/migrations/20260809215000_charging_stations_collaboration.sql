-- 1. Create check-in type
DO $$ BEGIN
    CREATE TYPE public.charging_station_checkin_type AS ENUM ('success', 'occupied', 'failed', 'restricted');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Create check-ins table
CREATE TABLE IF NOT EXISTS public.charging_station_checkins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    station_id INTEGER REFERENCES public.charging_stations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    checkin_type public.charging_station_checkin_type NOT NULL,
    power_observed_kw NUMERIC,
    comment TEXT,
    photo_url TEXT,
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 3. Security for check-ins
GRANT SELECT, INSERT ON public.charging_station_checkins TO authenticated;
GRANT ALL ON public.charging_station_checkins TO service_role;
GRANT SELECT ON public.charging_station_checkins TO anon;

ALTER TABLE public.charging_station_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read check-ins"
ON public.charging_station_checkins FOR SELECT
TO public
USING (true);

CREATE POLICY "Authenticated users can create check-ins"
ON public.charging_station_checkins FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 4. Create price history table for collaborative pricing
CREATE TABLE IF NOT EXISTS public.charging_station_price_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    station_id INTEGER REFERENCES public.charging_stations(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    price_type TEXT NOT NULL, -- free, paid, per_kwh, per_hour
    price_per_kwh NUMERIC,
    price_per_hour NUMERIC,
    currency TEXT DEFAULT 'BRL',
    created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

GRANT SELECT, INSERT ON public.charging_station_price_history TO authenticated;
GRANT ALL ON public.charging_station_price_history TO service_role;
GRANT SELECT ON public.charging_station_price_history TO anon;

ALTER TABLE public.charging_station_price_history ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read price history"
ON public.charging_station_price_history FOR SELECT
TO public
USING (true);

CREATE POLICY "Authenticated users can propose prices"
ON public.charging_station_price_history FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- 5. Add trust score and stats columns to charging_stations if they don't exist
ALTER TABLE public.charging_stations 
ADD COLUMN IF NOT EXISTS trust_score NUMERIC DEFAULT 100,
ADD COLUMN IF NOT EXISTS last_checkin_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS last_checkin_status public.charging_station_checkin_type;

-- 6. Function to update station stats on check-in
CREATE OR REPLACE FUNCTION public.update_station_stats_on_checkin()
RETURNS TRIGGER AS $$
DECLARE
    success_count INTEGER;
    total_count INTEGER;
    new_score NUMERIC;
BEGIN
    -- Update last checkin info
    UPDATE public.charging_stations
    SET 
        last_checkin_at = NEW.created_at,
        last_checkin_status = NEW.checkin_type
    WHERE id = NEW.station_id;

    -- Recalculate trust score based on last 20 check-ins
    SELECT 
        COUNT(*) FILTER (WHERE checkin_type = 'success'),
        COUNT(*)
    INTO success_count, total_count
    FROM (
        SELECT checkin_type 
        FROM public.charging_station_checkins 
        WHERE station_id = NEW.station_id 
        ORDER BY created_at DESC 
        LIMIT 20
    ) last_checkins;

    IF total_count > 0 THEN
        new_score := (success_count::NUMERIC / total_count::NUMERIC) * 100;
        UPDATE public.charging_stations SET trust_score = new_score WHERE id = NEW.station_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER trg_update_station_stats_on_checkin
AFTER INSERT ON public.charging_station_checkins
FOR EACH ROW EXECUTE FUNCTION public.update_station_stats_on_checkin();
