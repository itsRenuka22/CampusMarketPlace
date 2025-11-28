package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ReportService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private static final Logger log = LoggerFactory.getLogger(ReportController.class);

    @Autowired
    private ReportService reportService;

    @PostMapping("/{listingId}")
    public ResponseEntity<String> submitReport(@PathVariable String listingId,
                                               @RequestBody Report report,
                                               Authentication authentication,
                                               HttpServletRequest request) {
        try {
            log.debug("Received report submission request for listingId: {}, report: {}", listingId, report);
            
            // Resolve userId from authentication or request body/header
            String userId = null;
            if (authentication != null && authentication.getName() != null) {
                userId = authentication.getName();
                log.debug("Extracted userId from authentication: {}", userId);
            }
            if ((userId == null || userId.isBlank()) && request.getHeader("X-User-ID") != null) {
                userId = request.getHeader("X-User-ID");
                log.debug("Extracted userId from X-User-ID header: {}", userId);
            }
            if ((userId == null || userId.isBlank()) && report.getUserId() != null && !report.getUserId().isBlank()) {
                userId = report.getUserId();
                log.debug("Extracted userId from report body: {}", userId);
            }

            if (userId == null || userId.isBlank()) {
                log.warn("Report submission failed: User ID is required. Authentication: {}, Header: {}, Body: {}", 
                    authentication != null ? authentication.getName() : "null",
                    request.getHeader("X-User-ID"),
                    report.getUserId());
                return ResponseEntity.badRequest().body("User ID is required to submit a report.");
            }

            // Validate reason enum - handle string input if needed
            if (report.getReason() == null) {
                log.warn("Report submission failed: Reason is required for listingId: {}", listingId);
                return ResponseEntity.badRequest().body("Reason is required. Valid reasons: SPAM, FRAUD, INAPPROPRIATE_CONTENT, OTHER");
            }
            
            // Log the reason to help debug enum deserialization issues
            log.debug("Report reason: {}", report.getReason());

            report.setListingId(listingId);
            report.setUserId(userId);

            log.info("Submitting report for listingId: {} by userId: {} with reason: {}", 
                listingId, userId, report.getReason());

            reportService.submitReport(report);
            log.info("Report submitted successfully for listingId: {} by userId: {}", listingId, userId);
            return ResponseEntity.ok("Report submitted successfully.");
        } catch (IllegalArgumentException e) {
            log.error("Invalid argument in report submission: {}", e.getMessage(), e);
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            log.error("Unexpected error submitting report for listingId: {}", listingId, e);
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Failed to submit report. Please try again.");
        }
    }
}
