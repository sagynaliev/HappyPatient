import { useId, useState } from 'react';
import { QualificationUpload as DocumentData } from '../lib/api';
import { Icon } from './Icons';

export function QualificationUpload({ value, onChange, errorMessage = '' }: { value: DocumentData | null; onChange: (value: DocumentData) => void; errorMessage?: string }) {
  const id = useId();
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const validationError = error || errorMessage;
  function read(file?: File) {
    if (!file) return;
    setError('');
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type) || file.size > 5 * 1024 * 1024 || !file.size) { setError('Choose a PDF, JPG or PNG up to 5 MB.'); return; }
    setReading(true);
    const reader = new FileReader();
    reader.onload = () => { onChange({ name: file.name, type: file.type, base64: String(reader.result).split(',')[1] }); setReading(false); };
    reader.onerror = () => { setError('We could not read that file. Please choose it again.'); setReading(false); };
    reader.readAsDataURL(file);
  }
  return <div className="ob-upload-field">
    <span className="ob-field-label" id={`${id}-label`}>Professional qualification document <span aria-hidden="true">*</span></span>
    <label className={`ob-upload${value ? ' has-file' : ''}`} htmlFor={id} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); read(e.dataTransfer.files[0]); }}>
      <span className="ob-upload-icon"><Icon name={value ? 'check' : 'file'} size={24}/></span>
      <strong>{reading ? 'Reading your document…' : value ? value.name : 'Choose a file or drop it here'}</strong>
      <span>{value ? 'Choose another file to replace it' : 'PDF, JPG or PNG · up to 5 MB'}</span>
      <input id={id} type="file" accept="application/pdf,image/jpeg,image/png" onChange={e => read(e.target.files?.[0])} aria-labelledby={`${id}-label`} aria-invalid={Boolean(validationError)} aria-describedby={`${id}-help${validationError ? ' '+id+'-error' : ''}`} disabled={reading}/>
    </label>
    <p id={`${id}-help`} className="ob-help"><Icon name="shield" size={15}/> Only you and the reviewing manager can view this document.</p>
    {validationError && <p id={`${id}-error`} className="ob-error" role="alert">{validationError}</p>}
  </div>;
}
