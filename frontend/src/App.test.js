import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

describe('Aurabid multi-room platform & IPL demo', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/api/auctions/IPL-2026')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              id: 1,
              roomCode: 'IPL-2026',
              title: 'IPL 2026 Mega Auction',
              defaultBudgetPerParticipant: 100.0,
              participants: [
                { id: 1, name: 'Mumbai Titans', initialBudget: 100, remainingBudget: 100 }
              ],
              activeItem: null,
              upcomingItems: [
                { id: 10, name: 'Rishabh Pant', categoryOrRole: 'Wicketkeeper', basePrice: 2.0, status: 'UPCOMING' }
              ],
              soldItems: [],
              unsoldItems: [],
              recentBids: []
            })
        });
      }
      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve([
            {
              id: 1,
              roomCode: 'IPL-2026',
              title: 'IPL 2026 Mega Auction',
              defaultBudgetPerParticipant: 100.0,
              participantCount: 3,
              totalItems: 5,
              liveItems: 0,
              upcomingItems: 5,
              soldItems: 0
            }
          ])
      });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders multi-room lobby on / with seeded room and IPL Demo link', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('Active Auction Rooms')).toBeInTheDocument();
    expect(await screen.findByText('IPL 2026 Mega Auction')).toBeInTheDocument();
    const demoLinks = screen.getAllByRole('link', { name: /IPL Demo/i });
    expect(demoLinks.length).toBeGreaterThan(0);
    expect(demoLinks[0]).toHaveAttribute('href', '/demo/ipl');
  });

  test('navigates to /demo/ipl and preserves local simulation banner', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    await screen.findByText('Active Auction Rooms');
    const [demoLink] = screen.getAllByRole('link', { name: /IPL Demo/i });
    fireEvent.click(demoLink);

    expect(
      await screen.findByText(/Demo Mode: Local simulation only \(not persisted to PostgreSQL\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Franchise Purse Board/i)).toBeInTheDocument();
  });

  test('loads live room snapshot on /room/IPL-2026', async () => {
    window.history.pushState({}, '', '/room/IPL-2026');
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('IPL 2026 Mega Auction')).toBeInTheDocument();
    expect(screen.getByText('Mumbai Titans')).toBeInTheDocument();
    expect(screen.getByText('Rishabh Pant')).toBeInTheDocument();
  });

  test('renders Create Auction Room form on /newauction without auth redirect', async () => {
    window.history.pushState({}, '', '/newauction');
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByRole('heading', { name: /Create Auction Room/i })).toBeInTheDocument();
  });
});
