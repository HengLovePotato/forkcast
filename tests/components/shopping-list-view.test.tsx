import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { type ListItemData, ShoppingListView } from '@/components/shopping-list-view';
import { mockFetch } from '../support/fetch-mock';
import { router } from '../support/components-setup';

const items: ListItemData[] = [
  {
    id: 'a',
    name: 'Banana',
    aisle: 'produce',
    quantity: 3,
    unit: 'pc',
    checked: false,
    source: 'generated',
    recipes: ['Pancakes'],
  },
  {
    id: 'b',
    name: 'Milk',
    aisle: 'dairy_eggs',
    quantity: 500,
    unit: 'ml',
    checked: true,
    source: 'generated',
    recipes: [],
  },
  {
    id: 'c',
    name: 'Kitchen paper',
    aisle: 'household',
    quantity: 1,
    unit: 'pack',
    checked: false,
    source: 'manual',
    recipes: [],
  },
];

describe('ShoppingListView', () => {
  it('groups items by aisle with amounts, recipes and progress', () => {
    render(<ShoppingListView listId="L1" items={items} readOnly={false} />);
    expect(screen.getByRole('heading', { name: 'Fruit & veg' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Household' })).toBeInTheDocument();
    expect(screen.getByText('for Pancakes')).toBeInTheDocument();
    expect(screen.getByText('added by you')).toBeInTheDocument();
    expect(screen.getByText('1 pack')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Items bought' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
  });

  it('ticks an item off optimistically and saves it', async () => {
    const api = mockFetch({ body: { item: {} } });
    render(<ShoppingListView listId="L1" items={items} readOnly={false} />);
    const box = screen.getByRole('checkbox', { name: /Banana/ });
    await userEvent.click(box);
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(api.call(0)).toEqual({
      url: '/api/v1/shopping-lists/L1/items/a',
      method: 'PATCH',
      body: { checked: true },
    });
  });

  it('adds a manual item', async () => {
    const api = mockFetch({ status: 201, body: { item: {} } });
    render(<ShoppingListView listId="L1" items={items} readOnly={false} />);
    await userEvent.type(screen.getByLabelText('Add an item'), 'Tea bags');
    await userEvent.type(screen.getByLabelText('Amount'), '2');
    await userEvent.selectOptions(screen.getByLabelText('Unit'), 'pack');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(router.refresh).toHaveBeenCalled());
    expect(api.call(0).body).toEqual({ name: 'Tea bags', quantity: 2, unit: 'pack' });
  });

  it('completes the list and reports what went into the pantry', async () => {
    mockFetch({ body: { restocked: 1, notRestocked: ['Fresh coriander'] } });
    render(<ShoppingListView listId="L1" items={items} readOnly={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Done shopping' }));
    expect(await screen.findByText(/1 item added to the pantry/)).toHaveTextContent(
      'Fresh coriander',
    );
  });

  it('is read-only once completed', () => {
    render(<ShoppingListView listId="L1" items={items} readOnly />);
    expect(screen.queryByRole('button', { name: 'Done shopping' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Add an item')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Banana/ })).toBeDisabled();
  });
});
