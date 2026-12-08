import { act } from '@testing-library/react';
import { mountOme } from './mountOme';

describe('mountOme', () => {
  test('renders into the given element only, and the returned function removes it again', async () => {
    const container = document.createElement('div');
    document.body.append(container);
    const bodyChildren = document.body.childElementCount;

    let unmount = () => {};
    await act(async () => {
      unmount = mountOme(container, { basePath: '/' });
    });
    expect(container.childElementCount).toBeGreaterThan(0);
    // ScopedCssBaseline, not CssBaseline: the styles stay inside the container
    expect(container.querySelector('.MuiScopedCssBaseline-root')).not.toBeNull();

    act(() => unmount());
    expect(container.childElementCount).toBe(0);
    expect(document.body.childElementCount).toBe(bodyChildren);
    container.remove();
  });

  test('refuses a base path without its leading slash', () => {
    expect(() => mountOme(document.createElement('div'), { basePath: 'imls' })).toThrow('must start with /');
  });
});
