import React, { Suspense } from 'react';
import './styles/index.scss';
import { AppRouter } from 'app/providers/router';

// The layout of the new app (#342) gives the navigation, the skip link and <main>. The class
// ome-legacy scopes the CSS of the old pages: a CMS page may well have its own .app.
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
