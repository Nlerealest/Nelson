// The shape of the saved data. No React Native imports, so tests can use it.

import { defaultProducts } from './logic.js';

export function defaultSettings() {
  return {
    company: 'Your lending company',
    branch: 'Head office',
    branches: ['Head office'],
    loanPrefix: 'LN',
    loanCounter: 0,
    receiptCounter: 0,
    maxInstalmentPct: 40,
    payInstructions: '',
    products: defaultProducts(),
  };
}

export function defaultStaff() {
  return [{ id: 'admin', name: 'Administrator', role: 'Administrator', pin: '1234' }];
}

export function emptyData() {
  return { clients: [], loans: [], staff: defaultStaff(), log: [], settings: defaultSettings() };
}

export function normalize(parsed) {
  const base = emptyData();
  return {
    ...base,
    ...parsed,
    staff: parsed?.staff?.length ? parsed.staff : base.staff,
    settings: { ...base.settings, ...(parsed?.settings || {}) },
  };
}

export function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function parseBackup(text) {
  const parsed = JSON.parse(text);
  if (!parsed || !Array.isArray(parsed.loans) || !Array.isArray(parsed.clients)) {
    throw new Error('Not a Ngongole backup file');
  }
  return normalize(parsed);
}
