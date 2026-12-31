package com.aura.aurabid.service;

import com.aura.aurabid.entity.AuctionItem;
import com.aura.aurabid.entity.AuctionRoom;
import com.aura.aurabid.entity.BidRecord;
import com.aura.aurabid.entity.ItemStatus;
import com.aura.aurabid.entity.Participant;
import com.aura.aurabid.entity.Role;
import com.aura.aurabid.entity.RoomStatus;
import com.aura.aurabid.exception.InvalidRequestException;
import com.aura.aurabid.exception.ResourceNotFoundException;
import com.aura.aurabid.exception.UnauthorizedHostException;
import com.aura.aurabid.repository.AuctionItemRepository;
import com.aura.aurabid.repository.AuctionRoomRepository;
import com.aura.aurabid.repository.BidRecordRepository;
import com.aura.aurabid.repository.ParticipantRepository;
import com.aura.aurabid.security.CustomUserDetails;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.List;

@Service
@RequiredArgsConstructor
public class PdfReportService {

    private final AuctionRoomRepository roomRepository;
    private final AuctionItemRepository itemRepository;
    private final ParticipantRepository participantRepository;
    private final BidRecordRepository bidRecordRepository;

    @Transactional(readOnly = true)
    public byte[] generateCompletedRoomReport(String roomCode, CustomUserDetails currentUser) {
        AuctionRoom room = roomRepository.findByRoomCodeIgnoreCase(roomCode.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Auction room not found: " + roomCode));

        boolean isAdmin = currentUser.getRole() == Role.ADMIN;
        boolean isHost = room.getHost().getId().equals(currentUser.getId());
        if (!isAdmin && !isHost) {
            throw new UnauthorizedHostException("Only the room host or ADMIN can download auction reports");
        }

        if (room.getStatus() != RoomStatus.COMPLETED) {
            throw new InvalidRequestException("PDF reports can only be generated for COMPLETED auction rooms");
        }

        List<AuctionItem> items = itemRepository.findByRoomIdOrderByQueueOrderAscIdAsc(room.getId());
        List<Participant> participants = participantRepository.findByRoomIdOrderByIdAsc(room.getId());
        List<BidRecord> bids = bidRecordRepository.findByRoomIdOrderByPlacedAtDescIdDesc(room.getId());

        BigDecimal totalTransactionValue = BigDecimal.ZERO;
        for (AuctionItem item : items) {
            BigDecimal soldPrice = item.getSoldPrice();
            if (item.getStatus() == ItemStatus.SOLD && soldPrice != null) {
                totalTransactionValue = totalTransactionValue.add(soldPrice);
            }
        }

        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Document doc = new Document(PageSize.A4, 36, 36, 40, 40);
            PdfWriter.getInstance(doc, out);
            doc.open();

            Font titleFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, new Color(15, 23, 42));
            Font headingFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 12, new Color(30, 58, 138));
            Font bodyFont = FontFactory.getFont(FontFactory.HELVETICA, 10, Color.DARK_GRAY);

            Paragraph title = new Paragraph("Aurabid – Completed Auction Report", titleFont);
            title.setAlignment(Element.ALIGN_LEFT);
            doc.add(title);
            doc.add(new Paragraph(" "));

            // Room details
            doc.add(new Paragraph("Room: " + room.getTitle() + " (" + room.getRoomCode() + ")", bodyFont));
            doc.add(new Paragraph("Category: " + room.getCategory(), bodyFont));
            doc.add(new Paragraph("Host: " + room.getHostName(), bodyFont));
            doc.add(new Paragraph("Status: " + room.getStatus() + " | Created: " + room.getCreatedAt()
                    + (room.getClosedAt() != null ? " | Closed: " + room.getClosedAt() : ""), bodyFont));
            doc.add(new Paragraph("Total Transaction Value: " + totalTransactionValue, headingFont));
            doc.add(new Paragraph(" "));

            // Items table
            doc.add(new Paragraph("Auction Items Summary", headingFont));
            doc.add(new Paragraph(" "));
            PdfPTable itemTable = new PdfPTable(5);
            itemTable.setWidthPercentage(100);
            addHeaderRow(itemTable, "Item", "Category", "Status", "Winner", "Final Price");
            for (AuctionItem item : items) {
                itemTable.addCell(cell(item.getName(), bodyFont));
                itemTable.addCell(cell(item.getCategoryOrRole(), bodyFont));
                itemTable.addCell(cell(item.getStatus().name(), bodyFont));
                itemTable.addCell(cell(item.getWinner() != null ? item.getWinner().getName() : "—", bodyFont));
                itemTable.addCell(cell(item.getSoldPrice() != null ? item.getSoldPrice().toString() : "—", bodyFont));
            }
            doc.add(itemTable);
            doc.add(new Paragraph(" "));

            // Participant summary
            doc.add(new Paragraph("Participant Summary", headingFont));
            doc.add(new Paragraph(" "));
            PdfPTable pTable = new PdfPTable(4);
            pTable.setWidthPercentage(100);
            addHeaderRow(pTable, "Participant", "Initial Budget", "Remaining", "Spent");
            for (Participant p : participants) {
                BigDecimal spent = p.getInitialBudget().subtract(p.getRemainingBudget());
                pTable.addCell(cell(p.getName(), bodyFont));
                pTable.addCell(cell(p.getInitialBudget().toString(), bodyFont));
                pTable.addCell(cell(p.getRemainingBudget().toString(), bodyFont));
                pTable.addCell(cell(spent.toString(), bodyFont));
            }
            doc.add(pTable);
            doc.add(new Paragraph(" "));

            // Bid history
            doc.add(new Paragraph("Bid History (" + bids.size() + " records)", headingFont));
            doc.add(new Paragraph(" "));
            PdfPTable bTable = new PdfPTable(4);
            bTable.setWidthPercentage(100);
            addHeaderRow(bTable, "Item", "Participant", "Amount", "Timestamp");
            for (BidRecord b : bids) {
                bTable.addCell(cell(b.getItem().getName(), bodyFont));
                bTable.addCell(cell(b.getParticipant().getName(), bodyFont));
                bTable.addCell(cell(b.getBidAmount().toString(), bodyFont));
                bTable.addCell(cell(b.getPlacedAt().toString(), bodyFont));
            }
            doc.add(bTable);

            doc.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to generate PDF report", ex);
        }
    }

    private void addHeaderRow(PdfPTable table, String... headers) {
        Font headerFont = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 10, Color.WHITE);
        for (String h : headers) {
            PdfPCell c = new PdfPCell(new Phrase(h, headerFont));
            c.setBackgroundColor(new Color(15, 23, 42));
            c.setPadding(6);
            table.addCell(c);
        }
    }

    private PdfPCell cell(String text, Font font) {
        PdfPCell c = new PdfPCell(new Phrase(text != null ? text : "", font));
        c.setPadding(5);
        return c;
    }
}
