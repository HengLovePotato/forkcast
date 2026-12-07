import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmButton } from '@/components/confirm-button';
import { Progress } from '@/components/ui';

describe('ConfirmButton', () => {
  it('asks before acting and can be cancelled', async () => {
    const onConfirm = vi.fn();
    render(<ConfirmButton label="Delete" question="Really?" onConfirm={onConfirm} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Really?')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

describe('Progress', () => {
  it('exposes its value to assistive tech and handles empty totals', () => {
    const { rerender } = render(<Progress value={3} max={4} label="Done" />);
    expect(screen.getByRole('progressbar', { name: 'Done' })).toHaveAttribute('aria-valuenow', '3');
    rerender(<Progress value={0} max={0} label="Done" />);
    expect(screen.getByRole('progressbar', { name: 'Done' })).toHaveAttribute('aria-valuemax', '0');
  });
});
