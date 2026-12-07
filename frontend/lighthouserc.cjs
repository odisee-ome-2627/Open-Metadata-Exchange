module.exports = {
  ci: {
    collect: {
      startServerCommand: 'E2E_RECORDING=e2e/har/desktop/explore-lists-every-channel-of-the-node.har node e2e/serve.mjs',
      startServerReadyPattern: 'e2e server on',
      url: ['http://localhost:4100/accessibility', 'http://localhost:4100/explore'],
      numberOfRuns: 5,
    },
    assert: {
      assertions: {
        'largest-contentful-paint': ['error', { maxNumericValue: 2500, aggregationMethod: 'median-run' }],
        'cumulative-layout-shift': ['error', { maxNumericValue: 0.1, aggregationMethod: 'median-run' }],
        'total-blocking-time': ['error', { maxNumericValue: 200, aggregationMethod: 'median-run' }],
      },
    },
    upload: { target: 'filesystem', outputDir: 'lighthouse' },
  },
};
