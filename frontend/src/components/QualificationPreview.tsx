import { useEffect, useState } from 'react';
import { API_URL } from '../lib/api';
import { AdminDialog } from './ReferenceLocations';

export function QualificationPreview({ path, name, type, onClose }: { path: string; name: string; type: string; onClose: () => void }) {
  const [url, setUrl] = useState(''); const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController(); let objectUrl = '';
    void fetch(API_URL + path, { headers: { Authorization: 'Bearer '+localStorage.getItem('hp_token') }, signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error('The document could not be opened. Close this preview and try again.');
      objectUrl = URL.createObjectURL(await response.blob()); setUrl(objectUrl);
    }).catch(e => { if (!controller.signal.aborted) setError(e.message); });
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path]);
  return <AdminDialog title={name} description="Private qualification document" onClose={onClose}><div className="ob-document-preview">{error?<p role="alert">{error}</p>:!url?<p role="status">Opening document…</p>:type==='application/pdf'?<iframe src={url} title={name} sandbox="allow-same-origin"/>:<img src={url} alt={'Qualification document: '+name}/>}</div><div className="ad-dialog-actions">{url&&<a className="ob-button secondary" href={url} download={name}>Download document</a>}<button type="button" className="ob-button" onClick={onClose}>Close preview</button></div></AdminDialog>;
}
