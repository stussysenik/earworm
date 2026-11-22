'use client';

import { useCallback, useEffect, useState } from 'react';

type Status = 'idle' | 'loading' | 'empty' | 'error' | 'success';
type Payload = { status: string; service: string };

export function HealthPanel() {
  const [state, setState] = useState<Status>('idle');
  const [payload, setPayload] = useState<Payload | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setState('loading');
    setError('');
    try {
      const response = await fetch('/api/health');
      if (!response.ok) throw new Error(`status ${response.status}`);
      const data = (await response.json()) as Payload;
      if (!data || Object.keys(data).length === 0) {
        setPayload(null);
        setState('empty');
        return;
      }
      setPayload(data);
      setState('success');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'unknown cause');
      setState('error');
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown =
    state === 'loading'
      ? 'Checking'
      : state === 'success' && payload
        ? `${payload.service} ${payload.status}`
        : state === 'empty'
          ? 'No status'
          : state === 'error'
            ? `Check failed · ${error}`
            : 'Not checked';

  return (
    <section aria-label="Service status">
      <h2>Service status</h2>
      <p aria-live="polite">{shown}</p>
      <button type="button" onClick={() => void load()} style={{ minHeight: 44, minWidth: 44 }}>
        Check again
      </button>
    </section>
  );
}
