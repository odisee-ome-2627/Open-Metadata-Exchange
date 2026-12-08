import App from './app/App';

// Runs inside the router of the new app, so it has no router of its own.
export default function LegacyApp() {
  return <App />;
}
