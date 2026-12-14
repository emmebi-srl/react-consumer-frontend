import { useEffect, useRef } from 'react';
import { useBlocker } from 'react-router-dom';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import { useModal } from '~/modals/Modal';

/**
 * Asks before leaving a page with unsaved changes: in-app navigation shows a confirmation, closing or reloading the
 * tab the browser prompt. Call `allowNextNavigation()` right before navigating after a save.
 */
const useUnsavedChangesGuard = (dirty: boolean) => {
  const modal = useModal();
  const skipRef = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !skipRef.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    let active = true;
    void modal
      .showModal({
        component: ConfirmationModal,
        props: {
          title: 'Modifiche non salvate',
          text: 'Uscendo dalla pagina le modifiche non salvate vanno perse. Uscire comunque?',
          alertSeverity: 'warning',
        },
      })
      .then((answer) => {
        if (!active) return;
        if (answer.action === 'YES') blocker.proceed();
        else blocker.reset();
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blocker.state]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return {
    allowNextNavigation: () => {
      skipRef.current = true;
      // Back on the next tick, so later navigations are guarded again.
      setTimeout(() => {
        skipRef.current = false;
      }, 0);
    },
  };
};

export default useUnsavedChangesGuard;
