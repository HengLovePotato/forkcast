/**
 * Demo data. Runs the real services, so cooked meals really deducted pantry stock
 * and shopping lists really came from the plan. Dates are relative to "today" in each
 * demo user's time zone, so the demo always looks current.
 *
 *   npm run db:seed
 *
 * Only the demo accounts are deleted and recreated; other users are left alone.
 */
import { inArray } from 'drizzle-orm';
import type { MealSlot } from '@/domain/meal-status';
import type { UnitCode } from '@/domain/units';
import { addDays, startOfWeek, todayIn } from '@/domain/week';
import type { RecipeInput } from '@/lib/schemas';
import * as auth from '../services/auth.service';
import * as ingredientsSvc from '../services/ingredient.service';
import * as meals from '../services/meal.service';
import * as pantry from '../services/pantry.service';
import * as recipesSvc from '../services/recipe.service';
import * as shopping from '../services/shopping.service';
import { closeDb, getDb } from './client';
import { users } from './schema';

try {
  process.loadEnvFile();
} catch {
  // use the real environment
}

export const DEMO_PASSWORD = 'forkcast-demo';
const DEMO_EMAILS = ['demo@forkcast.app', 'sam@forkcast.app'];

type Line = [name: string, quantity: number | null, unit: UnitCode, note?: string];

function recipe(
  title: string,
  servings: number,
  minutes: [prep: number, cook: number],
  tags: string[],
  lines: Line[],
  extra: Partial<RecipeInput> = {},
): RecipeInput {
  return {
    title,
    servings,
    prepMinutes: minutes[0],
    cookMinutes: minutes[1],
    tags,
    description: '',
    instructions: '',
    sourceUrl: null,
    isFavorite: false,
    ingredients: lines.map(([name, quantity, unit, note]) => ({
      name,
      quantity,
      unit,
      note: note ?? '',
    })),
    ...extra,
  };
}

const MAYA_RECIPES: RecipeInput[] = [
  recipe(
    'Overnight oats',
    1,
    [5, 0],
    ['breakfast', 'make-ahead', 'vegetarian'],
    [
      ['Rolled oats', 50, 'g'],
      ['Milk', 120, 'ml'],
      ['Greek yogurt', 60, 'g'],
      ['Honey', 1, 'tsp'],
      ['Blueberries', 50, 'g'],
      ['Chia seeds', 1, 'tbsp'],
    ],
    {
      description: 'Five minutes the night before, breakfast ready when you wake up.',
      instructions:
        '1. Stir oats, milk, yogurt, chia and honey together in a jar.\n2. Cover and chill overnight.\n3. Top with blueberries before eating.',
    },
  ),
  recipe(
    'Banana pancakes',
    4,
    [10, 15],
    ['breakfast', 'weekend', 'vegetarian'],
    [
      ['Plain flour', 1.5, 'cup'],
      ['Milk', 300, 'ml'],
      ['Eggs', 2, 'pc'],
      ['Banana', 2, 'pc', 'very ripe'],
      ['Baking powder', 2, 'tsp'],
      ['Butter', 20, 'g', 'for the pan'],
      ['Salt', 1, 'pinch'],
    ],
    {
      description: 'Fluffy weekend pancakes that use up brown bananas.',
      instructions:
        '1. Mash the bananas.\n2. Whisk in eggs and milk, then fold in flour, baking powder and salt.\n3. Rest 5 minutes.\n4. Fry ladlefuls in a little butter, 2 minutes a side.',
    },
  ),
  recipe(
    'Shakshuka',
    2,
    [10, 20],
    ['breakfast', 'vegetarian', 'one-pan'],
    [
      ['Eggs', 4, 'pc'],
      ['Canned tomatoes', 1, 'can'],
      ['Red bell pepper', 1, 'pc'],
      ['Onion', 1, 'pc'],
      ['Garlic', 2, 'clove'],
      ['Ground cumin', 1, 'tsp'],
      ['Smoked paprika', 1, 'tsp'],
      ['Olive oil', 1, 'tbsp'],
      ['Feta', 50, 'g'],
      ['Crusty bread', 4, 'slice'],
    ],
    {
      description: 'Eggs poached in spiced tomato and pepper sauce.',
      instructions:
        '1. Soften onion and pepper in oil.\n2. Add garlic and spices, then tomatoes; simmer 10 minutes.\n3. Make wells, crack in the eggs, cover until set.\n4. Crumble feta on top and serve with bread.',
    },
  ),
  recipe(
    'Nasi lemak',
    4,
    [20, 30],
    ['malaysian', 'rice', 'weekend'],
    [
      ['Jasmine rice', 300, 'g'],
      ['Coconut milk', 200, 'ml'],
      ['Pandan leaves', 2, 'pc', 'knotted'],
      ['Ikan bilis', 60, 'g', 'dried anchovies'],
      ['Roasted peanuts', 60, 'g'],
      ['Eggs', 4, 'pc'],
      ['Cucumber', 1, 'pc'],
      ['Sambal paste', 4, 'tbsp'],
      ['Salt', 1, 'tsp'],
    ],
    {
      isFavorite: true,
      description: 'Coconut rice with sambal, crispy anchovies, peanuts, egg and cucumber.',
      instructions:
        '1. Cook rice with coconut milk, water, pandan and salt.\n2. Fry ikan bilis and peanuts until crisp.\n3. Boil the eggs for 7 minutes.\n4. Serve rice with sambal, the crunchy bits, egg and sliced cucumber.',
    },
  ),
  recipe(
    'Chicken fajitas',
    4,
    [15, 15],
    ['dinner', 'quick', 'family'],
    [
      ['Chicken breast', 500, 'g'],
      ['Red bell pepper', 2, 'pc'],
      ['Onion', 1, 'pc'],
      ['Tortillas', 8, 'pc'],
      ['Lime', 1, 'pc'],
      ['Smoked paprika', 2, 'tsp'],
      ['Ground cumin', 1, 'tsp'],
      ['Sour cream', 150, 'g'],
      ['Olive oil', 2, 'tbsp'],
    ],
    {
      instructions:
        '1. Slice chicken, peppers and onion.\n2. Toss with spices, oil and lime juice.\n3. Sear in a very hot pan for 8–10 minutes.\n4. Serve in warm tortillas with sour cream.',
    },
  ),
  recipe(
    'Spaghetti bolognese',
    4,
    [15, 45],
    ['dinner', 'family', 'freezer-friendly'],
    [
      ['Spaghetti', 400, 'g'],
      ['Beef mince', 500, 'g'],
      ['Onion', 1, 'pc'],
      ['Carrot', 1, 'pc'],
      ['Celery', 1, 'pc', 'stick'],
      ['Garlic', 3, 'clove'],
      ['Canned tomatoes', 1, 'can'],
      ['Tomato paste', 2, 'tbsp'],
      ['Parmesan', 40, 'g'],
      ['Olive oil', 1, 'tbsp'],
    ],
    {
      instructions:
        '1. Finely chop onion, carrot and celery; soften in oil.\n2. Brown the mince, add garlic and tomato paste.\n3. Add tomatoes and simmer 30 minutes.\n4. Toss with spaghetti and finish with parmesan.',
    },
  ),
  recipe(
    'Red lentil dal',
    4,
    [10, 30],
    ['dinner', 'vegan', 'budget'],
    [
      ['Red lentils', 250, 'g'],
      ['Coconut milk', 400, 'ml'],
      ['Onion', 1, 'pc'],
      ['Garlic', 3, 'clove'],
      ['Ginger', 20, 'g'],
      ['Curry powder', 2, 'tbsp'],
      ['Spinach', 100, 'g'],
      ['Basmati rice', 300, 'g'],
    ],
    {
      isFavorite: true,
      description: 'Creamy, mild and cheap — the weeknight hero.',
      instructions:
        '1. Fry onion, garlic and ginger.\n2. Add curry powder, lentils, coconut milk and 500 ml water.\n3. Simmer 25 minutes, stir through spinach.\n4. Serve with basmati rice.',
    },
  ),
  recipe(
    'Salmon teriyaki bowls',
    2,
    [10, 15],
    ['dinner', 'quick', 'rice'],
    [
      ['Salmon fillets', 2, 'pc'],
      ['Soy sauce', 3, 'tbsp'],
      ['Honey', 1, 'tbsp'],
      ['Ginger', 10, 'g'],
      ['Jasmine rice', 150, 'g'],
      ['Broccoli', 1, 'pc'],
      ['Spring onions', 2, 'pc'],
      ['Sesame seeds', 1, 'tsp'],
    ],
    { isFavorite: true },
  ),
  recipe(
    'Mee goreng mamak',
    2,
    [15, 10],
    ['malaysian', 'noodles', 'quick'],
    [
      ['Yellow noodles', 400, 'g'],
      ['Chicken breast', 150, 'g'],
      ['Prawns', 100, 'g'],
      ['Bok choy', 150, 'g'],
      ['Eggs', 2, 'pc'],
      ['Soy sauce', 2, 'tbsp'],
      ['Sambal paste', 2, 'tbsp'],
      ['Lime', 1, 'pc'],
    ],
  ),
  recipe(
    'Greek salad wraps',
    2,
    [10, 0],
    ['lunch', 'vegetarian', 'no-cook'],
    [
      ['Tortillas', 2, 'pc'],
      ['Cucumber', 1, 'pc'],
      ['Tomatoes', 2, 'pc'],
      ['Red onion', 0.5, 'pc'],
      ['Feta', 100, 'g'],
      ['Kalamata olives', 50, 'g'],
      ['Hummus', 4, 'tbsp'],
    ],
  ),
  recipe(
    'Tom yum soup',
    2,
    [10, 15],
    ['soup', 'thai', 'spicy'],
    [
      ['Prawns', 250, 'g'],
      ['Mushrooms', 150, 'g'],
      ['Lemongrass', 2, 'pc'],
      ['Lime', 2, 'pc'],
      ['Fish sauce', 2, 'tbsp'],
      ['Tom yum paste', 2, 'tbsp'],
      ['Tomatoes', 2, 'pc'],
      ['Fresh coriander', null, 'bunch', 'to serve'],
    ],
  ),
  recipe(
    'Chicken & veg traybake',
    4,
    [15, 40],
    ['dinner', 'one-pan', 'family'],
    [
      ['Chicken thighs', 800, 'g'],
      ['Sweet potato', 2, 'pc'],
      ['Red onion', 2, 'pc'],
      ['Broccoli', 1, 'pc'],
      ['Olive oil', 2, 'tbsp'],
      ['Dried thyme', 1, 'tsp'],
    ],
  ),
];

const SAM_RECIPES: RecipeInput[] = [
  recipe(
    'Avocado toast',
    1,
    [5, 3],
    ['breakfast', 'quick'],
    [
      ['Sourdough', 2, 'slice'],
      ['Avocado', 1, 'pc'],
      ['Lemon', 0.5, 'pc'],
      ['Chilli flakes', 1, 'pinch'],
    ],
  ),
  recipe(
    'Pesto pasta',
    2,
    [5, 12],
    ['dinner', 'quick', 'vegetarian'],
    [
      ['Fusilli', 200, 'g'],
      ['Basil pesto', 4, 'tbsp'],
      ['Cherry tomatoes', 150, 'g'],
      ['Parmesan', 30, 'g'],
    ],
  ),
  recipe(
    'Chilli con carne',
    4,
    [15, 60],
    ['dinner', 'batch-cook'],
    [
      ['Beef mince', 500, 'g'],
      ['Kidney beans', 1, 'can'],
      ['Canned tomatoes', 2, 'can'],
      ['Onion', 1, 'pc'],
      ['Garlic', 2, 'clove'],
      ['Chilli powder', 2, 'tsp'],
      ['Long-grain rice', 300, 'g'],
    ],
  ),
];

async function resetDemoUsers() {
  await getDb().delete(users).where(inArray(users.email, DEMO_EMAILS));
}

async function markStaples(userId: string, names: string[]) {
  const all = await ingredientsSvc.listIngredients(userId);
  for (const ing of all) {
    if (names.includes(ing.name))
      await ingredientsSvc.updateIngredient(userId, ing.id, { isStaple: true });
  }
}

async function seedMaya() {
  const timeZone = 'Asia/Kuala_Lumpur';
  const { user } = await auth.register({
    name: 'Maya',
    email: DEMO_EMAILS[0]!,
    password: DEMO_PASSWORD,
    timeZone,
  });
  await auth.updateProfile(user.id, { householdSize: 2, weekStartsOn: 1 });

  const byTitle = new Map<string, string>();
  for (const r of MAYA_RECIPES)
    byTitle.set(r.title, (await recipesSvc.createRecipe(user.id, r)).id);
  await markStaples(user.id, ['Salt', 'Olive oil']);

  const today = todayIn(timeZone);
  const weekStart = startOfWeek(today, 1);
  const lastWeek = addDays(weekStart, -7);

  const stock: Array<[string, number, UnitCode, number | null]> = [
    ['Jasmine rice', 2, 'kg', null],
    ['Basmati rice', 1, 'kg', null],
    ['Rolled oats', 500, 'g', 120],
    ['Plain flour', 1, 'kg', 200],
    ['Eggs', 10, 'pc', 12],
    ['Milk', 1, 'l', 2],
    ['Greek yogurt', 500, 'g', 1],
    ['Red lentils', 500, 'g', 300],
    ['Coconut milk', 400, 'ml', 400],
    ['Soy sauce', 250, 'ml', null],
    ['Honey', 250, 'ml', null],
    ['Canned tomatoes', 2, 'can', 500],
    ['Spaghetti', 500, 'g', 400],
    ['Onion', 4, 'pc', 14],
    ['Garlic', 10, 'clove', 20],
    ['Spinach', 100, 'g', -1],
    ['Feta', 200, 'g', 3],
    ['Olive oil', 500, 'ml', null],
    ['Curry powder', 1, 'pack', null],
  ];
  for (const [name, quantity, unit, days] of stock) {
    await pantry.upsertPantryItem(user.id, {
      name,
      quantity,
      unit,
      bestBefore: days === null ? null : addDays(today, days),
    });
  }

  type Plan = [dayOffset: number, slot: MealSlot, title: string, servings?: number];
  const plan = (start: string, entries: Plan[]) =>
    entries.map(([d, slot, title, servings]) => ({
      date: addDays(start, d),
      slot,
      title,
      servings: servings ?? 2,
    }));

  const lastWeekMeals = plan(lastWeek, [
    [0, 'dinner', 'Red lentil dal'],
    [1, 'breakfast', 'Overnight oats'],
    [1, 'dinner', 'Chicken fajitas'],
    [2, 'dinner', 'Mee goreng mamak'],
    [3, 'lunch', 'Greek salad wraps'],
    [3, 'dinner', 'Salmon teriyaki bowls'],
    [5, 'breakfast', 'Banana pancakes'],
    [5, 'dinner', 'Spaghetti bolognese', 4],
    [6, 'lunch', 'Nasi lemak', 4],
  ]);
  const thisWeekMeals = plan(weekStart, [
    [0, 'breakfast', 'Overnight oats'],
    [0, 'dinner', 'Chicken & veg traybake'],
    [1, 'dinner', 'Salmon teriyaki bowls'],
    [2, 'breakfast', 'Overnight oats'],
    [2, 'lunch', 'Greek salad wraps'],
    [2, 'dinner', 'Red lentil dal'],
    [3, 'dinner', 'Tom yum soup'],
    [4, 'breakfast', 'Overnight oats'],
    [4, 'dinner', 'Mee goreng mamak'],
    [5, 'breakfast', 'Shakshuka'],
    [5, 'dinner', 'Chicken fajitas', 4],
    [6, 'breakfast', 'Banana pancakes'],
    [6, 'lunch', 'Nasi lemak', 4],
  ]);
  const nextWeekMeals = plan(addDays(weekStart, 7), [
    [0, 'dinner', 'Spaghetti bolognese', 4],
    [1, 'breakfast', 'Overnight oats'],
    [1, 'dinner', 'Red lentil dal'],
    [3, 'dinner', 'Salmon teriyaki bowls'],
  ]);

  const create = async (m: { date: string; slot: MealSlot; title: string; servings: number }) =>
    (
      await meals.createMeal(user.id, {
        recipeId: byTitle.get(m.title)!,
        date: m.date,
        slot: m.slot,
        servings: m.servings,
        note: '',
      })
    ).id;

  // Last week: shop for it, then cook it (skipping one night).
  const lastIds = [];
  for (const m of lastWeekMeals) lastIds.push(await create(m));
  const last = await shopping.generateList(user.id, {
    startDate: lastWeek,
    endDate: addDays(lastWeek, 6),
  });
  for (const item of last.items.slice(0, Math.max(0, last.items.length - 2))) {
    await shopping.updateItem(user.id, last.id, item.id, { checked: true });
  }
  await shopping.completeList(user.id, last.id);
  for (const [i, id] of lastIds.entries()) {
    await meals.transitionMeal(user.id, id, i === 2 ? 'skipped' : 'cooked');
  }

  // This week: meals before today are cooked, one skipped; today onwards still planned.
  for (const m of thisWeekMeals) {
    const id = await create(m);
    if (m.date < today)
      await meals.transitionMeal(user.id, id, m.title === 'Tom yum soup' ? 'skipped' : 'cooked');
  }
  for (const m of nextWeekMeals) await create(m);

  // The list for the rest of this week, partly ticked off.
  const active = await shopping.generateList(user.id, {
    startDate: today,
    endDate: addDays(weekStart, 6),
  });
  for (const item of active.items.filter((_, i) => i % 3 === 0).slice(0, 4)) {
    await shopping.updateItem(user.id, active.id, item.id, { checked: true });
  }
  await shopping.addItem(user.id, active.id, { name: 'Kitchen paper', quantity: 1, unit: 'pack' });
}

async function seedSam() {
  const timeZone = 'Europe/London';
  const { user } = await auth.register({
    name: 'Sam',
    email: DEMO_EMAILS[1]!,
    password: DEMO_PASSWORD,
    timeZone,
  });
  await auth.updateProfile(user.id, { householdSize: 1, weekStartsOn: 0 });
  const ids = new Map<string, string>();
  for (const r of SAM_RECIPES) ids.set(r.title, (await recipesSvc.createRecipe(user.id, r)).id);
  const today = todayIn(timeZone);
  for (const [offset, slot, title, servings] of [
    [0, 'breakfast', 'Avocado toast', 1],
    [0, 'dinner', 'Pesto pasta', 1],
    [1, 'dinner', 'Chilli con carne', 4],
    [3, 'dinner', 'Pesto pasta', 2],
  ] as const) {
    await meals.createMeal(user.id, {
      recipeId: ids.get(title)!,
      date: addDays(today, offset),
      slot,
      servings,
      note: '',
    });
  }
  await pantry.upsertPantryItem(user.id, {
    name: 'Fusilli',
    quantity: 500,
    unit: 'g',
    bestBefore: null,
  });
  await pantry.upsertPantryItem(user.id, {
    name: 'Onion',
    quantity: 2,
    unit: 'pc',
    bestBefore: null,
  });
}

async function main() {
  const started = Date.now();
  await resetDemoUsers();
  await seedMaya();
  await seedSam();
  console.log(`Seeded demo accounts in ${Date.now() - started} ms:`);
  for (const email of DEMO_EMAILS) console.log(`  ${email} / ${DEMO_PASSWORD}`);
  await closeDb();
}

main().catch(async (err) => {
  console.error(err);
  await closeDb();
  process.exit(1);
});
