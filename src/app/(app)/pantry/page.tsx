import type { Metadata } from 'next';
import Link from 'next/link';
import { IngredientsTable } from '@/components/ingredients-table';
import { PantryManager } from '@/components/pantry-manager';
import { PageHeader } from '@/components/ui';
import { todayIn } from '@/domain/week';
import { plural } from '@/lib/format';
import { requireUser } from '@/server/auth/current-user';
import { listIngredients } from '@/server/services/ingredient.service';
import { listPantry } from '@/server/services/pantry.service';

export const metadata: Metadata = { title: 'Pantry' };

export default async function PantryPage({ searchParams }: PageProps<'/pantry'>) {
  const user = await requireUser();
  const { tab } = await searchParams;
  const showIngredients = tab === 'ingredients';
  const [items, ingredients] = await Promise.all([listPantry(user.id), listIngredients(user.id)]);
  const inStock = items.filter((i) => i.quantity > 0).length;

  return (
    <>
      <PageHeader
        title="Pantry"
        subtitle={`${plural(inStock, 'item')} in stock · ${plural(ingredients.length, 'known ingredient')}`}
      />
      <div
        role="tablist"
        aria-label="Pantry views"
        className="border-line bg-surface mb-4 inline-flex rounded-xl border p-1"
      >
        <Link
          role="tab"
          aria-selected={!showIngredients}
          href="/pantry"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${!showIngredients ? 'bg-accent-soft text-accent' : 'text-muted'}`}
        >
          Stock
        </Link>
        <Link
          role="tab"
          aria-selected={showIngredients}
          href="/pantry?tab=ingredients"
          className={`rounded-lg px-3 py-1.5 text-sm font-medium ${showIngredients ? 'bg-accent-soft text-accent' : 'text-muted'}`}
        >
          Ingredients &amp; staples
        </Link>
      </div>
      {showIngredients ? (
        <IngredientsTable ingredients={ingredients} />
      ) : (
        <PantryManager
          items={items}
          today={todayIn(user.timeZone)}
          ingredientNames={ingredients.map((i) => i.name)}
        />
      )}
    </>
  );
}
