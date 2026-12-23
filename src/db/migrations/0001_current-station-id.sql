-- The station the current transaction works for, set by withStation()
-- (src/db/with-station.ts). Every row-level security policy compares rows
-- with this. When nothing is set it returns null, so every policy matches
-- nothing and a query outside withStation() sees no station's rows.
CREATE FUNCTION current_station_id() RETURNS uuid
  LANGUAGE sql STABLE PARALLEL SAFE
  AS $$ SELECT nullif(current_setting('app.station_id', true), '')::uuid $$;
