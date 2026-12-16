ALTER TABLE `recipes` ADD `source_reference_json` text;--> statement-breakpoint
ALTER TABLE `recipes` ADD `yield_text` text DEFAULT '' NOT NULL;