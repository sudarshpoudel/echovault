'use client';

import { useEffect } from 'react';

/**
 * Close a dialog with the Escape key.
 *
 * Modal backdrops in this app dismiss on click. A pointer-only dismissal leaves
 * keyboard and screen-reader users with no way out of the dialog, so every modal
 * pairs its backdrop click with this hook. The backdrop itself is marked
 * role="presentation" because it is a visual scrim, not a control.
 */
export function useEscapeKey(onEscape: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onEscape();
    }
    document.addEventListener('keydown', onKeyDown);
    return () => { document.removeEventListener('keydown', onKeyDown); };
  }, [onEscape]);
}
