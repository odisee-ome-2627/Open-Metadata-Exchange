import { mountOme } from '@/app';

const container = document.getElementById('root');
if (!container) throw new Error('index.html has no element with the id root');

// Dockerfile-fe sets data-base-path, because a node serves the app under /imls. With
// data-cms-url the footer links to that library site (nothing sets it yet).
mountOme(container, { basePath: container.dataset.basePath ?? '/', cmsUrl: container.dataset.cmsUrl });
