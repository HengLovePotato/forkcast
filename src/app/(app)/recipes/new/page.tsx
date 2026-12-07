import type { Metadata } from 'next';
import { RecipeForm } from '@/components/recipe-form';
import { PageHeader } from '@/components/ui';
import { requireUser } from '@/server/auth/current-user';
import { listIngredients } from '@/server/services/ingredient.service';

export const metadata: Metadata = { title: 'New recipe' };

export default async function NewRecipePage() {
  const user = await requireUser();
  const ingredients = await listIngredients(user.id);
  return (
    <>
      <PageHeader title="New recipe" />
      <RecipeForm ingredientNames={ingredients.map((i) => i.name)} />
    </>
  );
}
