import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildOpenApi } from '@/server/openapi';

const API_DIR = join(process.cwd(), 'src/app/api/v1');
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return routeFiles(full);
    return name === 'route.ts' ? [full] : [];
  });
}

/** "src/app/api/v1/meals/[id]/status/route.ts" → { path: "/meals/{id}/status", methods: ["post"] } */
function implemented() {
  return routeFiles(API_DIR)
    .map((file) => {
      const path = `/${relative(API_DIR, file).split(sep).slice(0, -1).join('/')}`.replace(
        /\[(\w+)\]/g,
        '{$1}',
      );
      const source = readFileSync(file, 'utf8');
      const methods = METHODS.filter((m) =>
        new RegExp(`export (const|async function|function) ${m}\\b`).test(source),
      );
      return { path, methods: methods.map((m) => m.toLowerCase()).sort() };
    })
    .filter((r) => r.path !== '/openapi.json');
}

describe('OpenAPI document', () => {
  const doc = buildOpenApi();

  it('documents exactly the routes and methods that exist', () => {
    const documented = Object.entries(doc.paths)
      .map(([path, item]) => ({
        path,
        methods: Object.keys(item)
          .filter((k) => k !== 'parameters')
          .sort(),
      }))
      .sort((a, b) => a.path.localeCompare(b.path));
    expect(documented).toEqual(implemented().sort((a, b) => a.path.localeCompare(b.path)));
  });

  it('resolves every $ref', () => {
    const text = JSON.stringify(doc);
    const refs = [...text.matchAll(/"\$ref":"#\/components\/(schemas|responses)\/(\w+)"/g)];
    expect(refs.length).toBeGreaterThan(20);
    for (const [, kind, name] of refs) {
      expect(doc.components[kind as 'schemas' | 'responses'], `${kind}/${name}`).toHaveProperty(
        name!,
      );
    }
  });

  it('describes request bodies from the validation schemas', () => {
    const recipe = doc.components.schemas.RecipeInput as { required: string[] };
    expect(recipe.required).toEqual(expect.arrayContaining(['title', 'servings', 'ingredients']));
  });
});
