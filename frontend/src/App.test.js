import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import App from './App';

describe('Aurabid Priority 1 frontend & IPL demo', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.pushState({}, '', '/');
    global.fetch = jest.fn((url) => {
      if (String(url).includes('/api/auctions/categories')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(['Cricket'])
        });
      }
      if (String(url).includes('/api/auctions/IPL-2026')) {
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve({
              id: 1,
              roomCode: 'IPL-2026',
              title: 'IPL 2026 Mega Auction',
              description: 'Seeded public room',
              defaultBudgetPerParticipant: 100.0,
              hostId: 2,
              hostName: 'Auction Host',
              status: 'UPCOMING',
              isPrivate: false,
              isCurrentUserHost: false,
              currentUserParticipantId: null,
              createdAt: '2026-12-27T08:00:00Z',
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
        status: 200,
        json: () =>
          Promise.resolve([
            {
              id: 1,
              roomCode: 'IPL-2026',
              title: 'IPL 2026 Mega Auction',
              hostName: 'Auction Host',
              status: 'UPCOMING',
              isPrivate: false,
              defaultBudgetPerParticipant: 100.0,
              participantCount: 3,
              totalItems: 5,
              liveItems: 0,
              upcomingItems: 5,
              soldItems: 0,
              createdAt: '2026-12-27T08:00:00Z'
            }
          ])
      });
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('renders Explore Auction Rooms lobby on / with IPL Demo link', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('Explore Auction Rooms')).toBeInTheDocument();
    expect(await screen.findByText('IPL 2026 Mega Auction')).toBeInTheDocument();
    const [demoLink] = screen.getAllByRole('link', { name: /IPL Demo/i });
    expect(demoLink).toHaveAttribute('href', '/demo/ipl');
  });

  test('navigates to /demo/ipl and preserves local simulation banner', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    await screen.findByText('Explore Auction Rooms');
    const [demoLink] = screen.getAllByRole('link', { name: /IPL Demo/i });
    fireEvent.click(demoLink);

    expect(
      await screen.findByText(/Demo Mode: Local simulation only \(not persisted to PostgreSQL\)/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/Franchise Purse Board/i)).toBeInTheDocument();
  });

  test('protected route /newauction redirects unauthenticated user to /login', async () => {
    window.history.pushState({}, '', '/newauction');
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByRole('heading', { name: /Sign In/i })).toBeInTheDocument();
  });

  test('shows 403 access denied when PARTICIPANT tries to visit /host/dashboard', async () => {
    localStorage.setItem('aurabid_jwt_token', 'fake-test-token');
    localStorage.setItem(
      'aurabid_user',
      JSON.stringify({ id: 9, fullName: 'Test Bidder', email: 'b@example.com', role: 'PARTICIPANT' })
    );
    window.history.pushState({}, '', '/host/dashboard');

    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText(/Insufficient Permissions/i)).toBeInTheDocument();
  });

  test('loads public room on /room/IPL-2026 without exposing host controls', async () => {
    window.history.pushState({}, '', '/room/IPL-2026');
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('IPL 2026 Mega Auction')).toBeInTheDocument();
    expect(screen.getByText('Mumbai Titans')).toBeInTheDocument();
    expect(screen.getByText('Rishabh Pant')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hammer/i })).not.toBeInTheDocument();
  });

  test('toggles and persists light/dark theme preference', async () => {
    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    const toggleBtn = await screen.findByRole('button', { name: /Toggle light or dark theme/i });
    fireEvent.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('aurabid_theme')).toBe('light');

    fireEvent.click(toggleBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('aurabid_theme')).toBe('dark');
  });

  test('renders leaderboard page with privacy disclaimer', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            period: 'all',
            disclaimer: 'Total Winning Bid Value represents gross purchase amounts, not profit or earnings.',
            mostItemsWon: [],
            highestWinningBidValue: [],
            mostActiveParticipants: [],
            mostSuccessfulHosts: []
          })
      })
    );
    window.history.pushState({}, '', '/leaderboard');

    render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );

    expect(await screen.findByText('Auction Leaderboard')).toBeInTheDocument();
    expect(await screen.findByText(/gross purchase amounts, not profit or earnings/i)).toBeInTheDocument();
  });
});
