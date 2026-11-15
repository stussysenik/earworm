import { dropDemoLibrary, trackCount, upsertTracks } from './db';

// Fictional library: enough spread (genres/eras/lengths) to make FSRS pacing
// visible without touching the network.
const DEMO_TRACKS: Array<readonly [string, string]> = [
  ['Hollow Frequency', 'The Meridian Static'],
  ['Paper Lanterns', 'June Park'],
  ['Glasshouse', 'Vireo'],
  ['Midnight Cartography', 'Aster Vale'],
  ['Tin Roof Symphony', 'The Cardigans Club'],
  ['Low Orbit', 'Satellite Bloom'],
  ['Cottonmouth', 'Delia Crane'],
  ['Signal & Smoke', 'Jonas Hale'],
  ['Aquamarine', 'Soft Parade'],
  ['Static Bloom', 'Mireille Aubert'],
  ['Feverfew', 'The Ember Hours'],
  ['Rivers in Transit', 'Calloway'],
  ['Neon Irrigation', 'Prairie Robotics'],
  ['Winter Citrus', 'Loma Lately'],
  ['Atlas of Small Fires', 'Zephyr Quinn'],
  ['Half-Life Harbor', 'The Hollow Kings'],
  ['Umbrella Theory', 'Noor Aziz'],
  ['Gravel & Gloss', 'Ruth Okonkwo'],
  ['Blue Hour Engine', 'The Departure Doors'],
  ['Cartographers Delight', 'Fern & Fable'],
  ['Still Life with Amps', 'Marcado'],
  ['Slow Meridian', 'Iris Bellamy'],
  ['Concrete Meadow', 'Verdant Trust'],
  ['Marzipan', 'The Sugared Nails'],
  ['Two Kinds of Quiet', 'Harbor & Pine'],
  ['Voltage Garden', 'Odessa Wren'],
  ['Kilowatt Rain', 'The Fading Acts'],
  ['Barclay & Company', 'Theo Marchetti'],
  ['Analog Ghosts', 'The Reel-to-Reel'],
  ['Featherweights', 'Paloma Diaz'],
  ['Lowtide Nocturne', 'The Saltwood'],
  ['Copperline', 'August Hartmann'],
  ['Sundial', 'Wren Assembly'],
  ['Phantom Limb Orchestra', 'Ellis Vane'],
  ['Dry Cell Memory', 'The Battery Season'],
  ['Unsent Postcards', 'Mira Solace'],
  ['Halfframe', 'Northgate'],
  ['Quiet Machines', 'The Quiet Company'],
  ['Sparrow Protocol', 'Dena Farris'],
  ['Thistle & Turntable', 'The Bramble'],
  ['Grey Water Choir', 'Lumen Field'],
  ['Night Shift Radio', 'The Overnight Editors'],
];

const DURATIONS = [
  214, 186, 243, 171, 262, 208, 236, 179, 291, 202, 225, 249, 188, 233, 219, 274, 204, 181,
  257, 196, 244, 228, 172, 239, 211, 268, 197, 226, 284, 190, 252, 183, 221, 246, 205, 272,
  231, 192, 259, 216, 166, 287,
];

export function ensureDemoLibrary(): boolean {
  if (trackCount() > 0) {
    dropDemoLibrary();
    return false;
  }
  upsertTracks(
    DEMO_TRACKS.map(([title, artist], i) => ({
      trackId: `demo-${i.toString().padStart(3, '0')}`,
      title,
      artist,
      album: 'Demo Library',
      artworkUrl: null,
      durationMs: (DURATIONS[i % DURATIONS.length] ?? 210) * 1000,
      addedAt: '2026-06-01T00:00:00.000Z',
    })),
    'demo',
  );
  return true;
}
