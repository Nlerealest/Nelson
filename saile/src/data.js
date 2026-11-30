// App-wide state: the saved loan book, today's date, who is signed in, the
// open form sheet and toasts.

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { toDateKey } from './logic';
import { emptyData, load, save } from './storage';

const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [data, setData] = useState(null);
  const [today, setToday] = useState(toDateKey(new Date()));
  const [staffId, setStaffId] = useState(null);
  const [sheet, setSheet] = useState(null);
  const [toastMessage, setToastMessage] = useState('');
  const toastTimer = useRef(null);
  const dataRef = useRef(null);

  useEffect(() => {
    load().then((loaded) => {
      dataRef.current = loaded;
      setData(loaded);
    });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(toDateKey(new Date()));
    });
    return () => sub.remove();
  }, []);

  const toast = useCallback((message) => {
    setToastMessage(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(''), 2600);
  }, []);

  const commit = useCallback(
    (next, message) => {
      dataRef.current = next;
      setData(next);
      save(next).then((ok) => {
        if (!ok) toast('Could not save. The device storage may be full.');
        else if (message) toast(message);
      });
    },
    [toast],
  );

  const staff = data?.staff.find((s) => s.id === staffId) || null;

  // Run an action from actions.js on a copy of the data. If it returns an
  // error string nothing is saved and the error is shown instead.
  const run = useCallback(
    (action, ...args) => {
      const draft = JSON.parse(JSON.stringify(dataRef.current || emptyData()));
      const result = action(draft, staff, toDateKey(new Date()), ...args);
      if (typeof result === 'string' && result) {
        toast(result);
        return null;
      }
      commit(draft);
      return result || {};
    },
    [commit, staff, toast],
  );

  // Free-form change (settings, staff), for when no action fits.
  const update = useCallback(
    (change, message) => {
      const next = JSON.parse(JSON.stringify(dataRef.current || emptyData()));
      change(next);
      commit(next, message);
    },
    [commit],
  );

  const value = {
    data: data || emptyData(),
    loaded: !!data,
    today,
    staff,
    signIn: setStaffId,
    signOut: () => {
      setSheet(null);
      setStaffId(null);
    },
    run,
    update,
    replace: commit,
    sheet,
    openSheet: (name, props = {}) => setSheet({ name, props }),
    closeSheet: () => setSheet(null),
    toast,
    toastMessage,
  };
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
