import { KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Icon } from './Icons';

export type SelectOption = { value: string; label: string; description?: string };
type Props = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  required?: boolean;
  disabled?: boolean;
  hideLabel?: boolean;
};

/** A bounded picker: search all options, then choose a result rather than scrolling a long menu. */
export function SearchableSelect({ label, value, options, onChange, placeholder = 'Choose an option', searchPlaceholder = 'Type to search…', required = false, disabled = false, hideLabel = false }: Props) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const [position, setPosition] = useState({ above: false, height: 280 });
  const selected = options.find(option => option.value === value);
  const matches = useMemo(() => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    return options.filter(option => terms.every(term => (option.label + ' ' + (option.description ?? '')).toLocaleLowerCase().includes(term)));
  }, [options, query]);
  const rowHeight = options.some(option => option.description) ? 54 : 42;
  const capacity = Math.max(1, Math.min(6, Math.floor((position.height - 48) / rowHeight)));
  const ordered = !query && selected ? [selected, ...matches.filter(option => option.value !== selected.value)] : matches;
  const shown = ordered.slice(0, capacity);

  useEffect(() => {
    input.current?.setCustomValidity(required && !selected ? 'Choose ' + label.toLowerCase() + ' from the search results.' : '');
  }, [required, selected, label]);

  useEffect(() => {
    if (!open) return;
    function place() {
      const rect = input.current?.getBoundingClientRect();
      if (!rect) return;
      const bounds = root.current?.closest('[role="dialog"]')?.getBoundingClientRect();
      const viewportBottom = window.visualViewport ? window.visualViewport.height + window.visualViewport.offsetTop : window.innerHeight;
      const below = Math.min(viewportBottom, bounds?.bottom ?? viewportBottom) - rect.bottom - 16;
      const above = rect.top - Math.max(window.visualViewport?.offsetTop ?? 0, bounds?.top ?? 0) - 16;
      const showAbove = below < 240 && above > below;
      setPosition({ above: showAbove, height: Math.max(100, Math.min(280, showAbove ? above : below)) });
    }
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    document.addEventListener('pointerdown', outside);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
      document.removeEventListener('pointerdown', outside);
    };
  }, [open]);

  function expand() {
    if (disabled || open) return;
    setQuery(''); setActive(-1); setOpen(true);
  }
  function choose(option: SelectOption) {
    onChange(option.value); setOpen(false); setQuery(''); setActive(-1);
    input.current?.setCustomValidity('');
  }
  function keyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault(); event.stopPropagation(); setOpen(false); return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) { setQuery(''); setOpen(true); setActive(event.key === 'ArrowDown' ? 0 : Math.min(options.length, capacity) - 1); }
      else setActive(index => event.key === 'ArrowDown' ? Math.min(index + 1, shown.length - 1) : Math.max(index - 1, 0));
      return;
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      if (shown[active]) choose(shown[active]);
    }
    if (event.key === 'Tab') setOpen(false);
  }

  return <div className="ss-field" ref={root} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}>
    <label className={hideLabel ? 'sr-only' : 'ss-label'} htmlFor={id}>{label}{required && <span aria-hidden="true"> *</span>}</label>
    <div className={'ss-control' + (open ? ' is-open' : '') + (disabled ? ' is-disabled' : '')}>
      <Icon name="search" size={17}/>
      <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={id + '-list'} aria-activedescendant={open && shown[active] ? id + '-option-' + active : undefined} aria-required={required} autoComplete="off" disabled={disabled} required={required}
        value={open ? query : selected?.label ?? ''} placeholder={open ? searchPlaceholder : placeholder}
        onFocus={expand} onClick={expand} onChange={event => { setQuery(event.target.value); setActive(0); setOpen(true); }} onKeyDown={keyDown} onInvalid={() => { setOpen(true); setQuery(''); }}/>
      <span className="ss-chevron" aria-hidden="true">⌄</span>
    </div>
    {open && <div className={'ss-popup' + (position.above ? ' is-above' : '')} style={{ maxHeight: position.height }}>
      <ul id={id + '-list'} role="listbox" aria-label={label + ' results'}>
        {shown.map((option, index) => <li key={option.value} id={id + '-option-' + index} role="option" aria-selected={option.value === value} className={index === active ? 'is-active' : ''}
          onMouseDown={event => event.preventDefault()} onMouseMove={() => setActive(index)} onClick={() => choose(option)}>
          <span><strong>{option.label}</strong>{option.description && <small>{option.description}</small>}</span>{option.value === value && <Icon name="check" size={17}/>}
        </li>)}
      </ul>
      <p className="ss-results" role="status">{!matches.length ? 'No matches. Try another name.' : matches.length > shown.length ? 'Showing ' + shown.length + ' of ' + matches.length + '. Type to narrow the results.' : matches.length + (matches.length === 1 ? ' result' : ' results')}</p>
    </div>}
  </div>;
}
