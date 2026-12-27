import { useCallback } from 'react';
import { toast } from 'sonner';

/**
 * Provides a clean wrapper for undoable mutations using Sonner's Toast Stack.
 */
export function useUndo() {
  const runWithUndo = useCallback((label, undoFn) => {
    toast.success(label, {
      action: undoFn
        ? {
            label: 'Undo',
            onClick: async () => {
              try {
                await undoFn();
                toast('Action undone');
              } catch (err) {
                toast.error(err?.message || 'Could not undo action');
              }
            },
          }
        : undefined,
    });
  }, []);

  return { runWithUndo };
}
