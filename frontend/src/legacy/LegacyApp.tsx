import { Provider } from 'react-redux';
import { setupStore } from 'app/providers/StoreProvider/config/store';
import App from './app/App';

const store = setupStore();

// The pages of today, until each one is rebuilt. They run inside the router of the new app.
export default function LegacyApp() {
  return (
    <Provider store={store}>
      <App />
    </Provider>
  );
}
