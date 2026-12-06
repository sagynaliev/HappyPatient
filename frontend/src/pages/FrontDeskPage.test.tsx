import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FrontDeskPage from './FrontDeskPage';
import { authApi } from '../lib/api';

const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return { ...actual, api: mocks.api };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

it('searches and applies the active specialty filter', async () => {
  const visit = {
    id: 'visit-1',
    startAt: '2099-05-10T09:00:00.000Z',
    endAt: '2099-05-10T09:30:00.000Z',
    status: 'BOOKED' as const,
    reference: 'HP-TEST-1',
    patient: { id: 'patient-1', name: 'Synthetic Patient', email: 'patient@example.test', phone: null },
    doctor: { name: 'Dr. Heart', specialty: 'Cardiology', office: 'Central Clinic' },
  };
  mocks.api.mockResolvedValue({ categories: [{ name: 'Cardiology' }, { name: 'Dermatology' }] });
  vi.spyOn(authApi, 'frontDeskAppointments').mockResolvedValue({ appointments: [visit] });
  render(<MemoryRouter><FrontDeskPage /></MemoryRouter>);

  expect(await screen.findByText('Synthetic Patient')).toBeInTheDocument();
  const specialty = screen.getByRole('combobox', { name: 'Specialty' });
  fireEvent.focus(specialty);
  fireEvent.click(await screen.findByRole('option', { name: /Cardiology/ }));
  expect(screen.getByText('Synthetic Patient')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Specialty' })).toHaveValue('Cardiology');
  await waitFor(() => expect(mocks.api).toHaveBeenCalledWith('/categories'));
});

it('shows and retries specialty-list failures without hiding current visits', async () => {
  mocks.api.mockRejectedValueOnce(new Error('Service unavailable')).mockResolvedValueOnce({ categories: [{ name: 'Cardiology' }] });
  vi.spyOn(authApi, 'frontDeskAppointments').mockResolvedValue({ appointments: [] });
  render(<MemoryRouter><FrontDeskPage /></MemoryRouter>);

  expect(await screen.findByRole('alert')).toHaveTextContent('full specialty list is unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(mocks.api).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
