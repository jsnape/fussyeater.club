ALTER TABLE `ingredients` ADD `food_group` text DEFAULT 'other' NOT NULL;--> statement-breakpoint
ALTER TABLE `ingredients` ADD `plant_colour` text;--> statement-breakpoint
ALTER TABLE `ingredients` ADD `aliases_json` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `ingredients` ADD `description` text DEFAULT '' NOT NULL;