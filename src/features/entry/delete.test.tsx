// @vitest-environment happy-dom
import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { openApp, swipe } from '../../test/openApp';

const row = (name: string | RegExp) => screen.findByRole('button', { name });

it('deletes from the form, and undo brings the same entry back', async () => {
  const app = await openApp({ entries: [{ amount: 1400, note: 'Grab' }] });
  const [before] = await app.rows();
  await app.user.click(await row(/^Grab/));
  await app.tap('Delete');
  await app.sheetGone();
  await app.headline('RM 1,000.00');
  expect(await app.rows()).toEqual([]);
  // Kept with a delete mark, so the delete can be synced later.
  expect(await app.real.transactions.toArray()).toMatchObject([{ id: before!.id, deleted: 1 }]);
  await app.undo();
  await app.headline('RM 986.00');
  const [back] = await app.rows();
  expect(back).toEqual({ ...before, updatedAt: back!.updatedAt });
});

it('deletes with a long swipe to the left', async () => {
  const app = await openApp({ path: '/entries', entries: [{ note: 'Kopi' }, { note: 'Laksa' }] });
  swipe(await row(/^Kopi/), -330);
  await waitFor(() => expect(screen.queryByRole('button', { name: /^Kopi/ })).toBeNull());
  expect((await app.rows()).map((e) => e.note)).toEqual(['Laksa']);
  expect(screen.queryByRole('dialog')).toBeNull();
  await app.undo();
  await row(/^Kopi/);
});

it('shows Delete after a short swipe; nothing is deleted until it is tapped', async () => {
  const app = await openApp({ path: '/entries', entries: [{ note: 'Kopi' }] });
  swipe(await row(/^Kopi/), -90);
  const remove = await row('Delete');
  expect(await app.rows()).toHaveLength(1);
  await app.user.click(remove);
  await waitFor(async () => expect(await app.rows()).toEqual([]));
});

it('ignores a swipe to the right and a small wobble', async () => {
  const app = await openApp({ path: '/entries', entries: [{ note: 'Kopi' }] });
  swipe(await row(/^Kopi/), 200);
  swipe(await row(/^Kopi/), -6);
  expect(await app.rows()).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
});

it('undoes several deletes in any order', async () => {
  const app = await openApp({ path: '/entries', entries: [{ note: 'Kopi' }, { note: 'Laksa' }, { note: 'Roti' }] });
  for (const name of [/^Kopi/, /^Laksa/, /^Roti/]) {
    swipe(await row(name), -330);
    await waitFor(() => expect(screen.queryByRole('button', { name })).toBeNull());
  }
  const [first] = await screen.findAllByRole('button', { name: 'Undo' });
  await app.user.click(first!);
  await row(/^Kopi/);
  await app.undo();
  await row(/^Roti/);
  expect((await app.rows()).map((e) => e.note).sort()).toEqual(['Kopi', 'Roti']);
});
