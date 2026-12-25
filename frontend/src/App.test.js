import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import App from './App';

describe('Aurabid routing and React 19 upgrade', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(''),
        json: () => Promise.resolve([])
      })
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders backend-backed homepage on / with IPL Demo navigation link', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('Active Auctions')).toBeInTheDocument();
    const demoLinks = screen.getAllByRole('link', { name: /IPL Demo/i });
    expect(demoLinks.length).toBeGreaterThan(0);
    expect(demoLinks[0]).toHaveAttribute('href', '/demo/ipl');
  });

  test('navigates to /demo/ipl and shows scoped local simulation banner', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    await screen.findByText('Active Auctions');
    const [demoLink] = screen.getAllByRole('link', { name: /IPL Demo/i });
    fireEvent.click(demoLink);

    expect(
      await screen.findByText(/Demo Mode: Local simulation only \(not persisted to PostgreSQL\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Franchise Purse Board/i)).toBeInTheDocument();
  });

  test('static auth route /user-login is not intercepted by /:id', async () => {
    window.history.pushState({}, '', '/user-login');

    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
    });
  });

  test('protected route /newauction redirects unauthenticated users to /user-login', async () => {
    window.history.pushState({}, '', '/newauction');

    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
    });
  });
});
