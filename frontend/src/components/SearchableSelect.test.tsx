import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { SearchableSelect } from './SearchableSelect';

afterEach(cleanup);
const doctors = Array.from({ length: 300 }, (_, index) => ({ value: 'doctor-' + index, label: 'Dr. Amina ' + String(index).padStart(3, '0'), description: index === 299 ? 'Cardiology' : 'Dermatology' }));
function Picker({ initial = '' }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <SearchableSelect label="Doctor" value={value} options={doctors} onChange={setValue} required/>;
}

describe('searchable Manager choices', () => {
  it('narrows a long list by doctor and specialty and selects with Enter', () => {
    render(<Picker/>);
    const input = screen.getByRole('combobox', { name: 'Doctor' });
    fireEvent.focus(input);
    expect(screen.getAllByRole('option').length).toBeLessThanOrEqual(6);
    fireEvent.change(input, { target: { value: '299 cardio' } });
    expect(screen.getAllByRole('option')).toHaveLength(1);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue('Dr. Amina 299');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toBeValid();
  });
  it('keeps a committed choice when an unfinished search is dismissed', () => {
    render(<Picker initial="doctor-299"/>);
    const input = screen.getByRole('combobox', { name: 'Doctor' });
    fireEvent.focus(input);
    expect(screen.getByRole('option', { name: /299/ })).toHaveAttribute('aria-selected', 'true');
    fireEvent.change(input, { target: { value: 'some other person' } });
    expect(screen.getByRole('status')).toHaveTextContent('No matches');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(input).toHaveValue('Dr. Amina 299');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });
  it('does not treat search text as a required committed doctor', () => {
    render(<Picker/>);
    const input = screen.getByRole('combobox', { name: 'Doctor' });
    fireEvent.change(input, { target: { value: 'Amina' } });
    expect(input).toBeInvalid();
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toBeValid();
  });
  it('supports arrows, leaves Tab navigation intact and blocks a disabled picker', () => {
    const onChange = vi.fn();
    render(<SearchableSelect label="Specialty" value="" options={[{ value: 'c1', label: 'Cardiology' }]} onChange={onChange}/>);
    const input = screen.getByRole('combobox', { name: 'Specialty' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input).toHaveAttribute('aria-activedescendant');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onChange).toHaveBeenCalledWith('c1');
    fireEvent.focus(input); fireEvent.keyDown(input, { key: 'Tab' });
    expect(input).toHaveAttribute('aria-expanded', 'false');
    cleanup();
    render(<SearchableSelect label="Office" value="" options={[]} disabled onChange={onChange}/>);
    expect(screen.getByRole('combobox', { name: 'Office' })).toBeDisabled();
  });
});
