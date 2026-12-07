import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MealCard, type MealCardData } from '@/components/meal-card';
import { mockFetch } from '../support/fetch-mock';
import { router } from '../support/components-setup';

const meal = (over: Partial<MealCardData> = {}): MealCardData => ({
  id: 'm1',
  slot: 'dinner',
  servings: 3,
  status: 'planned',
  note: 'extra chilli',
  recipe: { id: 'r1', title: 'Red lentil dal', totalMinutes: 40 },
  ...over,
});

describe('MealCard', () => {
  it('shows the meal and links to the recipe at the planned servings', () => {
    render(<MealCard meal={meal()} />);
    expect(screen.getByText('Dinner')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Red lentil dal' })).toHaveAttribute(
      'href',
      '/recipes/r1?servings=3',
    );
    expect(screen.getByText('3 servings · 40 min')).toBeInTheDocument();
    expect(screen.getByText('extra chilli')).toBeInTheDocument();
  });

  it('marks a planned meal as cooked through the API and refreshes', async () => {
    const api = mockFetch({ body: { meal: {} } });
    render(<MealCard meal={meal()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Cooked' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(api.call(0)).toEqual({
      url: '/api/v1/meals/m1/status',
      method: 'POST',
      body: { to: 'cooked' },
    });
  });

  it('offers undo for cooked meals and restore for skipped ones', () => {
    const { rerender } = render(<MealCard meal={meal({ status: 'cooked' })} />);
    expect(screen.getByText('cooked')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo cooked' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument();
    rerender(<MealCard meal={meal({ status: 'skipped' })} />);
    expect(screen.getByRole('button', { name: 'Restore' })).toBeInTheDocument();
  });

  it('shows the API error when a change is refused', async () => {
    mockFetch({
      status: 409,
      body: {
        error: { code: 'INVALID_TRANSITION', message: "A cooked meal can't be marked as skipped." },
      },
    });
    render(<MealCard meal={meal()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
    expect(
      await screen.findByText("A cooked meal can't be marked as skipped."),
    ).toBeInTheDocument();
    expect(router.refresh).not.toHaveBeenCalled();
  });

  it('removes a meal', async () => {
    const api = mockFetch({ status: 204 });
    render(<MealCard meal={meal()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Remove Red lentil dal' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(api.call(0)).toMatchObject({ url: '/api/v1/meals/m1', method: 'DELETE' });
  });
});
