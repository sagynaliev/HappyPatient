import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AdminUsersPage from './AdminUsersPage';

const mocks = vi.hoisted(() => ({ api: vi.fn() }));
vi.mock('../lib/api', () => ({ api: mocks.api }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

it('labels internal walk-in email placeholders and stacks doctor specialty with verification', async () => {
  mocks.api.mockResolvedValue({ users: [
    { id: 'walk-in-1', firstName: 'Synthetic', lastName: 'Walk-in', email: 'walkin-token@local.happypatient', phone: null, role: 'PATIENT', maskedIin: null },
    { id: 'doctor-1', firstName: 'Synthetic', lastName: 'Doctor', email: 'doctor@example.test', phone: '+77000000000', role: 'DOCTOR', maskedIin: null, doctor: { verificationStatus: 'APPROVED', category: { name: 'Cardiology' }, city: 'Almaty', clinicName: 'Central Clinic', streetAddress: '18 Abay Avenue', office: 'Room 204' } },
  ] });
  render(<MemoryRouter><AdminUsersPage /></MemoryRouter>);

  expect(await screen.findByText('No email provided')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'walkin-token@local.happypatient' })).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'doctor@example.test' })).toHaveAttribute('href', 'mailto:doctor@example.test');
  const specialty = screen.getByText('Cardiology').closest('.ad-directory-specialty');
  expect(specialty).toHaveTextContent('Approved');
  expect(specialty?.children).toHaveLength(2);
});
