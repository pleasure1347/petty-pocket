import { useCallback, useEffect, useRef } from 'react';
import { useLocation, useNavigate, type Location } from 'react-router';

/** Sheets have their own address, so the phone's Back closes them. The page behind travels along in `background`. */
interface SheetState {
  background?: Location;
}
export const backgroundOf = (location: Location): Location | undefined => (location.state as SheetState | null)?.background;

export function useOpenSheet(): (to: string) => void {
  const navigate = useNavigate();
  const location = useLocation();
  return useCallback((to) => void navigate(to, { state: { background: backgroundOf(location) ?? location } satisfies SheetState }), [navigate, location]);
}

/** Goes back to the page behind. Only the first call counts, so a double tap can't leave the page as well. */
export function useCloseSheet(): () => void {
  const navigate = useNavigate();
  const location = useLocation();
  const closed = useRef(false);
  return useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    if (backgroundOf(location)) void navigate(-1);
    else void navigate('/', { replace: true });
  }, [navigate, location]);
}

/** Smaller sheets that belong to one page. Opening one adds a step to the history, so Back closes it too. */
export function useLocalSheet(): { sheet: string | null; open: (name: string) => void; close: () => void } {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as (SheetState & { sheet?: string }) | null;
  const closing = useRef(false);
  const sheet = state?.sheet ?? null;
  // Forward can bring a closed sheet back, and then it has to close again.
  useEffect(() => void (closing.current = false), [sheet]);
  const open = useCallback(
    (name: string) => {
      void navigate(`${location.pathname}${location.search}`, { state: { ...state, sheet: name }, replace: sheet !== null });
    },
    [navigate, location.pathname, location.search, state, sheet],
  );
  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    void navigate(-1);
  }, [navigate]);
  return { sheet, open, close };
}
