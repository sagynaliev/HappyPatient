import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminTimePage from './AdminTimePage';
import { DemoTimeBadge } from '../components/DemoTimeBadge';
import { updateAppClock } from '../lib/appClock';
const NativeDate = Date;
const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', async original => ({ ...await original<typeof import('../lib/api')>(), api: mocks.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'MANAGER' } }) }));
const initial = () => ({ now: new NativeDate().toISOString(), realNow: new NativeDate().toISOString(), offsetMinutes: 0, offsetMs: 0, enabled: true });
beforeEach(() => { mocks.api.mockReset(); mocks.api.mockResolvedValue(initial()); });
afterEach(() => { cleanup(); updateAppClock({ offsetMs: 0 }); globalThis.Date = NativeDate; });
const page = () => render(<MemoryRouter><AdminTimePage /><DemoTimeBadge /></MemoryRouter>);
describe('Manager time controls', () => {
  it('moves time, displays contextual feedback and the shared badge, then resets', async () => {
    mocks.api.mockImplementation(async (_path, options) => {
      if (!options) return initial();
      const { offsetMinutes } = JSON.parse(options.body);
      return { ...initial(), now: new NativeDate(NativeDate.now() + offsetMinutes * 60_000).toISOString(), offsetMinutes, offsetMs: offsetMinutes * 60_000, released: 0, reminders: 0, warnings: [] };
    });
    page(); await waitFor(() => expect(screen.getByRole('button', { name: /\+10 min/ })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /\+10 min/ }));
    expect(await screen.findByText(/Time moved \+10 min/)).toBeInTheDocument();
    expect(mocks.api).toHaveBeenCalledWith('/manager/time', expect.objectContaining({ body: JSON.stringify({ offsetMinutes: 10 }) }));
    expect(screen.getByRole('link', { name: 'Change' })).toHaveAttribute('href', '/manager/dashboard?tab=time');
    fireEvent.click(screen.getByRole('button', { name: /Reset to real time/ }));
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Change' })).toBeNull());
    expect(mocks.api).toHaveBeenLastCalledWith('/manager/time', expect.objectContaining({ body: JSON.stringify({ offsetMinutes: 0 }) }));
  });
  it('sends an exact local time as an ISO instant in UTC+5', async () => {
    page(); const input = await screen.findByLabelText('Date and time');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Set time' })).not.toBeDisabled());
    fireEvent.change(input, { target: { value: '2026-12-09T10:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Set time' }));
    expect(mocks.api).toHaveBeenCalledWith('/manager/time', expect.objectContaining({ body: JSON.stringify({ at: '2026-12-09T05:00:00.000Z' }) }));
  });
  it('disables all write controls when the feature is off', async () => {
    mocks.api.mockResolvedValue({ ...initial(), enabled: false }); page();
    expect(await screen.findByRole('alert')).toHaveTextContent('TIME_CONTROL=off');
    expect(screen.getByRole('button', { name: /\+10 min/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Set time' })).toBeDisabled();
    expect(screen.getByRole('button', { name: /Reset to real time/ })).toBeDisabled();
  });
  it('shows a failed request and lets the Manager retry', async () => {
    mocks.api.mockResolvedValueOnce(initial()).mockRejectedValueOnce(new Error('Connection lost'));
    page(); await waitFor(() => expect(screen.getByRole('button', { name: /\+10 min/ })).not.toBeDisabled());
    fireEvent.click(screen.getByRole('button', { name: /\+10 min/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Connection lost');
    expect(screen.getByRole('button', { name: /\+10 min/ })).not.toBeDisabled();
  });
});
