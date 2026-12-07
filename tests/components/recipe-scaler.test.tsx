import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { RecipeScaler, type ScalerLine } from '@/components/recipe-scaler';

const lines: ScalerLine[] = [
  { id: '1', name: 'Flour', aisle: 'pantry', quantity: 1.5, unit: 'cup', note: '' },
  { id: '2', name: 'Milk', aisle: 'dairy_eggs', quantity: 300, unit: 'ml', note: 'cold' },
  { id: '3', name: 'Eggs', aisle: 'dairy_eggs', quantity: 2, unit: 'pc', note: '' },
  { id: '4', name: 'Salt', aisle: 'spices', quantity: null, unit: 'pinch', note: '' },
];

const amounts = () => screen.getAllByTestId('amount').map((el) => el.textContent);

describe('RecipeScaler', () => {
  it('shows the recipe amounts at its own servings', () => {
    render(<RecipeScaler servings={4} lines={lines} />);
    expect(screen.getByText('4 servings')).toBeInTheDocument();
    expect(amounts()).toEqual(['1½ cups', '300 ml', '2', 'as needed']);
    expect(screen.getByText(/cold/)).toBeInTheDocument();
  });

  it('rescales when servings change and can reset', async () => {
    const user = userEvent.setup();
    render(<RecipeScaler servings={4} lines={lines} />);
    await user.click(screen.getByRole('button', { name: 'Fewer servings' }));
    await user.click(screen.getByRole('button', { name: 'Fewer servings' }));
    expect(screen.getByText('2 servings')).toBeInTheDocument();
    expect(amounts()).toEqual(['¾ cup', '150 ml', '1', 'as needed']);
    await user.click(screen.getByRole('button', { name: 'reset' }));
    expect(amounts()[0]).toBe('1½ cups');
  });

  it('starts from requested servings and never goes below one', async () => {
    const user = userEvent.setup();
    render(<RecipeScaler servings={4} initialServings={1} lines={lines} />);
    const group = screen.getByRole('group', { name: 'Servings' });
    await user.click(within(group).getByRole('button', { name: 'Fewer servings' }));
    expect(screen.getByText('1 serving')).toBeInTheDocument();
    expect(screen.getByText(/Scaled from 4/)).toBeInTheDocument();
  });
});
