import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminAppointmentsPage from './AdminAppointmentsPage';
import { authApi } from '../lib/api';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('shows aligned appointment filters and applies the searchable doctor filter', async () => {
  vi.spyOn(authApi, 'adminDoctors').mockResolvedValue({ doctors: [{ id: 'doctor-1', name: 'Dr. Synthetic One', email: 'doctor@example.test', specialty: 'Cardiology', office: null, status: 'APPROVED', createdAt: '2026-01-01T00:00:00Z', scheduleSlots: [] }] });
  const appointments = vi.spyOn(authApi, 'adminAppointments').mockResolvedValue({ appointments: [{
    id: 'visit-1', patient: 'Synthetic Patient', doctor: 'Dr. Synthetic One', specialty: 'Cardiology',
    date: '2099-05-10T09:00:00.000Z', status: 'Booked', reference: 'HP-TEST-1',
  }] });
  render(<MemoryRouter><AdminAppointmentsPage /></MemoryRouter>);

  expect(await screen.findByText('Synthetic Patient')).toBeInTheDocument();
  expect(screen.getByText('Search appointments')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Status' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Date range' })).toBeInTheDocument();
  expect(screen.getByText('Booking ref: HP-TEST-1')).toBeInTheDocument();
  const doctor = screen.getByRole('combobox', { name: 'Doctor' });
  fireEvent.focus(doctor);
  fireEvent.click(await screen.findByRole('option', { name: 'Dr. Synthetic One' }));
  await waitFor(() => expect(appointments).toHaveBeenLastCalledWith('doctorId=doctor-1'));
});

it('shows a contextual retry when the doctor-filter list fails', async () => {
  const loadDoctors = vi.spyOn(authApi, 'adminDoctors')
    .mockRejectedValueOnce(new Error('Service unavailable'))
    .mockResolvedValueOnce({ doctors: [{ id: 'doctor-1', name: 'Dr. Synthetic One', email: 'doctor@example.test', specialty: 'Cardiology', office: null, status: 'APPROVED', createdAt: '2026-01-01T00:00:00Z', scheduleSlots: [] }] });
  vi.spyOn(authApi, 'adminAppointments').mockResolvedValue({ appointments: [] });
  render(<MemoryRouter><AdminAppointmentsPage /></MemoryRouter>);

  expect(await screen.findByRole('alert')).toHaveTextContent('Doctor filter unavailable.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() => expect(loadDoctors).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
