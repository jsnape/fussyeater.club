ALTER TABLE `meal_plan_entries` ADD `absent_member_ids_json` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `meal_plan_entries` ADD `guest_covers` integer DEFAULT 0 NOT NULL;