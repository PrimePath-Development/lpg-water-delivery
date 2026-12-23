CREATE TABLE "stations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"lines" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "stations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
-- Added by hand: drizzle-kit cannot force RLS. Forcing applies the policies
-- to the table owner as well, so migrations and scripts need withStation() too.
ALTER TABLE "stations" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "zones" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"delivery_days" smallint[] DEFAULT '{}'::smallint[] NOT NULL,
	CONSTRAINT "zones_station_id_name_unique" UNIQUE("station_id","name"),
	CONSTRAINT "zones_delivery_days_are_weekdays" CHECK ("zones"."delivery_days" <@ '{1,2,3,4,5,6,7}'::smallint[])
);
--> statement-breakpoint
ALTER TABLE "zones" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "zones" FORCE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "zones" ADD CONSTRAINT "zones_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "station_isolation" ON "stations" AS PERMISSIVE FOR ALL TO public USING (id = current_station_id()) WITH CHECK (id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "zones" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());