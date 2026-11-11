import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useMachine } from '@xstate/react';
import {
  buildExportDocument,
  filenameFor,
  parseExportDocument,
  serializeExport,
  type TaskRepository,
} from '@do/data';
import { transferMachine } from '@do/state';
import { Button, Text, useTheme } from '@do/design';
import { shareDocument } from '../lib/share';
import { useAgentPublish } from '../providers/AppProvider';

/**
 * Import is destructive, so the UI cannot reach the write without passing
 * through inspect → confirm. The textarea is intentional: it works on every
 * platform, and an agent can paste a document into it.
 */
export function TransferPanel({ repo }: { repo: TaskRepository }) {
  const theme = useTheme();
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState('');

  const [snapshot, send] = useMachine(transferMachine, {
    input: {
      exportDocument: async () => {
        const now = Date.now();
        return {
          filename: filenameFor(now),
          contents: serializeExport(buildExportDocument(await repo.listAll(), now)),
        };
      },
      inspectImport: async (contents) => {
        const document = parseExportDocument(contents);
        return {
          taskCount: document.tasks.length,
          documentVersion: document.version,
          exportedAt: document.exportedAt,
        };
      },
      applyImport: async (contents) => {
        const document = parseExportDocument(contents);
        await repo.replaceAll(document.tasks);
      },
      onExported: (result) => {
        void shareDocument(result);
      },
    },
  });

  useAgentPublish('transfer', snapshot.value);

  const busy = snapshot.value === 'exporting' || snapshot.value === 'inspecting' || snapshot.value === 'applying';

  return (
    <View style={{ gap: theme.space[3] }}>
      <Text variant="caption" tone="textMuted">
        Your tasks never leave this device unless you export them.
      </Text>

      {snapshot.value === 'idle' ? (
        <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
          <Button label="export" variant="outline" size="sm" onPress={() => send({ type: 'EXPORT' })} />
          <Button label="import" variant="outline" size="sm" onPress={() => setPasting(true)} />
          {__DEV__ ? (
            <Button label="inspector" variant="quiet" size="sm" onPress={() => router.push('/inspector')} />
          ) : null}
        </View>
      ) : null}

      {busy ? (
        <Text variant="caption" tone="textMuted">
          {snapshot.value === 'exporting' ? 'preparing your export…' : snapshot.value === 'inspecting' ? 'checking that file…' : 'replacing your tasks…'}
        </Text>
      ) : null}

      {pasting && snapshot.value === 'idle' ? (
        <View style={{ gap: theme.space[2] }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            multiline
            placeholder='paste a do export here'
            placeholderTextColor={theme.colors.textSubtle}
            accessibilityLabel="Paste export"
            style={{
              minHeight: 96,
              borderWidth: theme.layout.hairline,
              borderColor: theme.colors.border,
              borderRadius: theme.radii.md,
              padding: theme.space[3],
              color: theme.colors.text,
              fontSize: theme.type.caption.fontSize,
              textAlignVertical: 'top',
            }}
          />
          <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
            <Button
              label="inspect"
              size="sm"
              disabled={draft.trim().length === 0}
              onPress={() => send({ type: 'IMPORT', contents: draft })}
            />
            <Button
              label="cancel"
              variant="quiet"
              size="sm"
              onPress={() => {
                setPasting(false);
                setDraft('');
              }}
            />
          </View>
        </View>
      ) : null}

      {snapshot.value === 'confirming' && snapshot.context.preview ? (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="body">
            Replace all tasks with {snapshot.context.preview.taskCount} imported{' '}
            {snapshot.context.preview.taskCount === 1 ? 'task' : 'tasks'}?
          </Text>
          <Text variant="caption" tone="textMuted">
            This cannot be undone.
          </Text>
          <View style={{ flexDirection: 'row', gap: theme.space[2] }}>
            <Button label="replace" size="sm" onPress={() => send({ type: 'CONFIRM' })} />
            <Button label="cancel" variant="quiet" size="sm" onPress={() => send({ type: 'CANCEL' })} />
          </View>
        </View>
      ) : null}

      {snapshot.value === 'exported' ? (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="caption" tone="textMuted">
            export ready · {snapshot.context.exportResult?.filename}
          </Text>
          <Button label="done" variant="quiet" size="sm" onPress={() => send({ type: 'DISMISS' })} />
        </View>
      ) : null}

      {snapshot.value === 'imported' ? (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="caption" tone="textMuted">
            imported {snapshot.context.preview?.taskCount ?? 0} tasks.
          </Text>
          <Button
            label="done"
            variant="quiet"
            size="sm"
            onPress={() => {
              send({ type: 'DISMISS' });
              setPasting(false);
              setDraft('');
            }}
          />
        </View>
      ) : null}

      {snapshot.value === 'error' ? (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="caption" tone="textMuted" accessibilityRole="alert">
            {snapshot.context.error ?? 'Something went wrong with that file.'}
          </Text>
          <Button
            label="close"
            variant="quiet"
            size="sm"
            onPress={() => {
              send({ type: 'RESET' });
              setPasting(false);
            }}
          />
        </View>
      ) : null}
    </View>
  );
}
