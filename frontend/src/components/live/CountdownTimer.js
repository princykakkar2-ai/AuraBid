import React from 'react';

const CountdownTimer = ({ timer }) => {
  const duration = timer?.durationSeconds || 30;
  const remaining = timer?.secondsRemaining ?? duration;
  const running = Boolean(timer?.running);
  const paused = Boolean(timer?.paused);

  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const ratio = Math.max(0, Math.min(1, remaining / duration));
  const dashOffset = circumference * (1 - ratio);

  const isUrgent = running && remaining <= 10 && remaining > 0;
  const color = remaining === 0
    ? '#EF4444'
    : paused
      ? '#F59E0B'
      : isUrgent
        ? '#EF4444'
        : running
          ? '#10B981'
          : '#FFD700';

  const label = remaining === 0
    ? 'ENDED'
    : paused
      ? 'PAUSED'
      : running
        ? 'LIVE'
        : 'READY';

  return (
    <div className={`ipl-ring-wrap ${isUrgent ? 'is-urgent' : ''}`} aria-live="polite" aria-label={`Countdown timer ${remaining} seconds`}>
      <svg className="ipl-ring-svg" viewBox="0 0 96 96">
        <circle cx="48" cy="48" r={radius} fill="none" stroke="#1E293B" strokeWidth="7" />
        <circle
          cx="48"
          cy="48"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 0.35s linear, stroke 0.25s ease' }}
        />
      </svg>
      <div className="ipl-ring-center">
        <span className="ipl-ring-num" style={{ color }}>{remaining}</span>
        <span className="ipl-ring-lbl">{label}</span>
      </div>
    </div>
  );
};

export default CountdownTimer;
