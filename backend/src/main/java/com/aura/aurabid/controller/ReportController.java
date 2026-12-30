package com.aura.aurabid.controller;

import com.aura.aurabid.config.OpenApiConfig;
import com.aura.aurabid.security.CustomUserDetails;
import com.aura.aurabid.service.PdfReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auctions/{roomCode}/report")
@RequiredArgsConstructor
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME)
@Tag(name = "Reports", description = "Downloadable PDF auction reports for completed rooms")
public class ReportController {

    private final PdfReportService pdfReportService;

    @GetMapping(value = "/pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    @Operation(summary = "Download completed auction report as PDF (host or ADMIN only)")
    public ResponseEntity<byte[]> downloadPdf(
            @PathVariable String roomCode,
            @AuthenticationPrincipal CustomUserDetails currentUser
    ) {
        byte[] pdf = pdfReportService.generateCompletedRoomReport(roomCode, currentUser);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment()
                .filename("aurabid-report-" + roomCode.toUpperCase() + ".pdf")
                .build());
        return ResponseEntity.ok().headers(headers).body(pdf);
    }
}
