import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { DataTable, type Column } from '../../src/components/admin/DataTable.tsx';
import { ErrorBoundary } from '../../src/components/common/ErrorBoundary.tsx';
import { AnimatedMoney } from '../../src/components/common/Money.tsx';
import { PocketCard } from '../../src/components/pockets/PocketCard.tsx';
import { bpsToInput, optionalWholeField, paiseToInput, percentField, rupeeField, wholeField } from '../../src/lib/forms.ts';
import { goal } from './api.ts';

describe('pocket card', () => {
  it('shows the name, savings, target and progress, and links to the pocket', () => {
    render(<PocketCard goal={goal()} />, { wrapper: MemoryRouter });
    const card = screen.getByRole('link');
    expect(card).toHaveAttribute('href', `/pockets/${goal().id}`);
    expect(card).toHaveTextContent('PS5');
    expect(card).toHaveTextContent('₹5,000');
    expect(card).toHaveTextContent('of ₹50,000');
    expect(within(card).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '10');
  });

  it('never claims 100% before the goal is really full', () => {
    render(<PocketCard goal={goal({ savedPaise: 4_999_999 })} />, { wrapper: MemoryRouter });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '99');
  });
});

describe('amounts', () => {
  it('gives screen readers the new amount at once while the figure is still counting', () => {
    const { rerender, container } = render(<AnimatedMoney paise={1_000_000} />);
    rerender(<AnimatedMoney paise={1_050_050} />);
    expect(container.querySelector('.sr-only')).toHaveTextContent('₹10,500.50');
  });

  it('reads typed rupees as whole paise and rejects anything unclear', () => {
    expect(rupeeField.parse('1,500')).toBe(150_000);
    expect(rupeeField.parse('0.29')).toBe(29);
    for (const bad of ['', '0', '-5', '1.234', '1e3', 'ten']) expect(rupeeField.safeParse(bad).success, bad).toBe(false);
    expect(paiseToInput(9_950)).toBe('99.50');
  });

  it('reads percentages and counts for the admin forms', () => {
    expect(percentField.parse('2.5')).toBe(250);
    expect(percentField.parse('5%')).toBe(500);
    expect(percentField.safeParse('five').success).toBe(false);
    expect(bpsToInput(250)).toBe('2.5');
    expect(wholeField.parse('1,000')).toBe(1000);
    expect(wholeField.safeParse('1.5').success).toBe(false);
    expect(optionalWholeField.parse('')).toBeNull();
  });
});

describe('admin table', () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), name: `Person ${i + 1}` }));
  const columns: Column<(typeof rows)[number]>[] = [{ header: 'Name', cell: (r) => r.name }];

  it('pages through rows and returns to the first page when searching', async () => {
    const user = userEvent.setup();
    render(<DataTable caption="People" noun="person" rows={rows} columns={columns} rowKey={(r) => r.id} searchText={(r) => r.name} />);
    expect(screen.getByText('Person 1')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Person 30')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await user.type(screen.getByRole('searchbox'), 'person 7');
    expect(await screen.findByText('Person 7')).toBeVisible();
    await user.clear(screen.getByRole('searchbox'));
    await user.type(screen.getByRole('searchbox'), 'nobody');
    expect(await screen.findByText(/Nothing matches/)).toBeVisible();
  });
});

describe('error boundary', () => {
  it('offers a way out instead of a blank page', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Broken = () => {
      throw new Error('broken screen');
    };
    render(<ErrorBoundary><Broken /></ErrorBoundary>);
    expect(screen.getByRole('alert')).toHaveTextContent('This screen stopped working');
    expect(screen.getByRole('button', { name: 'Reload DreamPocket' })).toBeEnabled();
    quiet.mockRestore();
  });
});
