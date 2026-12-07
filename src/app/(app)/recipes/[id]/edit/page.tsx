import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RecipeForm } from '@/components/recipe-form';
import { PageHeader } from '@/components/ui';
import { requireUser } from '@/server/auth/current-user';
import { AppError } from '@/server/http/errors';
import { parseId } from '@/server/http/handler';
import { listIngredients } from '@/server/services/ingredient.service';
import { getRecipe } from '@/server/services/recipe.service';

export const metadata: Metadata = { title: 'Edit recipe' };

export default async function EditRecipePage({ params }: PageProps<'/recipes/[id]/edit'>) {
  const user = await requireUser();
  const { id } = await params;
  let recipe;
  try {
    recipe = await getRecipe(user.id, parseId(id, 'Recipe'));
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const ingredients = await listIngredients(user.id);
  return (
    <>
      <PageHeader title={`Edit ${recipe.title}`} />
      <RecipeForm
        ingredientNames={ingredients.map((i) => i.name)}
        initial={{
          id: recipe.id,
          title: recipe.title,
          description: recipe.description,
          servings: recipe.servings,
          prepMinutes: recipe.prepMinutes,
          cookMinutes: recipe.cookMinutes,
          instructions: recipe.instructions,
          tags: recipe.tags,
          sourceUrl: recipe.sourceUrl,
          ingredients: recipe.ingredients.map((i) => ({
            name: i.name,
            quantity: i.quantity,
            unit: i.unit,
            note: i.note,
          })),
        }}
      />
    </>
  );
}
