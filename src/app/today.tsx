import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { monthOf, msUntilMidnight, toDateStr, type DateStr, type MonthStr } from '../domain/dates';

const TodayContext = createContext<DateStr | null>(null);

/** Today's date, which moves on at midnight by itself. Also checked when the app comes back into view, because timers stop while a phone sleeps. */
export function TodayProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState<DateStr>(() => toDateStr(new Date()));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      setToday(toDateStr(new Date()));
      clearTimeout(timer);
      timer = setTimeout(update, msUntilMidnight(new Date()) + 250);
    };
    update();
    document.addEventListener('visibilitychange', update);
    window.addEventListener('focus', update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('focus', update);
    };
  }, []);
  return <TodayContext value={today}>{children}</TodayContext>;
}

export function useToday(): DateStr {
  const today = useContext(TodayContext);
  if (!today) throw new Error('useToday needs <TodayProvider>');
  return today;
}

interface Period {
  month: MonthStr;
  setMonth: (month: MonthStr) => void;
}
const PeriodContext = createContext<Period | null>(null);

/** The month shown on Home, Entries and Stats. Until another one is picked it follows the calendar, also past midnight on the last day. */
export function PeriodProvider({ children }: { children: ReactNode }) {
  const current = monthOf(useToday());
  const [picked, setPicked] = useState<MonthStr | null>(null);
  const value = useMemo<Period>(() => ({ month: picked ?? current, setMonth: (m) => setPicked(m === current ? null : m) }), [picked, current]);
  return <PeriodContext value={value}>{children}</PeriodContext>;
}
export function usePeriod(): Period {
  const value = useContext(PeriodContext);
  if (!value) throw new Error('usePeriod needs <PeriodProvider>');
  return value;
}
