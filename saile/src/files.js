// Saving files out of the app: backups, CSV reports for Excel, and restoring
// a backup on another device.

import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { parseBackup } from './model';

export async function shareFile(name, text, mimeType, dialogTitle) {
  if (Platform.OS === 'web') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: mimeType }));
    a.download = name;
    a.click();
    return;
  }
  const file = new File(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(text);
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle });
}

export function exportBackup(data, today) {
  return shareFile(`ngongole-backup-${today}.json`, JSON.stringify(data, null, 2), 'application/json', 'Save the Ngongole backup');
}

// Excel opens UTF-8 CSV correctly when it starts with a byte-order mark.
export function exportCSV(name, csv) {
  return shareFile(name, `﻿${csv}`, 'text/csv', 'Save report');
}

// Returns the restored data, or null if the user cancelled.
export async function importBackup() {
  const result = await DocumentPicker.getDocumentAsync({ type: 'application/json', copyToCacheDirectory: true });
  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  const text = Platform.OS === 'web' ? await (await fetch(asset.uri)).text() : await new File(asset.uri).text();
  return parseBackup(text);
}
