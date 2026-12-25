// IPL Cricket Mega Auction Simulator — Data Model & Constants
// All monetary values are stored as integers in ₹ Lakhs (100 Lakhs = ₹1.00 Crore)
// to eliminate floating-point rounding errors.

export const STARTING_PURSE_LAKHS = 10000; // ₹100.00 Cr
export const MAX_SQUAD_SIZE = 25;
export const MAX_OVERSEAS_SLOTS = 8;
export const ANTI_SNIPE_SECONDS = 10;

export const QUICK_BID_INCREMENTS = [
  { label: '+₹20L', value: 20 },
  { label: '+₹50L', value: 50 },
  { label: '+₹1Cr', value: 100 }
];

export const ROLES = ['Batter', 'Bowler', 'All-Rounder', 'Wicketkeeper'];

export const DEMO_CREDENTIALS = {
  email: 'demo@codeaura.io',
  password: 'password123'
};

export const DEMO_USER = {
  id: 'MI',
  name: 'Mumbai Owner',
  email: DEMO_CREDENTIALS.email,
  teamId: 'MI',
  pictureUrl: ''
};

export const formatINR = (lakhs) => {
  const value = Number(lakhs) || 0;
  if (value >= 100) {
    const cr = value / 100;
    return `₹${cr.toFixed(cr % 1 === 0 ? 0 : 2)} Cr`;
  }
  return `₹${value} L`;
};

export const formatINRShort = (lakhs) => {
  const value = Number(lakhs) || 0;
  if (value >= 100) {
    return `₹${(value / 100).toFixed(2)} Cr`;
  }
  return `₹${value} L`;
};

export const getInitialTeams = () => [
  {
    id: 'MI',
    name: 'Mumbai',
    fullName: 'Mumbai Titans',
    shortName: 'MI',
    primaryColor: '#004BA0',
    secondaryColor: '#D1AB3E',
    textColor: '#FFFFFF',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  },
  {
    id: 'CSK',
    name: 'Chennai',
    fullName: 'Chennai Kings',
    shortName: 'CSK',
    primaryColor: '#FDB913',
    secondaryColor: '#0081E9',
    textColor: '#0A1128',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  },
  {
    id: 'RCB',
    name: 'Bengaluru',
    fullName: 'Bengaluru Challengers',
    shortName: 'RCB',
    primaryColor: '#EC1C24',
    secondaryColor: '#FFD700',
    textColor: '#FFFFFF',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  },
  {
    id: 'KKR',
    name: 'Kolkata',
    fullName: 'Kolkata Knights',
    shortName: 'KKR',
    primaryColor: '#3A225D',
    secondaryColor: '#FFD700',
    textColor: '#FFFFFF',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  },
  {
    id: 'SRH',
    name: 'Hyderabad',
    fullName: 'Hyderabad Risers',
    shortName: 'SRH',
    primaryColor: '#F26522',
    secondaryColor: '#111827',
    textColor: '#FFFFFF',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  },
  {
    id: 'RR',
    name: 'Rajasthan',
    fullName: 'Rajasthan Royals',
    shortName: 'RR',
    primaryColor: '#EA1A85',
    secondaryColor: '#004BA0',
    textColor: '#FFFFFF',
    purse: STARTING_PURSE_LAKHS,
    squad: [],
    overseasCount: 0
  }
];

const roleAccent = {
  Batter: '#FFD700',
  Bowler: '#38BDF8',
  'All-Rounder': '#10B981',
  Wicketkeeper: '#F97316'
};

export const makePlayerCardArt = ({ initials, jersey, role, country, isOverseas }) => {
  const accent = roleAccent[role] || '#FFD700';
  const badgeText = isOverseas ? 'OVERSEAS' : 'INDIA';
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" width="640" height="480">
      <defs>
        <linearGradient id="arenaBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0A1128"/>
          <stop offset="50%" stop-color="#111A36"/>
          <stop offset="100%" stop-color="#070B18"/>
        </linearGradient>
        <radialGradient id="spot" cx="50%" cy="28%" r="58%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.32"/>
          <stop offset="55%" stop-color="#FFD700" stop-opacity="0.06"/>
          <stop offset="100%" stop-color="#0A1128" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="jerseyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <rect width="640" height="480" fill="url(#arenaBg)"/>
      <rect width="640" height="480" fill="url(#spot)"/>
      <!-- Stadium light rays -->
      <polygon points="80,0 190,0 320,480 180,480" fill="#FFD700" fill-opacity="0.03"/>
      <polygon points="560,0 450,0 320,480 460,480" fill="${accent}" fill-opacity="0.04"/>
      <!-- Subtle pitch arc -->
      <circle cx="320" cy="495" r="240" fill="none" stroke="${accent}" stroke-opacity="0.16" stroke-width="2" stroke-dasharray="8 8"/>
      <!-- Giant ghost jersey number -->
      <text x="320" y="210" text-anchor="middle" fill="#FFFFFF" fill-opacity="0.06" font-family="Arial Narrow, Impact, sans-serif" font-weight="900" font-size="220">${jersey}</text>
      <!-- Jersey silhouette -->
      <path d="M220 480 L238 308 L195 270 L248 218 L286 232 Q320 250 354 232 L392 218 L445 270 L402 308 L420 480 Z"
            fill="url(#jerseyGrad)" stroke="${accent}" stroke-opacity="0.55" stroke-width="2.5"/>
      <text x="320" y="346" text-anchor="middle" fill="${accent}" font-family="Arial Narrow, Impact, sans-serif" font-weight="900" font-size="68" letter-spacing="2">${initials}</text>
      <text x="320" y="392" text-anchor="middle" fill="#94A3B8" font-family="sans-serif" font-weight="700" font-size="14" letter-spacing="5">#${jersey}</text>
      <!-- Head silhouette -->
      <circle cx="320" cy="176" r="46" fill="#162038" stroke="${accent}" stroke-opacity="0.65" stroke-width="2.5"/>
      <path d="M286 164 Q320 128 354 164" fill="none" stroke="#FFD700" stroke-opacity="0.4" stroke-width="3" stroke-linecap="round"/>
      <!-- Corner tags -->
      <rect x="24" y="22" width="132" height="28" rx="4" fill="#0A1128" fill-opacity="0.85" stroke="${accent}" stroke-opacity="0.6"/>
      <text x="90" y="41" text-anchor="middle" fill="${accent}" font-family="sans-serif" font-weight="700" font-size="11" letter-spacing="2">${role.toUpperCase()}</text>
      <rect x="492" y="22" width="124" height="28" rx="4" fill="#0A1128" fill-opacity="0.85" stroke="${isOverseas ? '#FFD700' : '#10B981'}" stroke-opacity="0.65"/>
      <text x="554" y="41" text-anchor="middle" fill="${isOverseas ? '#FFD700' : '#10B981'}" font-family="sans-serif" font-weight="700" font-size="11" letter-spacing="2">${badgeText}</text>
      <text x="320" y="454" text-anchor="middle" fill="#E2E8F0" font-family="sans-serif" font-weight="600" font-size="12" letter-spacing="4">${country.toUpperCase()}</text>
    </svg>
  `.trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
};

const makePlayer = ({ id, name, initials, jersey, country, role, basePrice, matches, strikeRate, economy, description }) => {
  const isOverseas = country.toLowerCase() !== 'india';
  return {
    id,
    name,
    initials,
    jersey,
    country,
    isOverseas,
    role,
    basePrice, // ₹ Lakhs
    stats: {
      matches,
      strikeRate,
      economy
    },
    description,
    image: makePlayerCardArt({ initials, jersey, role, country, isOverseas }),
    status: 'UPCOMING', // 'LIVE' | 'UPCOMING' | 'SOLD' | 'UNSOLD'
    soldPrice: null,
    soldToTeamId: null
  };
};

export const getInitialPlayers = () => {
  const pool = [
    makePlayer({
      id: 1,
      name: 'Rishabh Pant',
      initials: 'RP',
      jersey: '17',
      country: 'India',
      role: 'Wicketkeeper',
      basePrice: 200,
      matches: 111,
      strikeRate: 148.9,
      economy: null,
      description: 'Explosive left-handed finisher and marquee captaincy option with fearless stroke play.'
    }),
    makePlayer({
      id: 2,
      name: 'Jasprit Bumrah',
      initials: 'JB',
      jersey: '93',
      country: 'India',
      role: 'Bowler',
      basePrice: 200,
      matches: 133,
      strikeRate: null,
      economy: 7.30,
      description: 'Generational death-overs yorker specialist capable of swinging games in a single over.'
    }),
    makePlayer({
      id: 3,
      name: 'Pat Cummins',
      initials: 'PC',
      jersey: '30',
      country: 'Australia',
      role: 'All-Rounder',
      basePrice: 200,
      matches: 58,
      strikeRate: 152.4,
      economy: 8.75,
      description: 'World-cup winning pace leader who delivers key middle-over breakthroughs and late sixes.'
    }),
    makePlayer({
      id: 4,
      name: 'Jos Buttler',
      initials: 'JB',
      jersey: '63',
      country: 'England',
      role: 'Wicketkeeper',
      basePrice: 200,
      matches: 107,
      strikeRate: 147.5,
      economy: null,
      description: 'Destructive powerplay opener and proven Orange Cap winner under high-pressure chases.'
    }),
    makePlayer({
      id: 5,
      name: 'Hardik Pandya',
      initials: 'HP',
      jersey: '33',
      country: 'India',
      role: 'All-Rounder',
      basePrice: 200,
      matches: 137,
      strikeRate: 145.6,
      economy: 8.95,
      description: 'Premier fast-bowling all-rounder bringing balance, death hitting, and sharp leadership.'
    }),
    makePlayer({
      id: 6,
      name: 'Rashid Khan',
      initials: 'RK',
      jersey: '19',
      country: 'Afghanistan',
      role: 'Bowler',
      basePrice: 200,
      matches: 121,
      strikeRate: 162.8,
      economy: 6.82,
      description: 'Elite leg-spinner dominating T20 leagues worldwide with razor-sharp googly variations.'
    }),
    makePlayer({
      id: 7,
      name: 'Suryakumar Yadav',
      initials: 'SY',
      jersey: '63',
      country: 'India',
      role: 'Batter',
      basePrice: 200,
      matches: 150,
      strikeRate: 145.3,
      economy: null,
      description: '360-degree middle-order match-winner renowned for accelerating from ball one.'
    }),
    makePlayer({
      id: 8,
      name: 'Kagiso Rabada',
      initials: 'KR',
      jersey: '25',
      country: 'South Africa',
      role: 'Bowler',
      basePrice: 150,
      matches: 80,
      strikeRate: null,
      economy: 8.48,
      description: 'Express pace spearhead boasting one of the finest strike rates in T20 history.'
    }),
    makePlayer({
      id: 9,
      name: 'Nicholas Pooran',
      initials: 'NP',
      jersey: '29',
      country: 'West Indies',
      role: 'Wicketkeeper',
      basePrice: 150,
      matches: 76,
      strikeRate: 162.3,
      economy: null,
      description: 'Six-hitting southpaw capable of dismantling spin and pace attacks in the slog overs.'
    }),
    makePlayer({
      id: 10,
      name: 'Shubman Gill',
      initials: 'SG',
      jersey: '77',
      country: 'India',
      role: 'Batter',
      basePrice: 200,
      matches: 103,
      strikeRate: 135.7,
      economy: null,
      description: 'Classical top-order anchor with effortless timing and proven franchise consistency.'
    }),
    makePlayer({
      id: 11,
      name: 'Mitchell Starc',
      initials: 'MS',
      jersey: '56',
      country: 'Australia',
      role: 'Bowler',
      basePrice: 200,
      matches: 41,
      strikeRate: null,
      economy: 8.21,
      description: 'Left-arm swing sensation who shatters powerplays and thrives in knockout finals.'
    }),
    makePlayer({
      id: 12,
      name: 'Ravindra Jadeja',
      initials: 'RJ',
      jersey: '08',
      country: 'India',
      role: 'All-Rounder',
      basePrice: 200,
      matches: 240,
      strikeRate: 129.7,
      economy: 7.62,
      description: 'Iconic three-dimensional asset: economical left-arm spin, clutch finishing, electric fielding.'
    })
  ];

  // Put the marquee opener straight onto the center stage!
  pool[0].status = 'LIVE';
  return pool;
};
