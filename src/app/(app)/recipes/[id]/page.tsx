import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { AddMealForm } from '@/components/add-meal-form';
import { RecipeScaler } from '@/components/recipe-scaler';
import { DeleteRecipeButton, FavoriteToggle } from '@/components/recipe-actions';
import { formatMinutes } from '@/lib/format';
import { requireUser } from '@/server/auth/current-user';
import { parseId } from '@/server/http/handler';
import { AppError } from '@/server/http/errors';
import { listMeals } from '@/server/services/meal.service';
import { getRecipe } from '@/server/services/recipe.service';
import { addDays, todayIn } from '@/domain/week';

export const metadata: Metadata = { title: 'Recipe' };

export default async function RecipePage({ params, searchParams }: PageProps<'/recipes/[id]'>) {
  const user = await requireUser();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  let recipe;
  try {
    recipe = await getRecipe(user.id, parseId(id, 'Recipe'));
  } catch (err) {
    if (err instanceof AppError && err.status === 404) notFound();
    throw err;
  }
  const today = todayIn(user.timeZone);
  const upcoming = (await listMeals(user.id, today, addDays(today, 60))).filter(
    (m) => m.recipe.id === recipe.id && m.status === 'planned',
  );
  const requested = Number(sp.servings);
  const initialServings =
    Number.isInteger(requested) && requested >= 1 && requested <= 50 ? requested : undefined;
  const total =
    recipe.prepMinutes === null && recipe.cookMinutes === null
      ? null
      : (recipe.prepMinutes ?? 0) + (recipe.cookMinutes ?? 0);

  return (
    <>
      <nav className="mb-3 text-sm">
        <Link href="/recipes" className="text-muted hover:text-ink">
          ← All recipes
        </Link>
      </nav>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold sm:text-4xl">{recipe.title}</h1>
          {recipe.description ? <p className="text-muted mt-1">{recipe.description}</p> : null}
          <p className="text-muted mt-2 flex flex-wrap gap-x-3 text-sm">
            <span>Serves {recipe.servings}</span>
            {recipe.prepMinutes ? <span>Prep {formatMinutes(recipe.prepMinutes)}</span> : null}
            {recipe.cookMinutes ? <span>Cook {formatMinutes(recipe.cookMinutes)}</span> : null}
            {total ? <span>Total {formatMinutes(total)}</span> : null}
          </p>
          {recipe.tags.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {recipe.tags.map((t) => (
                <Link
                  key={t}
                  href={`/recipes?tag=${encodeURIComponent(t)}`}
                  className="chip hover:text-ink"
                >
                  #{t}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FavoriteToggle id={recipe.id} isFavorite={recipe.isFavorite} />
          <Link href={`/recipes/${recipe.id}/edit`} className="btn-secondary">
            Edit
          </Link>
          <DeleteRecipeButton id={recipe.id} plannedCount={upcoming.length} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <RecipeScaler
            servings={recipe.servings}
            initialServings={initialServings}
            lines={recipe.ingredients}
          />
          {recipe.instructions ? (
            <>
              <h2 className="mt-6 text-xl font-semibold">Method</h2>
              <div className="mt-2 text-[15px] leading-relaxed whitespace-pre-line">
                {recipe.instructions}
              </div>
            </>
          ) : null}
          {recipe.sourceUrl ? (
            <p className="mt-4 text-sm">
              <a
                href={recipe.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent underline"
              >
                Original recipe ↗
              </a>
            </p>
          ) : null}
        </section>
        <aside className="space-y-4">
          <section className="card" aria-labelledby="plan-it">
            <h2 id="plan-it" className="text-xl font-semibold">
              Plan it
            </h2>
            <div className="mt-3">
              <AddMealForm
                date={today}
                recipes={[]}
                recipeId={recipe.id}
                defaultServings={user.householdSize}
                showDate
              />
            </div>
          </section>
          <section className="card" aria-labelledby="planned">
            <h2 id="planned" className="text-xl font-semibold">
              On the plan
            </h2>
            {upcoming.length === 0 ? (
              <p className="text-muted mt-2 text-sm">Not planned in the next two months.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {upcoming.map((m) => (
                  <li key={m.id} className="flex justify-between">
                    <Link href={`/plan?week=${m.date}`} className="hover:text-accent">
                      {m.date}
                    </Link>
                    <span className="text-muted capitalize">
                      {m.slot} · {m.servings}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
