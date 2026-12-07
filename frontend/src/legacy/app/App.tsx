import React, { Suspense } from 'react';
import './styles/index.scss';
import { AppRouter } from 'app/providers/router';

// The layout of the new app (#342) gives the navigation, the skip link and the main region.
// Every style of the old pages is scoped to .ome-legacy, so it never reaches the layout or a CMS page.
function App() {
  return (
    <div className="ome-legacy">
      <Suspense fallback="">
        <AppRouter />
      </Suspense>
    </div>
  );
}

export default App;
