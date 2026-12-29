package com.aura.aurabid.service;

import com.aura.aurabid.dto.AuctionEvent;
import com.aura.aurabid.dto.TimerSnapshot;
import jakarta.annotation.PreDestroy;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;
import java.util.function.BiConsumer;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuctionTimerService {

    private final SimpMessagingTemplate messagingTemplate;

    @Value("${aurabid.auction.timer-seconds:30}")
    private int defaultDurationSeconds;

    private final ScheduledExecutorService scheduler = Executors.newScheduledThreadPool(2, r -> {
        Thread t = new Thread(r, "aurabid-timer");
        t.setDaemon(true);
        return t;
    });

    private final Map<String, RoomTimerState> timers = new ConcurrentHashMap<>();
    private volatile BiConsumer<String, Long> onTimerExpiredCallback;

    public void registerExpirationCallback(BiConsumer<String, Long> callback) {
        this.onTimerExpiredCallback = callback;
    }

    public int getDefaultDurationSeconds() {
        return defaultDurationSeconds;
    }

    public TimerSnapshot getSnapshot(String roomCode) {
        RoomTimerState state = timers.get(normalize(roomCode));
        if (state == null) {
            return new TimerSnapshot(null, defaultDurationSeconds, defaultDurationSeconds, false, false);
        }
        synchronized (state) {
            return state.toSnapshot();
        }
    }

    public boolean isExpired(String roomCode) {
        RoomTimerState state = timers.get(normalize(roomCode));
        if (state == null) {
            return false;
        }
        synchronized (state) {
            return state.expired;
        }
    }

    public boolean isPaused(String roomCode) {
        RoomTimerState state = timers.get(normalize(roomCode));
        if (state == null) {
            return false;
        }
        synchronized (state) {
            return state.paused;
        }
    }

    public TimerSnapshot startTimer(String roomCode, Long itemId) {
        return startOrReset(roomCode, itemId, "TIMER_STARTED",
                "Countdown started (" + defaultDurationSeconds + "s)");
    }

    public TimerSnapshot resetOnBid(String roomCode, Long itemId) {
        return startOrReset(roomCode, itemId, "TIMER_RESET",
                "Timer reset to " + defaultDurationSeconds + "s after new bid");
    }

    public TimerSnapshot initializeReady(String roomCode, Long itemId) {
        String key = normalize(roomCode);
        cancelExisting(key);
        RoomTimerState state = new RoomTimerState(itemId, defaultDurationSeconds);
        timers.put(key, state);
        return state.toSnapshot();
    }

    public TimerSnapshot pauseTimer(String roomCode) {
        String key = normalize(roomCode);
        RoomTimerState state = timers.get(key);
        if (state == null) {
            return new TimerSnapshot(null, defaultDurationSeconds, defaultDurationSeconds, false, false);
        }
        TimerSnapshot snapshot;
        synchronized (state) {
            if (!state.running) {
                return state.toSnapshot();
            }
            if (state.future != null) {
                state.future.cancel(false);
                state.future = null;
            }
            state.running = false;
            state.paused = true;
            snapshot = state.toSnapshot();
        }
        broadcastTimer(key, "TIMER_PAUSED", snapshot, "Auction timer paused by host");
        return snapshot;
    }

    public TimerSnapshot resumeTimer(String roomCode) {
        String key = normalize(roomCode);
        RoomTimerState state = timers.get(key);
        if (state == null) {
            return new TimerSnapshot(null, defaultDurationSeconds, defaultDurationSeconds, false, false);
        }
        TimerSnapshot snapshot;
        synchronized (state) {
            if (state.expired || state.secondsRemaining <= 0) {
                return state.toSnapshot();
            }
            if (state.running) {
                return state.toSnapshot();
            }
            state.paused = false;
            state.running = true;
            scheduleTickLocked(key, state);
            snapshot = state.toSnapshot();
        }
        broadcastTimer(key, "TIMER_RESUMED", snapshot, "Auction timer resumed (" + snapshot.secondsRemaining() + "s left)");
        return snapshot;
    }

    public void stopTimer(String roomCode) {
        cancelExisting(normalize(roomCode));
    }

    private TimerSnapshot startOrReset(String roomCode, Long itemId, String eventType, String message) {
        String key = normalize(roomCode);
        RoomTimerState state = timers.compute(key, (k, existing) -> {
            if (existing == null) {
                return new RoomTimerState(itemId, defaultDurationSeconds);
            }
            synchronized (existing) {
                if (existing.future != null) {
                    existing.future.cancel(false);
                    existing.future = null;
                }
                existing.itemId = itemId;
                existing.durationSeconds = defaultDurationSeconds;
                existing.secondsRemaining = defaultDurationSeconds;
                existing.paused = false;
                existing.expired = false;
                return existing;
            }
        });

        TimerSnapshot snapshot;
        synchronized (state) {
            state.running = true;
            state.paused = false;
            state.expired = false;
            scheduleTickLocked(key, state);
            snapshot = state.toSnapshot();
        }

        if ("TIMER_STARTED".equals(eventType)) {
            broadcastTimer(key, eventType, snapshot, message);
        }
        return snapshot;
    }

    private void scheduleTickLocked(String roomKey, RoomTimerState state) {
        if (state.future != null) {
            state.future.cancel(false);
        }
        state.future = scheduler.scheduleAtFixedRate(() -> onTick(roomKey, state), 1, 1, TimeUnit.SECONDS);
    }

    private void onTick(String roomKey, RoomTimerState state) {
        TimerSnapshot snapshot;
        boolean expiredNow = false;
        Long expiredItemId = null;

        synchronized (state) {
            if (!state.running || state.paused || state.expired) {
                return;
            }
            state.secondsRemaining = Math.max(0, state.secondsRemaining - 1);
            if (state.secondsRemaining == 0) {
                state.running = false;
                state.expired = true;
                expiredNow = true;
                expiredItemId = state.itemId;
                if (state.future != null) {
                    state.future.cancel(false);
                    state.future = null;
                }
            }
            snapshot = state.toSnapshot();
        }

        broadcastTimer(roomKey, "TIMER_TICK", snapshot,
                expiredNow ? "Time is up! Finalizing item..." : null);

        if (expiredNow && onTimerExpiredCallback != null && expiredItemId != null) {
            try {
                onTimerExpiredCallback.accept(roomKey, expiredItemId);
            } catch (Exception ex) {
                log.error("Failed to auto-finalize expired item {} in room {}: {}",
                        expiredItemId, roomKey, ex.getMessage());
            }
        }
    }

    private void cancelExisting(String roomKey) {
        RoomTimerState removed = timers.remove(roomKey);
        if (removed != null) {
            synchronized (removed) {
                removed.running = false;
                if (removed.future != null) {
                    removed.future.cancel(false);
                    removed.future = null;
                }
            }
        }
    }

    private void broadcastTimer(String roomCode, String type, TimerSnapshot snapshot, String message) {
        messagingTemplate.convertAndSend("/topic/auction/" + roomCode, new AuctionEvent(
                type,
                roomCode,
                null,
                null,
                null,
                snapshot,
                message,
                Instant.now()
        ));
    }

    private String normalize(String roomCode) {
        return roomCode == null ? "" : roomCode.trim().toUpperCase();
    }

    @PreDestroy
    public void shutdown() {
        timers.values().forEach(state -> {
            synchronized (state) {
                if (state.future != null) {
                    state.future.cancel(false);
                }
            }
        });
        timers.clear();
        scheduler.shutdownNow();
    }

    private static final class RoomTimerState {
        Long itemId;
        int durationSeconds;
        int secondsRemaining;
        boolean running;
        boolean paused;
        boolean expired;
        ScheduledFuture<?> future;

        RoomTimerState(Long itemId, int durationSeconds) {
            this.itemId = itemId;
            this.durationSeconds = durationSeconds;
            this.secondsRemaining = durationSeconds;
            this.running = false;
            this.paused = false;
            this.expired = false;
        }

        TimerSnapshot toSnapshot() {
            return new TimerSnapshot(itemId, durationSeconds, secondsRemaining, running, paused);
        }
    }
}
