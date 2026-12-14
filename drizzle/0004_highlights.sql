CREATE TABLE "app_state" (
	"key" text PRIMARY KEY NOT NULL,
	"value" text DEFAULT '' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "highlights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"source" text NOT NULL,
	"title" text NOT NULL,
	"authors" text DEFAULT '' NOT NULL,
	"gsbs_authors" text[] DEFAULT '{}'::text[] NOT NULL,
	"journal" text DEFAULT '' NOT NULL,
	"published_on" date,
	"url" text NOT NULL,
	"summary" text DEFAULT '' NOT NULL,
	"shared_by" uuid,
	"hidden" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "highlights" ADD CONSTRAINT "highlights_shared_by_users_id_fk" FOREIGN KEY ("shared_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "highlights_key_unique" ON "highlights" USING btree ("key");--> statement-breakpoint
CREATE INDEX "highlights_published_idx" ON "highlights" USING btree ("published_on");