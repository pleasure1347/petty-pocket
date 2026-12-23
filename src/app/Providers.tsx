import type { ComponentType, ReactNode } from 'react';
import type { PettyDB } from '../db/db';
import { DataProvider } from './data';
import { PrefsProvider } from './prefs';
import { Shell } from './Shell';
import { ToastProvider } from './toast';
import { PeriodProvider, TodayProvider } from './today';

/** The screens and everything around them. Tests start the app from here, with their own databases and router. */
export function AppProviders({ real, demo, router: Router, children }: { real: PettyDB; demo: PettyDB; router: ComponentType<{ children: ReactNode }>; children?: ReactNode }) {
  return (
    <PrefsProvider>
      <TodayProvider>
        <PeriodProvider>
          <ToastProvider>
            <Router>
              <DataProvider real={real} demo={demo}>
                <Shell />
                {children}
              </DataProvider>
            </Router>
          </ToastProvider>
        </PeriodProvider>
      </TodayProvider>
    </PrefsProvider>
  );
}
