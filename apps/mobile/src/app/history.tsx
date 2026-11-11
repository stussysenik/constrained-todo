import { useCallback, useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { useMachine } from '@xstate/react';
import { groupByDay, summarize, type Task } from '@do/domain';
import { insightsMachine } from '@do/state';
import { Hairline, Stat, Text, useTheme } from '@do/design';
import { AppHeader, IconButton, Wordmark } from '../components/AppHeader';
import { ErrorNotice } from '../components/ErrorNotice';
import { Heatmap } from '../components/Heatmap';
import { Screen } from '../components/Screen';
import { Segmented } from '../components/Controls';
import { dayHeading } from '../lib/format';
import { useAgentPublish, useRepository } from '../providers/AppProvider';

type Filter = 'all' | 'done' | 'abandoned';

const FILTERS = [
  { value: 'all' as const, label: 'all' },
  { value: 'done' as const, label: 'completed' },
  { value: 'abandoned' as const, label: 'let go' },
];

export default function HistoryScreen() {
  const theme = useTheme();
  const repo = useRepository();
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    const all = await repo.listAll();
    return { insights: summarize(all, Date.now()), history: await repo.listResolved(120) };
  }, [repo]);

  const [snapshot, send] = useMachine(insightsMachine, { input: { load } });
  useAgentPublish('insights', snapshot.value);

  useEffect(() => {
    send({ type: 'LOAD' });
  }, [send]);

  const data = snapshot.context.data;
  const groups = useMemo(() => {
    if (!data) return [];
    const filtered =
      filter === 'all' ? data.history : data.history.filter((task: Task) => task.status === filter);
    return groupByDay(filtered);
  }, [data, filter]);

  return (
    <Screen>
      <AppHeader
        left={
          <>
            <IconButton name="chevronLeft" label="Back" onPress={() => router.back()} tone="text" />
            <Wordmark label="history" />
          </>
        }
      />

      {snapshot.value === 'error' ? (
        <ErrorNotice
          message={snapshot.context.error ?? 'could not read your history.'}
          onRetry={() => send({ type: 'RETRY' })}
        />
      ) : !data ? (
        <View style={{ flex: 1, paddingHorizontal: theme.layout.gutter, paddingTop: theme.space[8], gap: theme.space[4] }}>
          {[0.4, 0.28, 0.34].map((width, index) => (
            <View
              key={index}
              style={{
                height: theme.space[3],
                width: `${width * 100}%`,
                backgroundColor: theme.colors.border,
                borderRadius: theme.radii.sm,
              }}
            />
          ))}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: theme.space[8] }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          showsVerticalScrollIndicator={false}
        >
          {snapshot.context.error ? (
            <ErrorNotice
              inline
              message={snapshot.context.error}
              onRetry={() => send({ type: 'REFRESH' })}
            />
          ) : null}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              paddingTop: theme.space[5],
              paddingBottom: theme.space[6],
              rowGap: theme.space[5],
            }}
          >
            <View style={{ width: '50%' }}>
              <Stat value={data.insights.doneAllTime} label="all time" />
            </View>
            <View style={{ width: '50%' }}>
              <Stat value={data.insights.doneThisWeek} label="this week" />
            </View>
            <View style={{ width: '50%' }}>
              <Stat value={data.insights.streakDays} label="day streak" />
            </View>
            <View style={{ width: '50%' }}>
              <Stat value={data.insights.abandonedAllTime} label="let go" />
            </View>
          </View>

          <View style={{ paddingHorizontal: theme.layout.gutter }}>
            <Heatmap data={data.insights.heatmap} />
            <Text variant="caption" tone="textSubtle" style={{ marginTop: theme.space[3] }}>
              eighteen weeks · ink is completion, hollow is release
            </Text>
          </View>

          <View
            style={{
              paddingHorizontal: theme.layout.gutter,
              paddingTop: theme.space[7],
              paddingBottom: theme.space[4],
            }}
          >
            <Segmented options={FILTERS} value={filter} onChange={setFilter} label="Filter history" />
          </View>

          {groups.length === 0 ? (
            <View style={{ paddingHorizontal: theme.layout.gutter, paddingTop: theme.space[6], gap: theme.space[2] }}>
              <Text variant="title">nothing here yet.</Text>
              <Text variant="body" tone="textMuted">
                Completed and released tasks will collect here, honestly.
              </Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.key} style={{ marginBottom: theme.space[5] }}>
                <Text
                  variant="micro"
                  uppercase
                  tone="textMuted"
                  style={{ paddingHorizontal: theme.layout.gutter, paddingBottom: theme.space[2] }}
                >
                  {dayHeading(group.timestamp)}
                </Text>
                {group.tasks.map((task) => (
                  <View key={task.id}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: theme.space[3],
                        paddingHorizontal: theme.layout.gutter,
                        height: theme.layout.controlHeight,
                      }}
                    >
                      <Text variant="caption" tone="textSubtle" style={{ width: theme.space[4] }}>
                        {task.status === 'done' ? '✓' : '—'}
                      </Text>
                      <Text
                        variant="body"
                        tone={task.status === 'done' ? 'text' : 'textMuted'}
                        numberOfLines={1}
                        style={{ flex: 1 }}
                      >
                        {task.title}
                      </Text>
                    </View>
                    <View style={{ paddingHorizontal: theme.layout.gutter }}>
                      <Hairline />
                    </View>
                  </View>
                ))}
              </View>
            ))
          )}
        </ScrollView>
      )}
    </Screen>
  );
}
