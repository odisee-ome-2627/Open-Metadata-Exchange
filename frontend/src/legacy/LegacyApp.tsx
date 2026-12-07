import { Provider } from 'react-redux';
import { setupStore } from 'app/providers/StoreProvider/config/store';
import App from './app/App';

const store = setupStore();

// Runs inside the router of the new app, so it has no router of its own.
export default function LegacyApp() {
  return (
    <Provider store={store}>
      <App />
    </Provider>
  );
}
