ALTER TABLE "requests" ADD COLUMN "requester_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "requests" ADD COLUMN "recipient_hidden" boolean DEFAULT false NOT NULL;