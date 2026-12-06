import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '../lib/api';
import DoctorRegistrationPage from './DoctorRegistrationPage';

const mocks = vi.hoisted(() => ({ api: vi.fn(), registerDoctor: vi.fn() }));
vi.mock('../lib/api', async importOriginal => ({ ...await importOriginal<typeof import('../lib/api')>(), api: mocks.api }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ registerDoctor: mocks.registerDoctor }) }));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.api.mockResolvedValue({ categories: [{ id: 'cardiology', name: 'Cardiology' }] });
});
afterEach(cleanup);

const renderPage = () => render(<MemoryRouter><DoctorRegistrationPage /></MemoryRouter>);
function fillAccount() {
  const values = { firstName: 'Amina', lastName: 'Test', email: 'amina@example.test', phone: '+77001112233', iin: '881230500711', password: 'Example@123', confirmPassword: 'Example@123' };
  for (const [key, value] of Object.entries(values)) fireEvent.change(document.getElementById('doctor-' + key)!, { target: { value } });
}
async function goToQualifications() {
  fillAccount(); fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Specialty' })).not.toBeDisabled());
}

describe('doctor onboarding interaction states', () => {
  it('keeps the doctor registration navigation and flow without the redundant back link', async () => {
    renderPage();
    expect(screen.queryByRole('link', { name: /Back to HappyPatient/ })).toBeNull();
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    expect(screen.getByRole('link', { name: /Register as a patient/ })).toHaveAttribute('href', '/register');
    expect(await screen.findByRole('list', { name: 'Application progress' })).toHaveTextContent('1Account2Professional details3Review');
  });

  it('keeps password constraints when the password is visible', () => {
    renderPage(); fireEvent.click(screen.getByRole('checkbox', { name: 'Show passwords' }));
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('minlength', '8');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('minlength', '8');
  });

  it('reveals browser-filled passwords and keeps both values when hiding them again', () => {
    renderPage();
    const password = screen.getByLabelText(/^Password/) as HTMLInputElement;
    const confirmation = screen.getByLabelText(/^Confirm password/) as HTMLInputElement;
    const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    nativeSet.call(screen.getByLabelText(/^Email address/), 'autofill@example.test');
    nativeSet.call(password, 'BrowserFilled@2026!');
    nativeSet.call(confirmation, 'BrowserFilled@2026!');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show passwords' }));
    expect(screen.getByLabelText(/^Password/)).toHaveValue('BrowserFilled@2026!');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveValue('BrowserFilled@2026!');
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('type', 'text');
    expect(screen.getByLabelText(/^Password/)).not.toBe(password);
    expect(screen.getByLabelText(/^Email address/)).toHaveValue('autofill@example.test');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Show passwords' }));
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveAttribute('type', 'password');
    expect(screen.getByLabelText(/^Password/)).toHaveValue('BrowserFilled@2026!');
    expect(screen.getByLabelText(/^Confirm password/)).toHaveValue('BrowserFilled@2026!');
  });

  it('uses browser-filled account values when continuing without an input event', async () => {
    renderPage();
    const nativeSet = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
    const values = { firstName: 'Amina', lastName: 'Test', email: 'amina@example.test', phone: '+77001112233', iin: '881230500711', password: 'BrowserFilled@2026!', confirmPassword: 'BrowserFilled@2026!' };
    for (const [key,value] of Object.entries(values)) nativeSet.call(document.getElementById('doctor-'+key),value);
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByRole('combobox', { name: 'Specialty' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Back$/ }));
    expect(screen.getByLabelText(/^Email address/)).toHaveValue('amina@example.test');
    expect(screen.getByLabelText(/^Password/)).toHaveValue('BrowserFilled@2026!');
  });

  it('points to the invalid field without making the patient repeat their details', () => {
    renderPage(); fillAccount(); fireEvent.change(screen.getByLabelText(/^IIN/), { target: { value: '000000000000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByLabelText(/^IIN/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText(/^IIN/)).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('IIN printed on your ID document');
    expect(screen.getByLabelText(/^Email address/)).toHaveValue('amina@example.test');
    expect(mocks.registerDoctor).not.toHaveBeenCalled();
  });

  it('explains a checksum mismatch separately from the IIN length', () => {
    renderPage(); fillAccount();
    fireEvent.change(screen.getByLabelText(/^IIN/), { target: { value: '123456789012' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByRole('alert')).toHaveTextContent('check digit does not match');
    expect(screen.getByRole('alert')).toHaveTextContent('ID document');
    expect(screen.getByLabelText(/^IIN/)).toHaveValue('123456789012');
    expect(screen.getByLabelText(/^IIN/)).toHaveFocus();
    expect(mocks.registerDoctor).not.toHaveBeenCalled();
  });

  it('explains an empty specialty directory and disables the unavailable next step', async () => {
    mocks.api.mockResolvedValue({ categories: [] }); renderPage(); fillAccount();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText(/No specialties are available/)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Specialty' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Review application' })).toBeDisabled();
  });

  it('recovers a specialty-loading failure through the same form', async () => {
    mocks.api.mockRejectedValueOnce(new Error('offline')); renderPage();
    expect(await screen.findByRole('alert')).toHaveTextContent('load specialties');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByText(/could not load specialties/)).toBeNull());
    await goToQualifications();
    expect(screen.getByRole('option', { name: 'Cardiology' })).toBeInTheDocument();
  });

  it('takes a duplicate email back to its field while retaining the selected document', async () => {
    mocks.registerDoctor.mockRejectedValue(new ApiError(409, 'Already registered', [{ path: ['email'], message: 'This email is already registered.' }]));
    renderPage(); await goToQualifications();
    fireEvent.change(screen.getByRole('combobox', { name: 'Specialty' }), { target: { value: 'cardiology' } });
    fireEvent.change(screen.getByLabelText(/^Professional qualification document/), { target: { files: [new File(['%PDF-1.4'], 'qualification.pdf', { type: 'application/pdf' })] } });
    await screen.findByText('qualification.pdf');
    fireEvent.click(screen.getByRole('button', { name: 'Review application' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /I confirm/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit application' }));
    expect(await screen.findByText('This email is already registered.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Email address/)).toHaveValue('amina@example.test');
    fireEvent.change(screen.getByLabelText(/^Email address/), { target: { value: 'new@example.test' } });
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('qualification.pdf')).toBeInTheDocument();
  });
});
