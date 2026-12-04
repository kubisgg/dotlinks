import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/**/*.test.js'],
    // A zone with DST, so date tests also cover the clock change. CI runs in UTC.
    env: { TZ: 'Europe/Warsaw' },
  },
});
