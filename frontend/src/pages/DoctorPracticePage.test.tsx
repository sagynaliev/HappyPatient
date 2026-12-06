import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorPracticePage from './DoctorPracticePage';
import { authApi, doctorDirectoryApi } from '../lib/api';

const profile = {
  id: 'd1',
  office: null,
  city: null,
  clinicName: null,
  streetAddress: null,
  officeNumber: null,
  locationId: null,
  category: { name: 'Cardiology' },
};
const offices = [
  { id: 'office1', name: 'Room 204', floorId: 'floor1', floor: 'Floor 2', clinicId: 'clinic1', clinic: 'Central Clinic', cityId: 'city1', city: 'Almaty' },
  { id: 'office2', name: 'Room 105', floorId: 'floor2', floor: 'Floor 1', clinicId: 'clinic2', clinic: 'North Clinic', cityId: 'city2', city: 'Astana' },
];
const existingProfile = {
  ...profile,
  locationId: 'office1',
  city: 'Almaty',
  clinicName: 'Central Clinic',
  streetAddress: '18 Abay Avenue',
  officeNumber: 'Room 204',
};
const customProfile = {
  ...profile,
  city: 'Astana',
  streetAddress: '10 Test Street with a deliberately long address that should wrap without clipping',
  officeNumber: 'Suite 5',
};

beforeEach(() => {
  vi.spyOn(authApi, 'doctorProfile').mockResolvedValue({ doctor: profile });
  vi.spyOn(authApi, 'doctorOffices').mockResolvedValue({ offices });
  vi.spyOn(doctorDirectoryApi, 'cities').mockResolvedValue({ cities: ['Almaty', 'Astana'] });
  vi.spyOn(authApi, 'updateLocation').mockResolvedValue({ doctor: { ...profile, city: 'Astana', streetAddress: '10 Test Street' } });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function choose(label: string, option: string | RegExp) {
  fireEvent.focus(screen.getByRole('combobox', { name: label }));
  fireEvent.click(await screen.findByRole('option', { name: option }));
}

async function openEmptyAddressEditor() {
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: 'Add practice address' }));
  const heading = await screen.findByRole('heading', { name: 'Change practice address' });
  await waitFor(() => expect(heading).toHaveFocus());
}

it('shows an empty state first, then offers the dependent existing-address hierarchy', async () => {
  const onAddressUpdated = vi.fn();
  render(<MemoryRouter><DoctorPracticePage onAddressUpdated={onAddressUpdated} /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Practice address not set' })).toBeInTheDocument();
  await openEmptyAddressEditor();
  await choose('City', 'Almaty');
  await choose('Clinic', 'Central Clinic');
  await choose('Floor', 'Floor 2');
  await choose('Office', /Room 204/);

  expect(screen.getByText('Almaty · Floor 2 · Room 204')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'office1',
    city: null,
    clinicName: null,
    streetAddress: null,
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
  expect(onAddressUpdated).toHaveBeenCalledWith(expect.objectContaining({ city: 'Astana', streetAddress: '10 Test Street' }));
  expect(screen.getByRole('button', { name: 'Change address' })).toHaveFocus();
});

it('shows a saved hierarchical address before editing and Cancel restores it without saving', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Current practice address' })).toBeInTheDocument();
  expect(screen.getByText('Almaty')).toBeInTheDocument();
  expect(screen.getByText('Central Clinic')).toBeInTheDocument();
  expect(screen.getByText('Floor 2')).toBeInTheDocument();
  expect(screen.getByText('Room 204')).toBeInTheDocument();
  expect(screen.getByText('18 Abay Avenue')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  const editorHeading = await screen.findByRole('heading', { name: 'Change practice address' });
  await waitFor(() => expect(editorHeading).toHaveFocus());
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Central Clinic');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('Floor 2');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('Room 204');
  await choose('City', 'Almaty');
  await choose('City', 'Astana');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('');

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Change address' })).toHaveFocus());
  expect(screen.getByText('Central Clinic')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(authApi.updateLocation).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('Room 204');
});

it('shows a saved custom/private address with its actual fields and prefills custom mode', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: customProfile });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  expect(await screen.findByRole('heading', { name: 'Current practice address' })).toBeInTheDocument();
  expect(screen.getByText('Astana')).toBeInTheDocument();
  expect(screen.getByText('Private practice')).toBeInTheDocument();
  expect(screen.getByText(customProfile.streetAddress)).toBeInTheDocument();
  expect(screen.getByText('Suite 5')).toBeInTheDocument();
  expect(screen.queryByText('Floor')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  expect(screen.getByRole('button', { name: /Add my practice address/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Astana');
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue(customProfile.streetAddress);
  expect(screen.getByRole('textbox', { name: /Office \/ room/ })).toHaveValue('Suite 5');
});

it('preserves selected values and displays a save error in the editor', async () => {
  vi.mocked(authApi.updateLocation).mockRejectedValueOnce(new Error('Location could not be saved.'));
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await openEmptyAddressEditor();
  await choose('City', 'Almaty');
  await choose('Clinic', 'Central Clinic');
  await choose('Floor', 'Floor 2');
  await choose('Office', /Room 204/);
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Location could not be saved.');
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('Room 204');
});

it('supports a custom supported-city address and returns to a success card', async () => {
  const onAddressUpdated = vi.fn();
  render(<MemoryRouter><DoctorPracticePage onAddressUpdated={onAddressUpdated} /></MemoryRouter>);
  await openEmptyAddressEditor();
  fireEvent.click(screen.getByRole('button', { name: /Add my practice address/ }));
  await choose('City', 'Astana');
  fireEvent.change(screen.getByRole('textbox', { name: /Street address/ }), { target: { value: '10 Test Street' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));

  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: null,
    city: 'Astana',
    clinicName: null,
    streetAddress: '10 Test Street',
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
  expect(screen.getByText('Address saved').closest('.action-feedback')?.querySelectorAll('svg')).toHaveLength(1);
  expect(onAddressUpdated).toHaveBeenCalledWith(expect.objectContaining({ city: 'Astana', streetAddress: '10 Test Street' }));
  expect(screen.getByText('10 Test Street')).toBeInTheDocument();
});
