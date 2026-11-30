// Saves the loan book on the device with AsyncStorage. Nothing leaves the
// device unless staff export a backup or a report.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { emptyData, normalize } from './model';

export { emptyData, newId, parseBackup } from './model';

const KEY = 'ngongole:v1';

export async function load() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? normalize(JSON.parse(raw)) : emptyData();
  } catch {
    return emptyData();
  }
}

export async function save(data) {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
