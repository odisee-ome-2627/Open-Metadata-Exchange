import { readFileSync, writeFileSync } from 'node:fs';

const FILE = 'src/app/app-routes.ts';
const NOT_FOUND = "      { path: '**', pathMatch: 'full', component: ThemedPageNotFoundComponent";

let routes = readFileSync(FILE, 'utf8');
if (!routes.includes(NOT_FOUND)) throw new Error(`${FILE} changed: no page-not-found route to put /ome before`);
routes = `import { OmePageComponent, omePath } from './ome-page/ome-page.component';\n${routes}`.replace(
  NOT_FOUND,
  `      { matcher: omePath, component: OmePageComponent },\n${NOT_FOUND}`,
);
writeFileSync(FILE, routes);
