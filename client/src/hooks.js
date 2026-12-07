import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { getSocket } from './socket';

/** Fetch JSON from the API and expose { data, error, loading, reload }. */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const loaded = useRef(false);
  const load = useCallback(async (quiet = false) => {
    if (!path) return;
    const n = ++seq.current;
    if (!quiet) setState((s) => ({ ...s, loading: true }));
    try {
      const data = await api(path);
      if (n === seq.current) { loaded.current = true; setState({ data, error: null, loading: false }); }
    } catch (error) {
      if (n === seq.current) setState({ data: null, error, loading: false });
    }
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loaded.current = false; setState({ data: null, error: null, loading: true }); }, [path]);
  useEffect(() => { load(loaded.current); }, [load, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps
  return { ...state, reload: () => load(true) };
}

/** Run `handler` whenever the server announces a change to this trip. */
export function useTripEvents(tripId, handler) {
  const saved = useRef(handler);
  saved.current = handler;
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !tripId) return undefined;
    const join = () => socket.emit('trip:join', tripId);
    const on = (event) => (payload) => { if (String(payload.tripId) === String(tripId)) saved.current(event); };
    const handlers = ['trip', 'ledger', 'message'].map((e) => [e, on(e)]);
    handlers.forEach(([e, h]) => socket.on(e, h));
    socket.on('connect', join);
    if (socket.connected) join();
    return () => {
      handlers.forEach(([e, h]) => socket.off(e, h));
      socket.off('connect', join);
      socket.emit('trip:leave', tripId);
    };
  }, [tripId]);
}

export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), intervalMs); return () => clearInterval(t); }, [intervalMs]);
  return now;
}
