// Lighthouse measures in a lab, so it has no INP. Total blocking time is its stand-in for INP:
// both grow with long tasks on the main thread.
module.exports = {
  ci: {
    collect: {
      startServerCommand: 'node e2e/serve.mjs',
      startServerReadyPattern: 'e2e server on',
      url: ['http://localhost:4100/accessibility'],
      numberOfRuns: 3,
    },
    assert: {
      assertions: {
        'largest-contentful-paint': ['error', { maxNumericValue: 2500 }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1 }],
        'total-blocking-time': ['error', { maxNumericValue: 200 }],
      },
    },
    upload: { target: 'filesystem', outputDir: 'lighthouse' },
  },
};
