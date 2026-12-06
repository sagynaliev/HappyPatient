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
  { id: 'office3', name: 'Room 205', floorId: 'floor1', floor: 'Floor 2', clinicId: 'clinic1', clinic: 'Central Clinic', cityId: 'city1', city: 'Almaty' },
  { id: 'office4', name: 'Room 105', floorId: 'floor3', floor: 'Floor 1', clinicId: 'clinic1', clinic: 'Central Clinic', cityId: 'city1', city: 'Almaty' },
  { id: 'office5', name: 'Room 204', floorId: 'floor4', floor: 'Floor 2', clinicId: 'clinic3', clinic: 'Central Clinic', cityId: 'city3', city: 'Kokshetau' },
  { id: 'dammed104', name: '104', floorId: 'dammedFloor', floor: 'Ground floor', clinicId: 'dammedClinic', clinic: 'Dammed', cityId: 'city1', city: 'Almaty' },
  { id: 'dammed105', name: '105', floorId: 'dammedFloor', floor: 'Ground floor', clinicId: 'dammedClinic', clinic: 'Dammed', cityId: 'city1', city: 'Almaty' },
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
const legacyTextProfile = {
  ...profile,
  city: 'Almaty',
  clinicName: 'Dammed',
  office: '104',
  officeNumber: '104',
};
const inactiveProfile = {
  ...profile,
  locationId: 'inactive-office',
  city: 'Almaty',
  clinicName: 'Closed Clinic',
  office: '104',
  officeNumber: '104',
};

beforeEach(() => {
  vi.spyOn(authApi, 'doctorProfile').mockResolvedValue({ doctor: profile });
  vi.spyOn(authApi, 'doctorOffices').mockResolvedValue({ offices });
  vi.spyOn(doctorDirectoryApi, 'cities').mockResolvedValue({ cities: ['Almaty', 'Astana', 'Kokshetau'] });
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
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('18 Abay Avenue');
  await choose('City', 'Almaty');
  await choose('City', 'Astana');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('');
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('');
  expect(screen.getByText('18 Abay Avenue')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Change address' })).toHaveFocus());
  expect(screen.getByText('Central Clinic')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(authApi.updateLocation).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('Room 204');
});

it('matches a text-only legacy address to one unique active office and changes only its office', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: legacyTextProfile });
  vi.mocked(authApi.updateLocation).mockResolvedValue({ doctor: {
    ...legacyTextProfile,
    locationId: 'dammed105',
    office: '105',
    officeNumber: '105',
  } });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: 'Current practice address' })).toBeInTheDocument();
  expect(screen.getByText('Ground floor')).toBeInTheDocument();
  expect(screen.getByText('Dammed')).toBeInTheDocument();
  expect(screen.getByText('104')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  expect(await screen.findByRole('heading', { name: 'Current saved address' })).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Dammed');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('Ground floor');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('104');

  await choose('Office', /^105/);
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Dammed');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('Ground floor');
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'dammed105',
    city: null,
    clinicName: null,
    streetAddress: null,
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
});

it('preserves a legacy address summary and known fields when its location is inactive', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: inactiveProfile });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  expect(await screen.findByText(/not currently linked to one unique active directory address/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));

  expect(screen.getByRole('heading', { name: 'Current saved address' })).toBeInTheDocument();
  expect(screen.getByText('Closed Clinic')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Closed Clinic (saved; not uniquely available)');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('104 (saved; choose an active office)');
  expect(screen.getByRole('button', { name: 'Save practice address' })).toBeDisabled();
  expect(authApi.updateLocation).not.toHaveBeenCalled();
});

it('changes only the floor, keeps city and clinic, and requires a valid office there', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('Floor', 'Floor 1');
  expect(screen.getByRole('combobox', { name: 'City' })).toHaveValue('Almaty');
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Central Clinic');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('');
  await choose('Office', /^Room 105/);
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('18 Abay Avenue');
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'office4',
    city: null,
    clinicName: null,
    streetAddress: '18 Abay Avenue',
    officeNumber: null,
  }));
});

it('clears the previous street when the city changes and shows the returned address', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  vi.mocked(authApi.updateLocation).mockResolvedValue({ doctor: {
    ...existingProfile,
    locationId: 'office5',
    city: 'Kokshetau',
    streetAddress: null,
  } });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('City', 'Kokshetau');

  expect(screen.getByRole('heading', { name: 'Current saved address' })).toBeInTheDocument();
  expect(screen.getByText('Almaty')).toBeInTheDocument();
  expect(screen.getByRole('combobox', { name: 'Clinic' })).toHaveValue('Central Clinic');
  expect(screen.getByRole('combobox', { name: 'Floor' })).toHaveValue('Floor 2');
  expect(screen.getByRole('combobox', { name: 'Office' })).toHaveValue('Room 204');
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('');
  expect(screen.getByText(/previous city or clinic and was cleared/)).toBeInTheDocument();
  expect(screen.getByText('18 Abay Avenue')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'office5',
    city: null,
    clinicName: null,
    streetAddress: null,
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
  expect(screen.getByText('Kokshetau')).toBeInTheDocument();
  expect(screen.queryByText('18 Abay Avenue')).not.toBeInTheDocument();
});

it('preserves the saved street for a room-only change', async () => {
  const updatedDoctor = { ...existingProfile, locationId: 'office3', office: 'Room 205', officeNumber: 'Room 205' };
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  vi.mocked(authApi.updateLocation).mockResolvedValue({ doctor: updatedDoctor });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('Office', /^Room 205/);

  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('18 Abay Avenue');
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'office3',
    city: null,
    clinicName: null,
    streetAddress: '18 Abay Avenue',
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
});

it('requires a new street value rather than carrying it across a clinic change', async () => {
  const updatedDoctor = {
    ...existingProfile,
    locationId: 'dammed104',
    clinicName: 'Dammed',
    streetAddress: '50 New Clinic Street',
    office: '104',
    officeNumber: '104',
  };
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  vi.mocked(authApi.updateLocation).mockResolvedValue({ doctor: updatedDoctor });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('Clinic', 'Dammed');

  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('');
  expect(screen.getByText(/previous city or clinic and was cleared/)).toBeInTheDocument();
  await choose('Floor', 'Ground floor');
  await choose('Office', /^104/);
  fireEvent.change(screen.getByRole('textbox', { name: /Street address/ }), { target: { value: '50 New Clinic Street' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));

  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'dammed104',
    city: null,
    clinicName: null,
    streetAddress: '50 New Clinic Street',
    officeNumber: null,
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
  expect(screen.getByText('50 New Clinic Street')).toBeInTheDocument();
});

it('keeps the original address visible and unchanged after a changed-city save fails', async () => {
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: existingProfile });
  vi.mocked(authApi.updateLocation).mockRejectedValueOnce(new Error('Location could not be saved.'));
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('City', 'Astana');
  await choose('Clinic', 'North Clinic');
  await choose('Floor', 'Floor 1');
  await choose('Office', /^Room 105/);
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('');
  expect(screen.getByText('18 Abay Avenue')).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Location could not be saved.');
  expect(screen.getByText('18 Abay Avenue')).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: /Street address/ })).toHaveValue('');
  expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: 'office2',
    city: null,
    clinicName: null,
    streetAddress: null,
    officeNumber: null,
  });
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

it('clears a custom street when its city or clinic changes until a new street is entered', async () => {
  const updatedDoctor = {
    ...customProfile,
    city: 'Almaty',
    clinicName: 'New private clinic',
    streetAddress: '7 New Street',
  };
  vi.mocked(authApi.doctorProfile).mockResolvedValue({ doctor: customProfile });
  vi.mocked(authApi.updateLocation).mockResolvedValue({ doctor: updatedDoctor });
  render(<MemoryRouter><DoctorPracticePage /></MemoryRouter>);
  await screen.findByRole('heading', { name: 'Current practice address' });
  fireEvent.click(screen.getByRole('button', { name: 'Change address' }));
  await choose('City', 'Almaty');

  const streetInput = screen.getByRole('textbox', { name: /Street address/ });
  expect(streetInput).toHaveValue('');
  expect(screen.getByText(/previous city or clinic and was cleared/)).toBeInTheDocument();
  fireEvent.change(screen.getByRole('textbox', { name: /Clinic name/ }), { target: { value: 'New private clinic' } });
  expect(streetInput).toHaveValue('');
  fireEvent.change(streetInput, { target: { value: '7 New Street' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save practice address' }));

  await waitFor(() => expect(authApi.updateLocation).toHaveBeenCalledWith({
    locationId: null,
    city: 'Almaty',
    clinicName: 'New private clinic',
    streetAddress: '7 New Street',
    officeNumber: 'Suite 5',
  }));
  expect(await screen.findByText('Address saved')).toBeInTheDocument();
  expect(screen.getByText('7 New Street')).toBeInTheDocument();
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
