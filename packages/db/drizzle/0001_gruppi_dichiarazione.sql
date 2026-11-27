ALTER TABLE `issues` ADD `gruppo` text;--> statement-breakpoint
CREATE INDEX `issues_site_gruppo_idx` ON `issues` (`site_id`,`gruppo`);--> statement-breakpoint
ALTER TABLE `sites` ADD `dichiarazione` text;