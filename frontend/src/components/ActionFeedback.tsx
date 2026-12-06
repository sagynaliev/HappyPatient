import { ReactNode } from 'react';
import { Icon } from './Icons';

/** Persistent feedback beside the operation it describes; never overlays another task. */
export function ActionFeedback({ children, variant = 'success', onDismiss }: { children: ReactNode; variant?: 'success' | 'error'; onDismiss?: () => void }) {
  return <div className={'action-feedback is-' + variant} role={variant === 'error' ? 'alert' : 'status'} aria-atomic="true">
    <Icon name={variant === 'error' ? 'warning' : 'check'} size={18}/>
    <div className="action-feedback-copy">{children}</div>
    {onDismiss && <button type="button" className="action-feedback-dismiss" aria-label="Dismiss message" onClick={onDismiss}><Icon name="close" size={16}/></button>}
  </div>;
}
