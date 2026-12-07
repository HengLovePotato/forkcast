import type { Metadata } from 'next';
import Link from 'next/link';
import { EmptyState, PageHeader } from '@/components/ui';
import { formatMinutes, plural } from '@/lib/format';
import { requireUser } from '@/server/auth/current-user';
import { listRecipes, listTags } from '@/server/services/recipe.service';

export const metadata: Metadata = { title: 'Recipes' };

export default async function RecipesPage({ searchParams }: PageProps<'/recipes'>) {
  const user = await requireUser();
  const sp = await searchParams;
  const q = typeof sp.q === 'string' ? sp.q.slice(0, 100) : '';
  const tag = typeof sp.tag === 'string' ? sp.tag.toLowerCase().slice(0, 30) : '';
  const favorite = sp.favorite === 'true';
  const [recipes, tags] = await Promise.all([
    listRecipes(user.id, { q: q || undefined, tag: tag || undefined, favorite }),
    listTags(user.id),
  ]);
  const link = (patch: Record<string, string | undefined>) => {
    const params = new URLSearchParams();
    const next = {
      q: q || undefined,
      tag: tag || undefined,
      favorite: favorite ? 'true' : undefined,
      ...patch,
    };
    for (const [k, v] of Object.entries(next)) if (v) params.set(k, v);
    const s = params.toString();
    return s ? `/recipes?${s}` : '/recipes';
  };

  return (
    <>
      <PageHeader
        title="Recipes"
        subtitle={plural(recipes.length, 'recipe')}
        actions={
          <Link href="/recipes/new" className="btn-primary">
            New recipe
          </Link>
        }
      />
      <form role="search" className="mb-3 flex gap-2" action="/recipes">
        <label htmlFor="q" className="sr-only">
          Search recipes
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search recipes…"
          className="input max-w-md"
        />
        {tag ? <input type="hidden" name="tag" value={tag} /> : null}
        {favorite ? <input type="hidden" name="favorite" value="true" /> : null}
        <button className="btn-secondary">Search</button>
      </form>
      <div className="mb-5 flex flex-wrap gap-1.5" aria-label="Filter by tag">
        <Link
          href={link({ favorite: favorite ? undefined : 'true' })}
          aria-pressed={favorite}
          className={`chip ${favorite ? 'border-accent/40 bg-accent-soft text-accent' : ''}`}
        >
          ★ Favourites
        </Link>
        {tags.map((t) => (
          <Link
            key={t}
            href={link({ tag: t === tag ? undefined : t })}
            aria-pressed={t === tag}
            className={`chip ${t === tag ? 'border-accent/40 bg-accent-soft text-accent' : ''}`}
          >
            #{t}
          </Link>
        ))}
      </div>

      {recipes.length === 0 ? (
        <EmptyState title={q || tag || favorite ? 'No recipes match' : 'Your recipe box is empty'}>
          {q || tag || favorite ? (
            <Link href="/recipes" className="text-accent font-semibold">
              Clear filters
            </Link>
          ) : (
            <Link href="/recipes/new" className="text-accent font-semibold">
              Add your first recipe
            </Link>
          )}
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((r) => (
            <li key={r.id}>
              <Link
                href={`/recipes/${r.id}`}
                className="card hover:border-accent/50 block h-full transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg leading-snug font-semibold">{r.title}</h2>
                  {r.isFavorite ? (
                    <span className="text-accent" aria-label="Favourite">
                      ★
                    </span>
                  ) : null}
                </div>
                {r.description ? (
                  <p className="text-muted mt-1 line-clamp-2 text-sm">{r.description}</p>
                ) : null}
                <p className="text-muted mt-2 text-xs">
                  Serves {r.servings} · {plural(r.ingredientCount, 'ingredient')}
                  {r.totalMinutes ? ` · ${formatMinutes(r.totalMinutes)}` : ''}
                </p>
                {r.tags.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {r.tags.map((t) => (
                      <span key={t} className="chip">
                        #{t}
                      </span>
                    ))}
                  </div>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
