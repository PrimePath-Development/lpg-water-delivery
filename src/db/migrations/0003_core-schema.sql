CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"address" text NOT NULL,
	"landmark" text NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"zone_id" uuid,
	"type" text DEFAULT 'household' NOT NULL,
	"credit_limit_centavos" integer DEFAULT 0 NOT NULL,
	"container_allowance" integer,
	"link_token_hash" text,
	"messaging_opt_out" boolean DEFAULT false NOT NULL,
	CONSTRAINT "customers_link_token_hash_unique" UNIQUE("link_token_hash"),
	CONSTRAINT "customers_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "customers_station_id_phone_unique" UNIQUE("station_id","phone"),
	CONSTRAINT "customers_type_valid" CHECK ("customers"."type" in ('household', 'office', 'reseller')),
	CONSTRAINT "customers_credit_limit_not_negative" CHECK ("customers"."credit_limit_centavos" >= 0),
	CONSTRAINT "customers_container_allowance_not_negative" CHECK ("customers"."container_allowance" >= 0),
	CONSTRAINT "customers_pin_complete" CHECK (("customers"."lat" is null) = ("customers"."lng" is null)),
	CONSTRAINT "customers_pin_in_range" CHECK ("customers"."lat" between -90 and 90 and "customers"."lng" between -180 and 180)
);
--> statement-breakpoint
ALTER TABLE "customers" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "container_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"line" text NOT NULL,
	"name" text NOT NULL,
	"size_label" text NOT NULL,
	"brand" text,
	"tare_kg" numeric(7, 3),
	"net_kg" numeric(7, 3),
	"deposit_centavos" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "container_types_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "container_types_station_id_line_size_brand_unique" UNIQUE NULLS NOT DISTINCT("station_id","line","size_label","brand"),
	CONSTRAINT "container_types_deposit_not_negative" CHECK ("container_types"."deposit_centavos" >= 0),
	CONSTRAINT "container_types_weights_positive" CHECK ("container_types"."tare_kg" > 0 and "container_types"."net_kg" > 0)
);
--> statement-breakpoint
ALTER TABLE "container_types" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "prices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"product_id" uuid NOT NULL,
	"order_type" text NOT NULL,
	"amount_centavos" integer NOT NULL,
	"effective_from" timestamp with time zone NOT NULL,
	CONSTRAINT "prices_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "prices_product_order_type_effective_from_unique" UNIQUE("station_id","product_id","order_type","effective_from"),
	CONSTRAINT "prices_amount_not_negative" CHECK ("prices"."amount_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "prices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"line" text NOT NULL,
	"name" text NOT NULL,
	"container_type_id" uuid,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "products_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "products_station_id_name_unique" UNIQUE("station_id","name")
);
--> statement-breakpoint
ALTER TABLE "products" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"order_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"order_type" text NOT NULL,
	"qty_ordered" integer NOT NULL,
	"qty_delivered" integer,
	"unit_price_centavos" integer NOT NULL,
	"empties_expected" integer DEFAULT 0 NOT NULL,
	"empty_container_type_id" uuid,
	CONSTRAINT "order_items_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "order_items_qty_ordered_positive" CHECK ("order_items"."qty_ordered" > 0),
	CONSTRAINT "order_items_qty_delivered_not_negative" CHECK ("order_items"."qty_delivered" >= 0),
	CONSTRAINT "order_items_unit_price_not_negative" CHECK ("order_items"."unit_price_centavos" >= 0),
	CONSTRAINT "order_items_empties_expected_not_negative" CHECK ("order_items"."empties_expected" >= 0)
);
--> statement-breakpoint
ALTER TABLE "order_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"customer_id" uuid NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"source" text NOT NULL,
	"payment_method" text NOT NULL,
	"delivery_date" date NOT NULL,
	"idempotency_key" text NOT NULL,
	"total_centavos" integer NOT NULL,
	CONSTRAINT "orders_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "orders_station_id_idempotency_key_unique" UNIQUE("station_id","idempotency_key"),
	CONSTRAINT "orders_status_valid" CHECK ("orders"."status" in ('pending', 'confirmed', 'assigned', 'out_for_delivery', 'delivered', 'cancelled', 'failed')),
	CONSTRAINT "orders_source_valid" CHECK ("orders"."source" in ('web', 'staff', 'subscription', 'messenger')),
	CONSTRAINT "orders_payment_method_valid" CHECK ("orders"."payment_method" in ('cash', 'transfer')),
	CONSTRAINT "orders_total_not_negative" CHECK ("orders"."total_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "compliance_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"kind" text NOT NULL,
	"subject_id" uuid,
	"number" text,
	"issued_on" date,
	"expires_on" date,
	CONSTRAINT "compliance_documents_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "compliance_documents_kind_valid" CHECK ("compliance_documents"."kind" in ('doe_license', 'sanitary_permit', 'water_test', 'scale_calibration', 'driver_training')),
	CONSTRAINT "compliance_documents_subject_only_for_training" CHECK (("compliance_documents"."kind" = 'driver_training') = ("compliance_documents"."subject_id" is not null))
);
--> statement-breakpoint
ALTER TABLE "compliance_documents" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"name" text NOT NULL,
	"max_load_kg" numeric(7, 3) NOT NULL,
	CONSTRAINT "vehicles_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "vehicles_station_id_name_unique" UNIQUE("station_id","name"),
	CONSTRAINT "vehicles_max_load_positive" CHECK ("vehicles"."max_load_kg" > 0)
);
--> statement-breakpoint
ALTER TABLE "vehicles" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "cash_remittances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"driver_id" uuid NOT NULL,
	"delivery_date" date NOT NULL,
	"expected_centavos" integer NOT NULL,
	"actual_centavos" integer NOT NULL,
	"note" text,
	CONSTRAINT "cash_remittances_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "cash_remittances_station_id_driver_id_delivery_date_unique" UNIQUE("station_id","driver_id","delivery_date"),
	CONSTRAINT "cash_remittances_expected_not_negative" CHECK ("cash_remittances"."expected_centavos" >= 0),
	CONSTRAINT "cash_remittances_actual_not_negative" CHECK ("cash_remittances"."actual_centavos" >= 0)
);
--> statement-breakpoint
ALTER TABLE "cash_remittances" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "lpg_checks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"stop_id" uuid NOT NULL,
	"container_type_id" uuid NOT NULL,
	"seal_ok" boolean NOT NULL,
	"no_visible_damage" boolean NOT NULL,
	"tare_kg" numeric(7, 3),
	"expected_gross_kg" numeric(7, 3),
	"actual_gross_kg" numeric(7, 3),
	"leak_test_ok" boolean,
	"result" text NOT NULL,
	"reject_reason" text,
	"photo_key" text,
	CONSTRAINT "lpg_checks_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "lpg_checks_result_valid" CHECK ("lpg_checks"."result" in ('passed', 'rejected')),
	CONSTRAINT "lpg_checks_passed_means_all_checks_passed" CHECK ("lpg_checks"."result" <> 'passed' or ("lpg_checks"."seal_ok" and "lpg_checks"."no_visible_damage" and "lpg_checks"."leak_test_ok" is true
        and "lpg_checks"."tare_kg" is not null and "lpg_checks"."expected_gross_kg" is not null and "lpg_checks"."actual_gross_kg" is not null)),
	CONSTRAINT "lpg_checks_rejected_has_reason" CHECK (("lpg_checks"."result" = 'rejected') = ("lpg_checks"."reject_reason" is not null)),
	CONSTRAINT "lpg_checks_weights_positive" CHECK ("lpg_checks"."tare_kg" > 0 and "lpg_checks"."expected_gross_kg" > 0 and "lpg_checks"."actual_gross_kg" > 0)
);
--> statement-breakpoint
ALTER TABLE "lpg_checks" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"delivery_date" date NOT NULL,
	"driver_id" uuid NOT NULL,
	"vehicle_id" uuid,
	"status" text DEFAULT 'planned' NOT NULL,
	CONSTRAINT "routes_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "routes_station_id_delivery_date_driver_id_unique" UNIQUE("station_id","delivery_date","driver_id"),
	CONSTRAINT "routes_status_valid" CHECK ("routes"."status" in ('planned', 'in_progress', 'finished'))
);
--> statement-breakpoint
ALTER TABLE "routes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"route_id" uuid NOT NULL,
	"order_id" uuid,
	"kind" text NOT NULL,
	"position" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"fail_reason" text,
	"completed_at" timestamp with time zone,
	CONSTRAINT "stops_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "stops_kind_valid" CHECK ("stops"."kind" in ('delivery', 'pickup')),
	CONSTRAINT "stops_status_valid" CHECK ("stops"."status" in ('pending', 'completed', 'failed')),
	CONSTRAINT "stops_fail_reason_valid" CHECK ("stops"."fail_reason" in ('nobody_home', 'refused', 'no_money', 'wrong_address', 'other')),
	CONSTRAINT "stops_position_not_negative" CHECK ("stops"."position" >= 0),
	CONSTRAINT "stops_delivery_has_order" CHECK ("stops"."kind" <> 'delivery' or "stops"."order_id" is not null),
	CONSTRAINT "stops_fail_reason_when_failed" CHECK (("stops"."status" = 'failed') = ("stops"."fail_reason" is not null)),
	CONSTRAINT "stops_completed_at_when_done" CHECK (("stops"."status" = 'pending') = ("stops"."completed_at" is null))
);
--> statement-breakpoint
ALTER TABLE "stops" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "account_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"customer_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount_centavos" integer NOT NULL,
	"method" text,
	"reference" text,
	"stop_id" uuid,
	"reason" text,
	"reverses_id" uuid,
	CONSTRAINT "account_entries_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "account_entries_reverses_id_unique" UNIQUE("reverses_id"),
	CONSTRAINT "account_entries_kind_valid" CHECK ("account_entries"."kind" in ('charge', 'payment', 'adjustment', 'reversal')),
	CONSTRAINT "account_entries_method_valid" CHECK ("account_entries"."method" in ('cash', 'transfer')),
	CONSTRAINT "account_entries_amount_not_zero" CHECK ("account_entries"."amount_centavos" <> 0),
	CONSTRAINT "account_entries_charge_positive" CHECK ("account_entries"."kind" <> 'charge' or "account_entries"."amount_centavos" > 0),
	CONSTRAINT "account_entries_payment_negative" CHECK ("account_entries"."kind" <> 'payment' or "account_entries"."amount_centavos" < 0),
	CONSTRAINT "account_entries_method_for_payment" CHECK (("account_entries"."kind" = 'payment') = ("account_entries"."method" is not null)),
	CONSTRAINT "account_entries_reversal_points_back" CHECK (("account_entries"."kind" = 'reversal') = ("account_entries"."reverses_id" is not null)),
	CONSTRAINT "account_entries_reason_and_user" CHECK ("account_entries"."kind" not in ('adjustment', 'reversal') or ("account_entries"."reason" is not null and "account_entries"."created_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "account_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "container_movements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"container_type_id" uuid NOT NULL,
	"qty" integer NOT NULL,
	"from_kind" text NOT NULL,
	"from_id" uuid,
	"to_kind" text NOT NULL,
	"to_id" uuid,
	"state" text NOT NULL,
	"terms" text NOT NULL,
	"reason" text,
	"stop_id" uuid,
	"client_event_id" uuid,
	"reverses_id" uuid,
	CONSTRAINT "container_movements_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "container_movements_reverses_id_unique" UNIQUE("reverses_id"),
	CONSTRAINT "container_movements_from_kind_valid" CHECK ("container_movements"."from_kind" in ('station', 'customer', 'supplier', 'external', 'written_off')),
	CONSTRAINT "container_movements_to_kind_valid" CHECK ("container_movements"."to_kind" in ('station', 'customer', 'supplier', 'external', 'written_off')),
	CONSTRAINT "container_movements_state_valid" CHECK ("container_movements"."state" in ('full', 'empty')),
	CONSTRAINT "container_movements_terms_valid" CHECK ("container_movements"."terms" in ('lent', 'deposit', 'customer_owned')),
	CONSTRAINT "container_movements_qty_positive" CHECK ("container_movements"."qty" > 0),
	CONSTRAINT "container_movements_from_id_for_customer" CHECK (("container_movements"."from_kind" = 'customer') = ("container_movements"."from_id" is not null)),
	CONSTRAINT "container_movements_to_id_for_customer" CHECK (("container_movements"."to_kind" = 'customer') = ("container_movements"."to_id" is not null)),
	CONSTRAINT "container_movements_goes_somewhere" CHECK ("container_movements"."from_kind" <> "container_movements"."to_kind" or "container_movements"."from_id" is distinct from "container_movements"."to_id"),
	CONSTRAINT "container_movements_reversal_has_reason_and_user" CHECK ("container_movements"."reverses_id" is null or ("container_movements"."reason" is not null and "container_movements"."created_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "container_movements" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "deposit_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"customer_id" uuid NOT NULL,
	"container_type_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount_centavos" integer NOT NULL,
	"reason" text,
	"reverses_id" uuid,
	CONSTRAINT "deposit_entries_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "deposit_entries_reverses_id_unique" UNIQUE("reverses_id"),
	CONSTRAINT "deposit_entries_kind_valid" CHECK ("deposit_entries"."kind" in ('received', 'refunded', 'applied', 'reversal')),
	CONSTRAINT "deposit_entries_amount_not_zero" CHECK ("deposit_entries"."amount_centavos" <> 0),
	CONSTRAINT "deposit_entries_received_positive" CHECK ("deposit_entries"."kind" <> 'received' or "deposit_entries"."amount_centavos" > 0),
	CONSTRAINT "deposit_entries_refunded_or_applied_negative" CHECK ("deposit_entries"."kind" not in ('refunded', 'applied') or "deposit_entries"."amount_centavos" < 0),
	CONSTRAINT "deposit_entries_reversal_points_back" CHECK (("deposit_entries"."kind" = 'reversal') = ("deposit_entries"."reverses_id" is not null)),
	CONSTRAINT "deposit_entries_reversal_has_reason_and_user" CHECK ("deposit_entries"."kind" <> 'reversal' or ("deposit_entries"."reason" is not null and "deposit_entries"."created_by" is not null))
);
--> statement-breakpoint
ALTER TABLE "deposit_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "automation_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"key" text NOT NULL,
	"idempotency_key" text NOT NULL,
	"status" text NOT NULL,
	"result" jsonb,
	"error" text,
	CONSTRAINT "automation_runs_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "automation_runs_station_id_key_idempotency_key_unique" UNIQUE("station_id","key","idempotency_key"),
	CONSTRAINT "automation_runs_status_valid" CHECK ("automation_runs"."status" in ('running', 'succeeded', 'failed', 'skipped'))
);
--> statement-breakpoint
ALTER TABLE "automation_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "automation_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"key" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "automation_settings_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "automation_settings_station_id_key_unique" UNIQUE("station_id","key")
);
--> statement-breakpoint
ALTER TABLE "automation_settings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "outbox" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"event" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "outbox_station_id_id_unique" UNIQUE("station_id","id"),
	CONSTRAINT "outbox_status_valid" CHECK ("outbox"."status" in ('pending', 'sent', 'failed')),
	CONSTRAINT "outbox_attempts_not_negative" CHECK ("outbox"."attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "outbox" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"station_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_by" uuid,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" uuid,
	"before" jsonb,
	"after" jsonb,
	CONSTRAINT "audit_log_station_id_id_unique" UNIQUE("station_id","id")
);
--> statement-breakpoint
ALTER TABLE "audit_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "zones" ADD COLUMN "created_by" uuid;--> statement-breakpoint
-- Moved up by hand: drizzle-kit put this after the foreign keys that need it.
ALTER TABLE "zones" ADD CONSTRAINT "zones_station_id_id_unique" UNIQUE("station_id","id");--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_zone_id_fk" FOREIGN KEY ("station_id","zone_id") REFERENCES "public"."zones"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_types" ADD CONSTRAINT "container_types_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prices" ADD CONSTRAINT "prices_product_id_fk" FOREIGN KEY ("station_id","product_id") REFERENCES "public"."products"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_container_type_id_fk" FOREIGN KEY ("station_id","container_type_id") REFERENCES "public"."container_types"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_fk" FOREIGN KEY ("station_id","order_id") REFERENCES "public"."orders"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_fk" FOREIGN KEY ("station_id","product_id") REFERENCES "public"."products"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_empty_container_type_id_fk" FOREIGN KEY ("station_id","empty_container_type_id") REFERENCES "public"."container_types"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fk" FOREIGN KEY ("station_id","customer_id") REFERENCES "public"."customers"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "compliance_documents" ADD CONSTRAINT "compliance_documents_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cash_remittances" ADD CONSTRAINT "cash_remittances_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lpg_checks" ADD CONSTRAINT "lpg_checks_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lpg_checks" ADD CONSTRAINT "lpg_checks_stop_id_fk" FOREIGN KEY ("station_id","stop_id") REFERENCES "public"."stops"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lpg_checks" ADD CONSTRAINT "lpg_checks_container_type_id_fk" FOREIGN KEY ("station_id","container_type_id") REFERENCES "public"."container_types"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "routes" ADD CONSTRAINT "routes_vehicle_id_fk" FOREIGN KEY ("station_id","vehicle_id") REFERENCES "public"."vehicles"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stops" ADD CONSTRAINT "stops_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stops" ADD CONSTRAINT "stops_route_id_fk" FOREIGN KEY ("station_id","route_id") REFERENCES "public"."routes"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stops" ADD CONSTRAINT "stops_order_id_fk" FOREIGN KEY ("station_id","order_id") REFERENCES "public"."orders"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_entries" ADD CONSTRAINT "account_entries_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_entries" ADD CONSTRAINT "account_entries_customer_id_fk" FOREIGN KEY ("station_id","customer_id") REFERENCES "public"."customers"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_entries" ADD CONSTRAINT "account_entries_stop_id_fk" FOREIGN KEY ("station_id","stop_id") REFERENCES "public"."stops"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account_entries" ADD CONSTRAINT "account_entries_reverses_id_fk" FOREIGN KEY ("station_id","reverses_id") REFERENCES "public"."account_entries"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_container_type_id_fk" FOREIGN KEY ("station_id","container_type_id") REFERENCES "public"."container_types"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_from_id_fk" FOREIGN KEY ("station_id","from_id") REFERENCES "public"."customers"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_to_id_fk" FOREIGN KEY ("station_id","to_id") REFERENCES "public"."customers"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_stop_id_fk" FOREIGN KEY ("station_id","stop_id") REFERENCES "public"."stops"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "container_movements" ADD CONSTRAINT "container_movements_reverses_id_fk" FOREIGN KEY ("station_id","reverses_id") REFERENCES "public"."container_movements"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_entries" ADD CONSTRAINT "deposit_entries_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_entries" ADD CONSTRAINT "deposit_entries_customer_id_fk" FOREIGN KEY ("station_id","customer_id") REFERENCES "public"."customers"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_entries" ADD CONSTRAINT "deposit_entries_container_type_id_fk" FOREIGN KEY ("station_id","container_type_id") REFERENCES "public"."container_types"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deposit_entries" ADD CONSTRAINT "deposit_entries_reverses_id_fk" FOREIGN KEY ("station_id","reverses_id") REFERENCES "public"."deposit_entries"("station_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation_runs" ADD CONSTRAINT "automation_runs_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation_settings" ADD CONSTRAINT "automation_settings_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbox" ADD CONSTRAINT "outbox_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_station_id_stations_id_fk" FOREIGN KEY ("station_id") REFERENCES "public"."stations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE POLICY "station_isolation" ON "customers" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "container_types" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "prices" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "products" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "order_items" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "orders" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "compliance_documents" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "vehicles" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "cash_remittances" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "lpg_checks" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "routes" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "stops" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "account_entries" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "container_movements" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "deposit_entries" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "automation_runs" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "automation_settings" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "outbox" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());--> statement-breakpoint
CREATE POLICY "station_isolation" ON "audit_log" AS PERMISSIVE FOR ALL TO public USING (station_id = current_station_id()) WITH CHECK (station_id = current_station_id());