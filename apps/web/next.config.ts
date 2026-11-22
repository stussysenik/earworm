import type { NextConfig } from 'next';

const config: NextConfig = {
  transpilePackages: [
    '@earworm/api',
    '@earworm/core',
    '@earworm/db',
    '@earworm/spotify',
    '@earworm/ui',
  ],
};

export default config;
