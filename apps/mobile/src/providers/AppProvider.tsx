import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useMachine } from '@xstate/react';
import type { TaskRepository } from '@do/data';
import { AgentBridge, appMachine, type AppEvent, type AppPorts } from '@do/state';
import { ThemeProvider } from '@do/design';
import type { AnyActorRef, SnapshotFrom } from 'xstate';
import {
  ACCENTS,
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type Preferences,
} from '../lib/preferences';
import { openRepository } from '../lib/repository';

export interface AppServices {
  readonly repo: TaskRepository | null;
  readonly prefs: Preferences;
  readonly setPreferences: (next: Preferences) => void;
  readonly agent: AgentBridge;
  readonly appSnapshot: SnapshotFrom<typeof appMachine>;
  readonly sendApp: (event: AppEvent) => void;
  readonly appActor: AnyActorRef;
}

const AppContext = createContext<AppServices | null>(null);

/**
 * The composition root. It owns the three things the whole tree shares: the
 * started app machine, the repository instance it bootstrapped, and the agent
 * bridge. Nothing below this file opens a database or reads storage.
 */
export function AppProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Preferences>(DEFAULT_PREFERENCES);
  const prefsRef = useRef<Preferences>(DEFAULT_PREFERENCES);
  const [repo, setRepo] = useState<TaskRepository | null>(null);
  const agentRef = useRef<AgentBridge | null>(null);
  if (!agentRef.current) agentRef.current = new AgentBridge();
  const agent = agentRef.current;

  const ports = useMemo<AppPorts>(
    () => ({
      bootstrap: async () => {
        const [loaded, repository] = await Promise.all([loadPreferences(), openRepository()]);
        prefsRef.current = loaded;
        setPrefs(loaded);
        setRepo(repository);
        return { hasOnboarded: loaded.onboarded, activeTaskCount: await repository.countActive() };
      },
      markOnboarded: async () => {
        const next: Preferences = { ...prefsRef.current, onboarded: true };
        prefsRef.current = next;
        setPrefs(next);
        await savePreferences(next);
      },
    }),
    [],
  );

  const [appSnapshot, sendApp, appActor] = useMachine(appMachine, { input: ports });

  const setPreferences = useCallback((next: Preferences) => {
    prefsRef.current = next;
    setPrefs(next);
    void savePreferences(next);
  }, []);

  useEffect(() => {
    agent.publish('app', appSnapshot.value, {
      hasOnboarded: appSnapshot.context.hasOnboarded,
      activeTaskCount: appSnapshot.context.activeTaskCount,
    });
  }, [agent, appSnapshot]);

  const value = useMemo<AppServices>(
    () => ({ repo, prefs, setPreferences, agent, appSnapshot, sendApp, appActor }),
    [repo, prefs, setPreferences, agent, appSnapshot, sendApp, appActor],
  );

  const themeOptions = useMemo(() => {
    const accent = ACCENTS[prefs.accent];
    return accent ? { accent } : undefined;
  }, [prefs.accent]);

  return (
    <AppContext.Provider value={value}>
      <ThemeProvider appearance={prefs.appearance === 'system' ? undefined : prefs.appearance} options={themeOptions}>
        {children}
      </ThemeProvider>
    </AppContext.Provider>
  );
}

export function useApp(): AppServices {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside <AppProvider>');
  return value;
}

export function useRepository(): TaskRepository {
  const { repo } = useApp();
  if (!repo) throw new Error('Repository is not ready yet — render inside the app gate.');
  return repo;
}

/** Mirrors a machine's live state into the agent bridge for the inspector. */
export function useAgentPublish(
  id: Parameters<AgentBridge['publish']>[0],
  value: unknown,
  detail?: Parameters<AgentBridge['publish']>[2],
): void {
  const { agent } = useApp();
  const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
  const serializedDetail = detail ? JSON.stringify(detail) : '';

  useEffect(() => {
    agent.publish(id, value, detail);
    // The serialised forms are the real dependencies: snapshot values are
    // referentially unstable and would republish on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agent, id, serializedValue, serializedDetail]);
}
