import { type Page, expect, test } from '@playwright/test';

/** Fail the test on any console error or uncaught exception. */
function watchConsole(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
  return errors;
}

test('new cook: recipe → plan → cook → shopping list → pantry', async ({ page }) => {
  const errors = watchConsole(page);
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto('/register');
  await page.getByLabel('Name').fill('Robin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('a-long-password');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole('heading', { name: 'Hi, Robin' })).toBeVisible();
  await expect(page.getByText('Nothing planned for today')).toBeVisible();

  // Create a recipe.
  await page.goto('/recipes/new');
  await page.getByLabel('Title').fill('Garlic noodles');
  await page.getByLabel('Servings').fill('2');
  await page.getByLabel('Ingredient 1', { exact: true }).fill('Egg noodles');
  await page.getByLabel('Amount for ingredient 1').fill('200');
  await page.getByLabel('Ingredient 2', { exact: true }).fill('Garlic');
  await page.getByLabel('Amount for ingredient 2').fill('4');
  await page.getByLabel('Unit for ingredient 2').selectOption('clove');
  await page.getByLabel('Ingredient 3', { exact: true }).fill('Butter');
  await page.getByLabel('Amount for ingredient 3').fill('30');
  await page.getByRole('button', { name: 'Create recipe' }).click();
  await expect(page.getByRole('heading', { name: 'Garlic noodles' })).toBeVisible();

  // Scale it.
  await page.getByRole('button', { name: 'More servings' }).click();
  await page.getByRole('button', { name: 'More servings' }).click();
  await expect(page.getByText('400 g')).toBeVisible();
  await expect(page.getByText('8 cloves')).toBeVisible();

  // Plan it for today (the form defaults to today, dinner).
  await page.getByRole('spinbutton', { name: 'Servings' }).fill('4');
  await page.getByRole('button', { name: 'Add to plan' }).click();
  await expect(page.getByText('Added to your plan.')).toBeVisible();

  // Stock some butter so the list subtracts it.
  await page.goto('/pantry');
  await page.getByLabel('Ingredient').fill('Butter');
  await page.getByLabel('Amount').fill('250');
  await page.getByRole('button', { name: 'Set stock' }).click();
  await expect(page.getByLabel('Quantity of Butter')).toHaveValue('250');

  // Cook it from the plan, then undo.
  await page.goto('/plan');
  const card = page.getByRole('article', { name: 'Dinner: Garlic noodles' });
  await card.getByRole('button', { name: 'Cooked' }).click();
  await expect(card.getByText('cooked', { exact: true })).toBeVisible();
  await page.goto('/pantry');
  await expect(page.getByLabel('Quantity of Butter')).toHaveValue('190');
  await page.goto('/plan');
  await page
    .getByRole('article', { name: 'Dinner: Garlic noodles' })
    .getByRole('button', { name: 'Undo cooked' })
    .click();
  await expect(
    page
      .getByRole('article', { name: 'Dinner: Garlic noodles' })
      .getByRole('button', { name: 'Cooked' }),
  ).toBeVisible();

  // Build the shopping list from the plan.
  await page.getByRole('button', { name: 'Shopping list for this week' }).click();
  await expect(page).toHaveURL(/\/lists\/[0-9a-f-]+$/);
  await expect(page.getByText('400 g')).toBeVisible();
  await expect(page.getByText('8 cloves')).toBeVisible();
  await expect(page.getByRole('complementary').getByText('Butter')).toBeVisible(); // covered by the pantry

  await page.getByRole('checkbox', { name: /Egg noodles/ }).check();
  await expect(page.getByText('1 of 2 in the trolley')).toBeVisible();
  await page.getByRole('button', { name: 'Done shopping' }).click();
  await expect(page.getByText(/1 item added to the pantry/)).toBeVisible();

  await page.goto('/pantry');
  await expect(page.getByLabel('Quantity of Egg noodles')).toHaveValue('400');

  // Sign out.
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect(errors).toEqual([]);
});

test('demo account and navigation @mobile', async ({ page }) => {
  const errors = watchConsole(page);
  await page.goto('/today');
  await expect(page).toHaveURL(/\/login\?next=%2Ftoday$/);
  await page.getByLabel('Email').fill('demo@forkcast.app');
  await page.getByLabel('Password').fill('forkcast-demo');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Hi, Maya' })).toBeVisible();

  const nav = page.getByRole('navigation', { name: /Main/ }).filter({ visible: true }).first();
  for (const [label, heading] of [
    ['Plan', 'Weekly plan'],
    ['Recipes', 'Recipes'],
    ['Pantry', 'Pantry'],
    ['Lists', 'Shopping lists'],
  ] as const) {
    await nav.getByRole('link', { name: label }).click();
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
  }
  await page.goto('/recipes?q=nasi');
  await page.getByRole('link', { name: /Nasi lemak/ }).click();
  await expect(page.getByRole('heading', { name: 'Nasi lemak' })).toBeVisible();
  await page.goto('/recipes/00000000-0000-4000-8000-000000000000');
  await expect(page.getByRole('heading', { name: 'Nothing cooking here' })).toBeVisible();
  expect(errors.filter((e) => !e.includes('404'))).toEqual([]);
});
