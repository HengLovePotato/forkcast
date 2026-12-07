-- Checked at COMMIT (deferred) so deleting a user can cascade through recipes and
-- recipe lines before the user's ingredients go. Deleting an ingredient that a
-- recipe still uses is still refused. drizzle-kit can't express DEFERRABLE, so this
-- line was edited by hand after `drizzle-kit generate`.
ALTER TABLE "recipe_ingredients" DROP CONSTRAINT "recipe_ingredients_ingredient_id_ingredients_id_fk";
--> statement-breakpoint
ALTER TABLE "recipe_ingredients" ADD CONSTRAINT "recipe_ingredients_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE no action ON UPDATE no action DEFERRABLE INITIALLY DEFERRED;