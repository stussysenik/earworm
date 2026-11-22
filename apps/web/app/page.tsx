import { HealthPanel } from '../src/components/health-panel';

export default function Page() {
  return (
    <main style={{ maxWidth: 720, margin: '0 auto', padding: 24 }}>
      <h1>earworm</h1>
      <p>Aural memory trainer</p>
      <HealthPanel />
    </main>
  );
}
