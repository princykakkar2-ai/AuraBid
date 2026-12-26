package com.aura.aurabid.dto;

import java.time.Instant;
import java.util.List;

public record AuctionEvent(
        String type,
        String roomCode,
        AuctionItemResponse item,
        ParticipantResponse participant,
        List<BidRecordResponse> recentBids,
        String message,
        Instant timestamp
) {
}
