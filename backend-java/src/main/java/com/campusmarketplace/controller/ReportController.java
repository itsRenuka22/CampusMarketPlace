package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    @Autowired
    private ReportService reportService;

    @PostMapping("/{listingId}")
    public ResponseEntity<String> submitReport(@PathVariable String listingId,
                                               @RequestBody Report report,
                                               Authentication authentication,
                                               HttpServletRequest request) {
        try {
            // Resolve userId from authentication or request body/header
            String userId = null;
            if (authentication != null) {
                userId = authentication.getName();
            }
            if ((userId == null || userId.isBlank()) && request.getHeader("X-User-ID") != null) {
                userId = request.getHeader("X-User-ID");
            }
            if ((userId == null || userId.isBlank()) && report.getUserId() != null) {
                userId = report.getUserId();
            }

            if (userId == null || userId.isBlank()) {
                return ResponseEntity.badRequest().body("User ID is required to submit a report.");
            }

            report.setListingId(listingId);
            report.setUserId(userId);

            reportService.submitReport(report);
            return ResponseEntity.ok("Report submitted successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Failed to submit report. Please try again.");
        }
    }
}
