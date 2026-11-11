import { useCallback, useState } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useMachine } from '@xstate/react';
import type { Resolution, Task } from '@do/domain';
import { undoMachine } from '@do/state';
import { useTheme } from '@do/design';
import { AppHeader, IconButton, Wordmark } from '../components/AppHeader';
import { CaptureBar } from '../components/CaptureBar';
import { EmptyState } from '../components/EmptyState';
import { ErrorNotice } from '../components/ErrorNotice';
import { Screen } from '../components/Screen';
import { StatPair } from '../components/StatPair';
import { TaskListSkeleton } from '../components/TaskListSkeleton';
import { TaskRow } from '../components/TaskRow';
import { UndoBar } from '../components/UndoBar';
import { OnboardingFlow } from '../components/OnboardingFlow';
import { haptic } from '../lib/haptics';
import { useTaskList } from '../lib/useTaskList';
import { useAgentPublish, useApp, useRepository } from '../providers/AppProvider';

/** Hydration and failure live in the root gate; this route only chooses first-run or today. */
export default function TodayScreen() {
  const { appSnapshot, sendApp } = useApp();
  const value = appSnapshot.value;

  if (typeof value === 'object' && value !== null && 'onboarding' in value) {
    return <OnboardingFlow onDone={() => sendApp({ type: 'ONBOARDING_DONE' })} />;
  }

  return <TodayContent />;
}

function TodayContent() {
  const theme = useTheme();
  const repo = useRepository();
  const { prefs } = useApp();
  const store = useTaskList(repo);
  const [rowError, setRowError] = useState<string | null>(null);

  const [undoSnapshot, sendUndo] = useMachine(undoMachine, {
    input: {
      restore: store.restoreTask,
      onHaptic: () => haptic('select', prefs.haptics),
    },
  });

  useAgentPublish('undo', undoSnapshot.value, { hasItem: Boolean(undoSnapshot.context.item) });
  useAgentPublish('tasks', store.status, {
    activeCount: store.tasks.length,
    hasError: Boolean(store.error),
  });

  const handleResolved = useCallback(
    (task: Task, resolution: Resolution, index: number) => {
      // The write already happened; now re-read the list and offer the reversal.
      store.refresh();
      sendUndo({ type: 'SHOW', item: { task, resolution, index } });
    },
    [sendUndo, store],
  );

  const handleCreated = useCallback(() => {
    Keyboard.dismiss();
  }, []);

  const hasHistory = store.insights.doneAllTime + store.insights.abandonedAllTime > 0;
  const undoItem = undoSnapshot.context.item;
  const pending = store.status === 'idle' || store.status === 'loading';
  const failed = store.status === 'error';
  const refreshFailed = !failed && Boolean(store.error);

  return (
    <Screen
      footer={
        <>
          <UndoBar
            item={undoItem}
            error={undoItem ? undoSnapshot.context.error : rowError}
            onUndo={() => sendUndo({ type: 'UNDO' })}
            onDismiss={() => {
              setRowError(null);
              sendUndo({ type: 'DISMISS' });
            }}
          />
          <CaptureBar capacity={store.capacity} onCreate={store.addTask} onCreated={handleCreated} />
        </>
      }
    >
      <AppHeader
        left={<Wordmark />}
        right={
          <>
            <IconButton name="grid" label="History" onPress={() => router.push('/history')} />
            <IconButton name="sliders" label="Settings" onPress={() => router.push('/settings')} />
          </>
        }
      />

      <View style={{ paddingTop: theme.space[7], paddingBottom: theme.space[6] }}>
        <StatPair
          left={{ value: pending || failed ? '—' : store.capacity.used, label: 'to do' }}
          right={{ value: pending || failed ? '—' : store.insights.doneToday, label: 'today' }}
        />
      </View>

      {failed ? (
        <ErrorNotice message={store.error ?? 'could not read your tasks.'} onRetry={store.refresh} />
      ) : pending ? (
        <TaskListSkeleton />
      ) : (
        <>
          {refreshFailed ? (
            <ErrorNotice
              inline
              message={store.error ?? 'could not refresh your tasks.'}
              onRetry={store.refresh}
            />
          ) : null}
          {store.tasks.length === 0 ? (
            <EmptyState
              caption={hasHistory ? 'time to relax' : 'add the first thing that matters'}
              heatmap={hasHistory ? store.insights.heatmap : undefined}
            />
          ) : (
            <ScrollView
              contentContainerStyle={{ paddingBottom: theme.space[6] }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
            >
              {store.tasks.map((task, index) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  index={index}
                  commit={store.commitResolution}
                  onResolved={handleResolved}
                  onError={setRowError}
                />
              ))}
            </ScrollView>
          )}
        </>
      )}
    </Screen>
  );
}
