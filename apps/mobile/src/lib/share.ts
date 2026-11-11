import { Platform, Share } from 'react-native';

/**
 * Export delivery. Native uses the OS share sheet (files, mail, notes); web
 * triggers a download. No file-system or document-picker dependency for one
 * button — import is paste-based and works everywhere, including in an agent
 * transcript.
 */
export async function shareDocument(file: { filename: string; contents: string }): Promise<void> {
  if (Platform.OS === 'web') {
    const blob = new Blob([file.contents], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = file.filename;
    anchor.rel = 'noopener';
    window.document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    return;
  }

  await Share.share({ title: file.filename, message: file.contents });
}
