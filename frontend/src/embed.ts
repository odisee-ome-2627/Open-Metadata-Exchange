import { startOmeInContainers } from './startOmeInContainers';

// ome.js sits in a folder of the node, such as /imls/
startOmeInContainers(new URL('../', import.meta.url).href);
