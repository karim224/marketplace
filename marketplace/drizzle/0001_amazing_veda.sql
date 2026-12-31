CREATE INDEX "projects_client" ON "projects" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "proposals_freelancer" ON "proposals" USING btree ("freelancer_id");