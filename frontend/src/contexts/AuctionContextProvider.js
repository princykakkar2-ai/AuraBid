import React, { createContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  getInitialTeams,
  getInitialPlayers,
  ANTI_SNIPE_SECONDS,
  MAX_SQUAD_SIZE,
  MAX_OVERSEAS_SLOTS,
  formatINRShort,
  makePlayerCardArt
} from '../data/iplData';

export const AuctionContext = createContext();

const INITIAL_TICKER = [
  { id: 't1', type: 'INFO', text: 'WELCOME TO CODE AURA IPL MEGA AUCTION · 6 FRANCHISES · ₹100 CR PURSE EACH' },
  { id: 't2', type: 'INFO', text: 'SQUAD CAP: 25 PLAYERS · OVERSEAS CAP: 8 SLOTS · 10S ANTI-SNIPE TIMER ACTIVE' },
  { id: 't3', type: 'LIVE', text: 'ON THE BLOCK: RISHABH PANT (WK · INDIA) · BASE PRICE ₹2.00 CR' }
];

const AuctionContextProvider = ({ children }) => {
  const [teams, setTeams] = useState(() => getInitialTeams());
  const [players, setPlayers] = useState(() => getInitialPlayers());
  const [currentPlayerId, setCurrentPlayerId] = useState(1);
  const [activeTeamId, setActiveTeamId] = useState('MI');
  const [bids, setBids] = useState([]);
  const [ticker, setTicker] = useState(INITIAL_TICKER);
  const [searchQuery, setSearchQuery] = useState('');

  // Timer & gavel state
  const [secondsLeft, setSecondsLeft] = useState(ANTI_SNIPE_SECONDS);
  const [timerRunning, setTimerRunning] = useState(false);

  // Refs for safe access inside timer interval callbacks and StrictMode double-invocations
  const playersRef = useRef(players);
  const teamsRef = useRef(teams);
  const bidsRef = useRef(bids);
  const currentPlayerIdRef = useRef(currentPlayerId);
  const finalizedPlayerIdsRef = useRef(new Set());
  const nextIdRef = useRef(1);

  useEffect(() => { playersRef.current = players; }, [players]);
  useEffect(() => { teamsRef.current = teams; }, [teams]);
  useEffect(() => { bidsRef.current = bids; }, [bids]);
  useEffect(() => { currentPlayerIdRef.current = currentPlayerId; }, [currentPlayerId]);

  const currentPlayer = useMemo(
    () => players.find((p) => p.id === currentPlayerId) || players[0] || null,
    [players, currentPlayerId]
  );

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeTeamId) || teams[0],
    [teams, activeTeamId]
  );

  const getPlayerBids = useCallback(
    (playerId) => bids.filter((b) => b.playerId === playerId).sort((a, b) => b.amount - a.amount),
    [bids]
  );

  const getLeadingBid = useCallback(
    (playerId) => {
      const list = bids.filter((b) => b.playerId === playerId);
      if (!list.length) return null;
      return list.reduce((max, b) => (b.amount > max.amount ? b : max), list[0]);
    },
    [bids]
  );

  const getTeamById = useCallback(
    (teamId) => teams.find((t) => t.id === teamId) || null,
    [teams]
  );

  const currentLeadingBid = useMemo(
    () => (currentPlayer ? getLeadingBid(currentPlayer.id) : null),
    [currentPlayer, getLeadingBid]
  );

  // Gavel stage derived from player status + leading bid + anti-snipe countdown
  const gavelStage = useMemo(() => {
    if (!currentPlayer) return 'OPEN';
    if (currentPlayer.status === 'SOLD') return 'SOLD';
    if (currentPlayer.status === 'UNSOLD') return 'UNSOLD';
    if (!currentLeadingBid) return timerRunning ? (secondsLeft <= 3 ? 'GOING_TWICE' : secondsLeft <= 6 ? 'GOING_ONCE' : 'OPEN') : 'OPEN';
    if (secondsLeft <= 3) return 'GOING_TWICE';
    if (secondsLeft <= 6) return 'GOING_ONCE';
    return 'BIDDING';
  }, [currentPlayer, currentLeadingBid, secondsLeft, timerRunning]);

  const pushTicker = useCallback((text, type = 'BID') => {
    const id = `tk-${nextIdRef.current++}`;
    setTicker((prev) => [{ id, type, text }, ...prev].slice(0, 12));
  }, []);

  // Validation helper — single source of truth for purse, squad size, overseas slots
  const canTeamBid = useCallback((team, nextBidAmount, player) => {
    if (!team) return { allowed: false, reason: 'Select a franchise' };
    if (!player) return { allowed: false, reason: 'No active player' };
    if (player.status !== 'LIVE') {
      return {
        allowed: false,
        reason: player.status === 'SOLD' ? 'Player already sold' : player.status === 'UNSOLD' ? 'Player went unsold' : 'Put player on stage first'
      };
    }

    const leading = bidsRef.current
      .filter((b) => b.playerId === player.id)
      .reduce((max, b) => (!max || b.amount > max.amount ? b : max), null);
    if (leading && leading.teamId === team.id) {
      return { allowed: false, reason: `${team.shortName} already leads` };
    }
    if (team.squad.length >= MAX_SQUAD_SIZE) {
      return { allowed: false, reason: `Squad full (${MAX_SQUAD_SIZE}/${MAX_SQUAD_SIZE})` };
    }
    if (player.isOverseas && team.overseasCount >= MAX_OVERSEAS_SLOTS) {
      return { allowed: false, reason: `Overseas limit reached (${MAX_OVERSEAS_SLOTS}/${MAX_OVERSEAS_SLOTS})` };
    }
    if (team.purse < nextBidAmount) {
      return { allowed: false, reason: `Insufficient purse (${formatINRShort(team.purse)} left)` };
    }
    return { allowed: true, reason: '' };
  }, []);

  // Finalize gavel hammer (SOLD or UNSOLD) — idempotent under React 19 StrictMode
  const finalizeCurrentPlayer = useCallback(() => {
    const pId = currentPlayerIdRef.current;
    if (finalizedPlayerIdsRef.current.has(pId)) return;

    const player = playersRef.current.find((p) => p.id === pId);
    if (!player || player.status !== 'LIVE') return;

    finalizedPlayerIdsRef.current.add(pId);

    const pBids = bidsRef.current.filter((b) => b.playerId === pId);
    const highest = pBids.length
      ? pBids.reduce((max, b) => (b.amount > max.amount ? b : max), pBids[0])
      : null;

    setTimerRunning(false);
    setSecondsLeft(0);

    if (highest) {
      const winnerTeam = teamsRef.current.find((t) => t.id === highest.teamId);
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === pId
            ? { ...p, status: 'SOLD', soldPrice: highest.amount, soldToTeamId: highest.teamId }
            : p
        )
      );
      setTeams((prev) =>
        prev.map((t) => {
          if (t.id !== highest.teamId) return t;
          const alreadyOwned = t.squad.some((s) => s.id === player.id);
          if (alreadyOwned) return t;
          return {
            ...t,
            purse: Math.max(0, t.purse - highest.amount),
            overseasCount: t.overseasCount + (player.isOverseas ? 1 : 0),
            squad: [
              ...t.squad,
              {
                id: player.id,
                name: player.name,
                role: player.role,
                country: player.country,
                isOverseas: player.isOverseas,
                boughtPrice: highest.amount,
                image: player.image
              }
            ]
          };
        })
      );
      pushTicker(
        `SOLD! ${player.name.toUpperCase()} TO ${winnerTeam ? winnerTeam.name.toUpperCase() : highest.teamId} FOR ${formatINRShort(highest.amount)}`,
        'SOLD'
      );
    } else {
      setPlayers((prev) =>
        prev.map((p) => (p.id === pId ? { ...p, status: 'UNSOLD' } : p))
      );
      pushTicker(`UNSOLD: ${player.name.toUpperCase()} PASSED AT BASE ${formatINRShort(player.basePrice)}`, 'UNSOLD');
    }
  }, [pushTicker]);

  // Countdown tick loop (anti-snipe 10s ring)
  useEffect(() => {
    if (!timerRunning) return undefined;
    if (secondsLeft <= 0) {
      finalizeCurrentPlayer();
      return undefined;
    }
    const id = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(id);
  }, [timerRunning, secondsLeft, finalizeCurrentPlayer]);

  // Place a bid (auto-resets the 10-second anti-snipe ring & starts timer)
  const placeBid = useCallback((teamId, amountLakhs, targetPlayerId = null) => {
    const pId = targetPlayerId || currentPlayerIdRef.current;
    const player = playersRef.current.find((p) => p.id === pId);
    const team = teamsRef.current.find((t) => t.id === teamId);
    if (!player || !team) return false;

    const amount = Math.round(Number(amountLakhs));
    const check = canTeamBid(team, amount, player);
    if (!check.allowed) return false;

    const bidRecord = {
      id: `bid-${nextIdRef.current++}`,
      playerId: player.id,
      teamId: team.id,
      teamName: team.name,
      teamShort: team.shortName,
      teamColor: team.primaryColor,
      amount,
      createdAt: Date.now()
    };

    bidsRef.current = [...bidsRef.current, bidRecord];
    setBids((prev) => [...prev, bidRecord]);
    if (player.id === currentPlayerIdRef.current) {
      setSecondsLeft(ANTI_SNIPE_SECONDS);
      setTimerRunning(true);
    }

    pushTicker(`${team.shortName} BID ${formatINRShort(amount)} FOR ${player.name.toUpperCase()}`, 'BID');
    return true;
  }, [canTeamBid, pushTicker]);

  const placeQuickBid = useCallback((incrementLakhs, targetPlayerId = null) => {
    const pId = targetPlayerId || currentPlayerId;
    const player = players.find((p) => p.id === pId);
    if (!player) return false;
    const leading = getLeadingBid(pId);
    const nextAmount = leading
      ? leading.amount + incrementLakhs
      : incrementLakhs === 0
        ? player.basePrice
        : player.basePrice + incrementLakhs;
    return placeBid(activeTeamId, nextAmount, pId);
  }, [activeTeamId, currentPlayerId, players, getLeadingBid, placeBid]);

  // Select any player to bring onto the Center Stage
  const selectPlayerForStage = useCallback((playerId) => {
    const target = playersRef.current.find((p) => p.id === playerId);
    if (!target) return;

    if (target.status !== 'SOLD') {
      finalizedPlayerIdsRef.current.delete(playerId);
    }

    setPlayers((prev) =>
      prev.map((p) => {
        if (p.id === playerId) {
          return p.status === 'UPCOMING' || p.status === 'UNSOLD'
            ? { ...p, status: 'LIVE' }
            : p;
        }
        // Return previously untouched live player back to UPCOMING
        if (p.status === 'LIVE') {
          return { ...p, status: 'UPCOMING' };
        }
        return p;
      })
    );

    currentPlayerIdRef.current = playerId;
    setCurrentPlayerId(playerId);
    setSecondsLeft(ANTI_SNIPE_SECONDS);
    setTimerRunning(false);
    pushTicker(
      `ON THE BLOCK: ${target.name.toUpperCase()} (${target.role.toUpperCase()} · ${target.country.toUpperCase()}) · BASE ${formatINRShort(target.basePrice)}`,
      'LIVE'
    );
  }, [pushTicker]);

  const nextPlayerOnStage = useCallback(() => {
    const upcoming = playersRef.current.find((p) => p.status === 'UPCOMING');
    if (upcoming) {
      selectPlayerForStage(upcoming.id);
      return;
    }
    const unsold = playersRef.current.find((p) => p.status === 'UNSOLD');
    if (unsold) {
      selectPlayerForStage(unsold.id);
    }
  }, [selectPlayerForStage]);

  const toggleTimer = useCallback(() => {
    if (!currentPlayer || currentPlayer.status !== 'LIVE') return;
    if (!timerRunning && secondsLeft <= 0) {
      setSecondsLeft(ANTI_SNIPE_SECONDS);
    }
    setTimerRunning((prev) => !prev);
  }, [currentPlayer, timerRunning, secondsLeft]);

  const addPlayer = useCallback((playerData) => {
    const name = playerData.name.trim();
    const country = playerData.country.trim() || 'India';
    const isOverseas = country.toLowerCase() !== 'india';
    const parts = name.split(/\s+/);
    const initials = parts.length >= 2
      ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase();
    const jersey = String(playerData.jersey || Math.floor(Math.random() * 90 + 10));
    const role = playerData.role || 'Batter';
    const newPlayer = {
      id: Date.now(),
      name,
      initials,
      jersey,
      country,
      isOverseas,
      role,
      basePrice: Math.max(20, Math.round(Number(playerData.basePrice) || 50)),
      stats: {
        matches: Number(playerData.matches) || 0,
        strikeRate: playerData.strikeRate ? Number(playerData.strikeRate) : null,
        economy: playerData.economy ? Number(playerData.economy) : null
      },
      description: playerData.description || `${role} from ${country} entering the mega auction pool.`,
      image: playerData.image || makePlayerCardArt({ initials, jersey, role, country, isOverseas }),
      status: 'UPCOMING',
      soldPrice: null,
      soldToTeamId: null
    };

    playersRef.current = [...playersRef.current, newPlayer];
    setPlayers((prev) => [...prev, newPlayer]);
    pushTicker(`REGISTERED: ${newPlayer.name.toUpperCase()} (${newPlayer.role.toUpperCase()}) · BASE ${formatINRShort(newPlayer.basePrice)}`, 'INFO');
    return newPlayer;
  }, [pushTicker]);

  const resetAuction = useCallback(() => {
    const initialTeams = getInitialTeams();
    const initialPlayers = getInitialPlayers();
    finalizedPlayerIdsRef.current.clear();
    teamsRef.current = initialTeams;
    playersRef.current = initialPlayers;
    bidsRef.current = [];
    currentPlayerIdRef.current = 1;

    setTeams(initialTeams);
    setPlayers(initialPlayers);
    setBids([]);
    setCurrentPlayerId(1);
    setSecondsLeft(ANTI_SNIPE_SECONDS);
    setTimerRunning(false);
    setTicker(INITIAL_TICKER);
    setSearchQuery('');
  }, []);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.country.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q)
    );
  }, [players, searchQuery]);

  const values = useMemo(() => ({
    teams,
    activeTeamId,
    setActiveTeamId,
    activeTeam,
    players,
    filteredPlayers,
    currentPlayer,
    currentPlayerId,
    currentLeadingBid,
    bids,
    ticker,
    searchQuery,
    setSearchQuery,
    secondsLeft,
    timerRunning,
    gavelStage,
    getPlayerBids,
    getLeadingBid,
    getTeamById,
    canTeamBid,
    placeBid,
    placeQuickBid,
    finalizeCurrentPlayer,
    selectPlayerForStage,
    nextPlayerOnStage,
    toggleTimer,
    addPlayer,
    resetAuction,
    // Compatibility aliases
    auctionItems: filteredPlayers,
    auctionItem: currentPlayer,
    fetchOneAuctionItem: selectPlayerForStage,
    searchAuctionItems: setSearchQuery,
    isDemoMode: true
  }), [
    teams,
    activeTeamId,
    activeTeam,
    players,
    filteredPlayers,
    currentPlayer,
    currentPlayerId,
    currentLeadingBid,
    bids,
    ticker,
    searchQuery,
    secondsLeft,
    timerRunning,
    gavelStage,
    getPlayerBids,
    getLeadingBid,
    getTeamById,
    canTeamBid,
    placeBid,
    placeQuickBid,
    finalizeCurrentPlayer,
    selectPlayerForStage,
    nextPlayerOnStage,
    toggleTimer,
    addPlayer,
    resetAuction
  ]);

  return (
    <AuctionContext value={values}>
      {children}
    </AuctionContext>
  );
};

export default AuctionContextProvider;
