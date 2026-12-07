/**
 * OpenAPI 3.1 description of /api/v1, built from the same zod schemas the routes
 * validate with. Served at /api/v1/openapi.json and exported to docs/openapi.yaml.
 */
import { z } from 'zod';
import { AISLES } from '@/domain/aisles';
import { MEAL_SLOTS, MEAL_STATUSES } from '@/domain/meal-status';
import { UNIT_CODES } from '@/domain/units';
import * as s from '@/lib/schemas';

const date = z.string().meta({ format: 'date', example: '2026-12-08' });
const dateTime = z.string().meta({ format: 'date-time' });
const id = z.string().meta({ format: 'uuid' });
const unit = z.enum(UNIT_CODES);
const aisle = z.enum(AISLES);

const RecipeLine = z
  .object({
    id,
    ingredientId: id,
    name: z.string(),
    aisle,
    isStaple: z.boolean(),
    quantity: z.number().nullable(),
    unit,
    note: z.string(),
    position: z.number().int(),
  })
  .meta({ id: 'RecipeLine' });

const PantryDeduction = z
  .object({ pantryItemId: id, ingredientId: id, quantity: z.number(), unit })
  .meta({ id: 'PantryDeduction' });

const ShoppingItem = z
  .object({
    id,
    listId: id,
    ingredientId: id.nullable(),
    name: z.string(),
    aisle,
    quantity: z.number().nullable(),
    unit,
    checked: z.boolean(),
    source: z.enum(['generated', 'manual']),
    recipes: z.array(z.string()),
    position: z.number().int(),
  })
  .meta({ id: 'ShoppingItem' });

// Response shapes, registered by id so they land in components.schemas.
z.object({
  id,
  email: z.string(),
  name: z.string(),
  householdSize: z.number().int(),
  weekStartsOn: z.union([z.literal(0), z.literal(1)]),
  timeZone: z.string(),
  createdAt: dateTime,
}).meta({ id: 'User' });

z.object({
  id,
  title: z.string(),
  description: z.string(),
  servings: z.number().int(),
  totalMinutes: z.number().int().nullable(),
  tags: z.array(z.string()),
  isFavorite: z.boolean(),
  ingredientCount: z.number().int(),
  updatedAt: dateTime,
}).meta({ id: 'RecipeSummary' });

z.object({
  id,
  title: z.string(),
  description: z.string(),
  servings: z.number().int(),
  prepMinutes: z.number().int().nullable(),
  cookMinutes: z.number().int().nullable(),
  instructions: z.string(),
  tags: z.array(z.string()),
  sourceUrl: z.string().nullable(),
  isFavorite: z.boolean(),
  createdAt: dateTime,
  updatedAt: dateTime,
  ingredients: z.array(RecipeLine),
}).meta({ id: 'Recipe' });

z.object({
  id,
  name: z.string(),
  aisle,
  isStaple: z.boolean(),
  recipeCount: z.number().int().optional(),
  inPantry: z.boolean().optional(),
}).meta({ id: 'Ingredient' });

z.object({
  id,
  date,
  slot: z.enum(MEAL_SLOTS),
  servings: z.number().int(),
  status: z.enum(MEAL_STATUSES),
  note: z.string(),
  recipe: z.object({
    id,
    title: z.string(),
    servings: z.number().int(),
    totalMinutes: z.number().int().nullable(),
  }),
  pantryDeductions: z.array(PantryDeduction),
  cookedAt: dateTime.nullable(),
}).meta({ id: 'Meal' });

z.object({
  id,
  ingredientId: id,
  name: z.string(),
  aisle,
  isStaple: z.boolean(),
  quantity: z.number(),
  unit,
  bestBefore: date.nullable(),
  updatedAt: dateTime,
}).meta({ id: 'PantryItem' });

z.object({
  id,
  name: z.string(),
  startDate: date,
  endDate: date,
  status: z.enum(['active', 'completed']),
  summary: z.object({
    mealCount: z.number().int(),
    coveredByPantry: z.array(z.object({ name: z.string(), quantity: z.number(), unit })),
    staplesSkipped: z.array(z.string()),
  }),
  completedAt: dateTime.nullable(),
  createdAt: dateTime,
  itemCount: z.number().int().optional(),
  checkedCount: z.number().int().optional(),
  items: z.array(ShoppingItem).optional(),
}).meta({ id: 'ShoppingList' });

z.object({
  error: z.object({
    code: z.enum([
      'BAD_REQUEST',
      'VALIDATION_FAILED',
      'UNAUTHENTICATED',
      'FORBIDDEN',
      'NOT_FOUND',
      'CONFLICT',
      'INVALID_TRANSITION',
      'RATE_LIMITED',
      'INTERNAL',
    ]),
    message: z.string(),
    details: z.unknown().optional(),
  }),
}).meta({ id: 'Error' });

/** Request schemas from lib/schemas.ts carry `.meta({ id })`, so importing them registers them too. */
void s;

function componentSchemas(): Record<string, unknown> {
  const { schemas } = z.toJSONSchema(z.globalRegistry, {
    io: 'input',
    unrepresentable: 'any',
    target: 'draft-2020-12',
    uri: (schemaId) => `#/components/schemas/${schemaId}`,
  }) as { schemas: Record<string, Record<string, unknown>> };
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(schemas).sort()) {
    const rest = { ...schemas[name]! };
    for (const key of ['$schema', '$id', 'id']) delete rest[key];
    out[name] = rest;
  }
  return out;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object) => ({ 'application/json': { schema } });
const body = (name: string) => ({ required: true, content: json(ref(name)) });
const ok = (description: string, schema?: object, status = '200') => ({
  [status]: schema ? { description, content: json(schema) } : { description },
});
const wrap = (key: string, name: string, list = false) => ({
  type: 'object',
  required: [key],
  properties: { [key]: list ? { type: 'array', items: ref(name) } : ref(name) },
});
/** Error responses by status; anything that validates input can also answer 400 for broken JSON. */
const errors = (...codes: number[]) =>
  Object.fromEntries(
    (codes.includes(422) ? [400, ...codes] : codes).map((c) => [
      String(c),
      { $ref: `#/components/responses/E${c}` },
    ]),
  );
const pathId = (name = 'id') => ({
  name,
  in: 'path',
  required: true,
  schema: { type: 'string', format: 'uuid' },
});
const q = (name: string, schema: object, required = false, description?: string) => ({
  name,
  in: 'query',
  required,
  schema,
  ...(description ? { description } : {}),
});

const authed = { security: [{ session: [] }] };
const open = { security: [] };

/** listRecipes, getRecipe, createMeal, setMealStatus … derived from method + path. */
function operationId(method: string, path: string): string {
  const special: Record<string, string> = {
    'post /auth/register': 'register',
    'post /auth/login': 'login',
    'post /auth/logout': 'logout',
    'get /auth/me': 'getCurrentUser',
    'patch /auth/me': 'updateProfile',
    'post /auth/password': 'changePassword',
    'post /meals/{id}/status': 'setMealStatus',
    'put /pantry': 'setPantryStock',
    'post /shopping-lists': 'generateShoppingList',
    'post /shopping-lists/{id}/complete': 'completeShoppingList',
    'post /shopping-lists/{id}/items': 'addShoppingItem',
    'patch /shopping-lists/{id}/items/{itemId}': 'updateShoppingItem',
    'delete /shopping-lists/{id}/items/{itemId}': 'deleteShoppingItem',
  };
  const key = `${method} ${path}`;
  if (special[key]) return special[key]!;
  const base = path.split('/')[1]!.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());
  const plural = base[0]!.toUpperCase() + base.slice(1);
  const single = plural.replace(/s$/, '').replace(/Pantry$/, 'PantryItem');
  const byId = path.endsWith('{id}');
  const verb =
    { get: byId ? 'get' : 'list', post: 'create', put: 'set', patch: 'update', delete: 'delete' }[
      method
    ] ?? method;
  return `${verb}${byId || method !== 'get' ? single : plural === 'Pantry' ? 'PantryItems' : plural}`;
}

function withOperationIds<T extends Record<string, Record<string, unknown>>>(paths: T): T {
  for (const [path, item] of Object.entries(paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (method !== 'parameters')
        (op as Record<string, unknown>).operationId = operationId(method, path);
    }
  }
  return paths;
}

export function buildOpenApi() {
  const schemas = componentSchemas();

  return {
    openapi: '3.1.0',
    info: {
      title: 'Forkcast API',
      version: '0.1.0',
      description:
        "REST API behind Forkcast: recipes, a weekly meal plan, pantry stock and shopping lists generated from the plan. All routes live under /api/v1 and use JSON. Authenticate with POST /auth/login; the session cookie `fc_session` (HttpOnly, SameSite=Lax) is then sent automatically. Writes from a browser must come from the same origin. Other users' resources answer 404.",
      license: { name: 'MIT', identifier: 'MIT' },
    },
    servers: [{ url: '/api/v1' }],
    tags: [
      { name: 'auth', description: 'Accounts and sessions' },
      { name: 'recipes', description: 'Recipes and their ingredient lines' },
      { name: 'ingredients', description: 'Per-user ingredient catalogue (aisles, staples)' },
      { name: 'meals', description: 'Meal plan entries and their lifecycle' },
      { name: 'pantry', description: 'What is in stock' },
      { name: 'shopping-lists', description: 'Lists generated from the plan' },
    ],
    paths: withOperationIds({
      '/auth/register': {
        post: {
          tags: ['auth'],
          summary: 'Create an account and sign in',
          ...open,
          requestBody: body('RegisterInput'),
          responses: {
            ...ok('Account created; session cookie set', wrap('user', 'User'), '201'),
            ...errors(409, 422, 429),
          },
        },
      },
      '/auth/login': {
        post: {
          tags: ['auth'],
          summary: 'Sign in',
          ...open,
          requestBody: body('LoginInput'),
          responses: {
            ...ok('Signed in; session cookie set', wrap('user', 'User')),
            ...errors(401, 422, 429),
          },
        },
      },
      '/auth/logout': {
        post: {
          tags: ['auth'],
          summary: 'Sign out and delete the session',
          ...open,
          responses: { ...ok('Signed out', undefined, '204'), ...errors(403) },
        },
      },
      '/auth/me': {
        get: {
          tags: ['auth'],
          summary: 'Current user',
          ...authed,
          responses: { ...ok('The user', wrap('user', 'User')), ...errors(401) },
        },
        patch: {
          tags: ['auth'],
          summary: 'Update name, household size, week start or time zone',
          ...authed,
          requestBody: body('UpdateProfileInput'),
          responses: { ...ok('Updated user', wrap('user', 'User')), ...errors(401, 422) },
        },
      },
      '/auth/password': {
        post: {
          tags: ['auth'],
          summary: 'Change password (signs out other sessions)',
          ...authed,
          requestBody: body('ChangePasswordInput'),
          responses: { ...ok('Changed', undefined, '204'), ...errors(401, 422) },
        },
      },
      '/recipes': {
        get: {
          tags: ['recipes'],
          summary: 'List recipes (favourites first)',
          ...authed,
          parameters: [
            q('q', { type: 'string' }, false, 'Search title and description'),
            q('tag', { type: 'string' }),
            q('favorite', { type: 'string', enum: ['true', 'false'] }),
          ],
          responses: {
            ...ok('Recipes', wrap('recipes', 'RecipeSummary', true)),
            ...errors(401, 422),
          },
        },
        post: {
          tags: ['recipes'],
          summary: 'Create a recipe',
          ...authed,
          requestBody: body('RecipeInput'),
          responses: { ...ok('Created', wrap('recipe', 'Recipe'), '201'), ...errors(401, 422) },
        },
      },
      '/recipes/{id}': {
        parameters: [pathId()],
        get: {
          tags: ['recipes'],
          summary: 'Get a recipe with ingredients',
          ...authed,
          responses: { ...ok('Recipe', wrap('recipe', 'Recipe')), ...errors(401, 404) },
        },
        patch: {
          tags: ['recipes'],
          summary: 'Update a recipe; `ingredients`, when sent, replaces the whole list',
          ...authed,
          requestBody: body('RecipePatch'),
          responses: { ...ok('Updated', wrap('recipe', 'Recipe')), ...errors(401, 404, 422) },
        },
        delete: {
          tags: ['recipes'],
          summary: 'Delete a recipe and the meals that use it',
          ...authed,
          responses: {
            ...ok('Deleted', { type: 'object', properties: { mealsRemoved: { type: 'integer' } } }),
            ...errors(401, 404),
          },
        },
      },
      '/ingredients': {
        get: {
          tags: ['ingredients'],
          summary: 'List known ingredients with usage',
          ...authed,
          parameters: [q('q', { type: 'string' })],
          responses: {
            ...ok('Ingredients', wrap('ingredients', 'Ingredient', true)),
            ...errors(401),
          },
        },
      },
      '/ingredients/{id}': {
        parameters: [pathId()],
        patch: {
          tags: ['ingredients'],
          summary: 'Rename, move to another aisle or mark as staple',
          ...authed,
          requestBody: body('IngredientPatch'),
          responses: {
            ...ok('Updated', wrap('ingredient', 'Ingredient')),
            ...errors(401, 404, 409, 422),
          },
        },
        delete: {
          tags: ['ingredients'],
          summary: 'Delete an ingredient no recipe uses',
          ...authed,
          responses: { ...ok('Deleted', undefined, '204'), ...errors(401, 404, 409) },
        },
      },
      '/meals': {
        get: {
          tags: ['meals'],
          summary: 'Meals between two dates (inclusive, at most 62 days)',
          ...authed,
          parameters: [
            q('from', { type: 'string', format: 'date' }, true),
            q('to', { type: 'string', format: 'date' }, true),
          ],
          responses: {
            ...ok('Meals in date and slot order', wrap('meals', 'Meal', true)),
            ...errors(401, 422),
          },
        },
        post: {
          tags: ['meals'],
          summary: 'Plan a meal',
          ...authed,
          requestBody: body('MealInput'),
          responses: { ...ok('Planned', wrap('meal', 'Meal'), '201'), ...errors(401, 404, 422) },
        },
      },
      '/meals/{id}': {
        parameters: [pathId()],
        get: {
          tags: ['meals'],
          summary: 'Get a meal',
          ...authed,
          responses: { ...ok('Meal', wrap('meal', 'Meal')), ...errors(401, 404) },
        },
        patch: {
          tags: ['meals'],
          summary: 'Move or edit a meal (servings are locked once cooked)',
          ...authed,
          requestBody: body('MealPatch'),
          responses: { ...ok('Updated', wrap('meal', 'Meal')), ...errors(401, 404, 409, 422) },
        },
        delete: {
          tags: ['meals'],
          summary: 'Remove a meal',
          ...authed,
          responses: { ...ok('Removed', undefined, '204'), ...errors(401, 404) },
        },
      },
      '/meals/{id}/status': {
        parameters: [pathId()],
        post: {
          tags: ['meals'],
          summary: 'Cook, skip or restore a meal',
          description:
            'planned → cooked deducts the scaled ingredients from compatible pantry stock; cooked → planned puts back exactly what was deducted. planned ↔ skipped only changes the status. Any other move answers 409 INVALID_TRANSITION.',
          ...authed,
          requestBody: body('MealTransitionInput'),
          responses: { ...ok('New state', wrap('meal', 'Meal')), ...errors(401, 404, 409, 422) },
        },
      },
      '/pantry': {
        get: {
          tags: ['pantry'],
          summary: 'Pantry stock by aisle',
          ...authed,
          responses: { ...ok('Items', wrap('items', 'PantryItem', true)), ...errors(401) },
        },
        put: {
          tags: ['pantry'],
          summary: 'Set the stock of an ingredient by name (create or replace)',
          ...authed,
          requestBody: body('PantryUpsertInput'),
          responses: { ...ok('Stock set', wrap('item', 'PantryItem')), ...errors(401, 422) },
        },
      },
      '/pantry/{id}': {
        parameters: [pathId()],
        patch: {
          tags: ['pantry'],
          summary: 'Change amount, unit or best-before date',
          ...authed,
          requestBody: body('PantryPatch'),
          responses: { ...ok('Updated', wrap('item', 'PantryItem')), ...errors(401, 404, 422) },
        },
        delete: {
          tags: ['pantry'],
          summary: 'Remove from the pantry',
          ...authed,
          responses: { ...ok('Removed', undefined, '204'), ...errors(401, 404) },
        },
      },
      '/shopping-lists': {
        get: {
          tags: ['shopping-lists'],
          summary: 'Lists with progress (active first)',
          ...authed,
          responses: { ...ok('Lists', wrap('lists', 'ShoppingList', true)), ...errors(401) },
        },
        post: {
          tags: ['shopping-lists'],
          summary: 'Generate a list from the planned meals in a date range',
          description:
            'Scales every still-planned meal, merges ingredients per unit dimension, subtracts pantry stock, skips staples, rounds up to buyable amounts and sorts by aisle.',
          ...authed,
          requestBody: body('ShoppingListInput'),
          responses: { ...ok('Created', wrap('list', 'ShoppingList'), '201'), ...errors(401, 422) },
        },
      },
      '/shopping-lists/{id}': {
        parameters: [pathId()],
        get: {
          tags: ['shopping-lists'],
          summary: 'A list with its items',
          ...authed,
          responses: { ...ok('List', wrap('list', 'ShoppingList')), ...errors(401, 404) },
        },
        delete: {
          tags: ['shopping-lists'],
          summary: 'Delete a list',
          ...authed,
          responses: { ...ok('Deleted', undefined, '204'), ...errors(401, 404) },
        },
      },
      '/shopping-lists/{id}/items': {
        parameters: [pathId()],
        post: {
          tags: ['shopping-lists'],
          summary: 'Add an item by hand',
          ...authed,
          requestBody: body('ShoppingItemInput'),
          responses: {
            ...ok('Added', wrap('item', 'ShoppingItem'), '201'),
            ...errors(401, 404, 409, 422),
          },
        },
      },
      '/shopping-lists/{id}/items/{itemId}': {
        parameters: [pathId(), pathId('itemId')],
        patch: {
          tags: ['shopping-lists'],
          summary: 'Tick off or edit an item',
          ...authed,
          requestBody: body('ShoppingItemPatch'),
          responses: {
            ...ok('Updated', wrap('item', 'ShoppingItem')),
            ...errors(401, 404, 409, 422),
          },
        },
        delete: {
          tags: ['shopping-lists'],
          summary: 'Remove an item',
          ...authed,
          responses: { ...ok('Removed', undefined, '204'), ...errors(401, 404, 409) },
        },
      },
      '/shopping-lists/{id}/complete': {
        parameters: [pathId()],
        post: {
          tags: ['shopping-lists'],
          summary: 'Finish shopping: add checked items to the pantry and lock the list',
          ...authed,
          responses: {
            ...ok('Completed', {
              type: 'object',
              properties: {
                list: ref('ShoppingList'),
                restocked: { type: 'integer' },
                notRestocked: { type: 'array', items: { type: 'string' } },
              },
            }),
            ...errors(401, 404, 409),
          },
        },
      },
    }),
    components: {
      securitySchemes: { session: { type: 'apiKey', in: 'cookie', name: 'fc_session' } },
      schemas,
      responses: {
        E400: { description: 'Malformed JSON', content: json(ref('Error')) },
        E401: { description: 'Not signed in or wrong credentials', content: json(ref('Error')) },
        E403: {
          description: 'Cross-site request blocked (Origin mismatch)',
          content: json(ref('Error')),
        },
        E404: { description: 'Not found (or not yours)', content: json(ref('Error')) },
        E409: { description: 'Conflict with the current state', content: json(ref('Error')) },
        E422: {
          description: 'Validation failed; `details.fieldErrors` lists problems per field',
          content: json(ref('Error')),
        },
        E429: { description: 'Too many attempts; see Retry-After', content: json(ref('Error')) },
      },
    },
  };
}
