import type { NextConfig } from 'next';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const libraryEntry = path.resolve(rootDir, '../../core/nes/src/index.ts');
const sharedEntry = path.resolve(rootDir, '../../packages/shared/src/index.ts');

const nextConfig: NextConfig = {
  output: 'standalone',
  outputFileTracingRoot: path.resolve(rootDir, '../..'),
  transpilePackages: ['nes-simulator', '@nes/shared'],
  webpack: (config) => {
    const alias = config.resolve.alias ?? {};
    config.resolve.alias = alias;
    alias['nes-simulator'] = libraryEntry;
    alias['@nes/shared'] = sharedEntry;
    return config;
  },
  turbopack: {
    resolveAlias: {
      'nes-simulator': libraryEntry,
      '@nes/shared': sharedEntry,
    },
  },
  async headers() {
    return [
      {
        source: '/:lang',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
      {
        source: '/:lang/:path*',
        headers: [{ key: 'Cache-Control', value: 'no-cache' }],
      },
    ];
  },
};

export default nextConfig;
