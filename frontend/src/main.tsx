import { mountOme } from '@/app';

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no element with the id root');

// Dockerfile-fe sets data-base-path, because a node serves the app under /imls. A node can
// set data-cms-url to link its library site from the footer.
mountOme(container, { basePath: container.dataset.basePath ?? '/', cmsUrl: container.dataset.cmsUrl });
