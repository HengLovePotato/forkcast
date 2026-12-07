import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RecipeForm } from '@/components/recipe-form';
import { mockFetch } from '../support/fetch-mock';
import { router } from '../support/components-setup';

describe('RecipeForm', () => {
  it('requires a title and at least one ingredient', async () => {
    const api = mockFetch();
    render(<RecipeForm ingredientNames={[]} />);
    await userEvent.click(screen.getByRole('button', { name: 'Create recipe' }));
    expect(await screen.findByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Add at least one ingredient')).toBeInTheDocument();
    expect(api.fn).not.toHaveBeenCalled();
  });

  it('adds, reorders and removes ingredient rows, then creates the recipe', async () => {
    const api = mockFetch({ status: 201, body: { recipe: { id: 'new-id' } } });
    const user = userEvent.setup();
    render(<RecipeForm ingredientNames={['Onion']} />);
    expect(screen.getAllByPlaceholderText('Ingredient')).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Remove ingredient 3' }));
    expect(screen.getAllByPlaceholderText('Ingredient')).toHaveLength(2);

    await user.type(screen.getByLabelText('Title'), 'Quick dal');
    await user.clear(screen.getByLabelText('Servings'));
    await user.type(screen.getByLabelText('Servings'), '3');
    await user.type(screen.getByLabelText('Tags (comma separated)'), 'Dinner, vegan');
    await user.type(screen.getByLabelText('Ingredient 1'), 'Onion');
    await user.type(screen.getByLabelText('Amount for ingredient 1'), '1');
    await user.selectOptions(screen.getByLabelText('Unit for ingredient 1'), 'pc');
    await user.type(screen.getByLabelText('Ingredient 2'), 'Red lentils');
    await user.type(screen.getByLabelText('Amount for ingredient 2'), '200');
    await user.click(screen.getByRole('button', { name: 'Move ingredient 2 up' }));
    await user.click(screen.getByRole('button', { name: 'Create recipe' }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith('/recipes/new-id'));
    const { url, method, body } = api.call(0);
    expect([url, method]).toEqual(['/api/v1/recipes', 'POST']);
    expect(body).toMatchObject({
      title: 'Quick dal',
      servings: 3,
      tags: ['dinner', 'vegan'],
      ingredients: [
        { name: 'Red lentils', quantity: 200, unit: 'g', note: '' },
        { name: 'Onion', quantity: 1, unit: 'pc', note: '' },
      ],
    });
  });

  it('patches an existing recipe', async () => {
    const api = mockFetch({ body: { recipe: { id: 'r1' } } });
    render(
      <RecipeForm
        ingredientNames={[]}
        initial={{
          id: 'r1',
          title: 'Dal',
          description: '',
          servings: 4,
          prepMinutes: null,
          cookMinutes: 30,
          instructions: '',
          tags: [],
          sourceUrl: null,
          ingredients: [{ name: 'Lentils', quantity: null, unit: 'g', note: '' }],
        }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.fn).toHaveBeenCalled());
    expect(api.call(0)).toMatchObject({ url: '/api/v1/recipes/r1', method: 'PATCH' });
    expect(api.call(0).body.ingredients).toEqual([
      { name: 'Lentils', quantity: null, unit: 'g', note: '' },
    ]);
  });
});
