package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/reports")
public class ReportController {

    @Autowired
    private ReportService reportService;

    /**
     * Submit a new report for a specific listing.
     */
    @PostMapping("/{listingId}")
    public ResponseEntity<String> submitReport(
            @PathVariable String listingId,
            @RequestBody ReportSubmissionRequest request) {
        try {
            if (request.getUserId() == null || request.getUserId().isEmpty()) {
                return ResponseEntity.badRequest().body("User ID is required.");
            }
            if (request.getReason() == null || request.getReason().isEmpty()) {
                return ResponseEntity.badRequest().body("Reason is required.");
            }

            // Create report entity
            Report report = new Report();
            report.setListingId(listingId);
            report.setUserId(request.getUserId());
            report.setReason(request.getReason());
            report.setNotes(request.getNotes());
            report.setEvidenceUrl(request.getEvidenceUrl());
            report.setReporterEmail("user@example.com"); // TODO: Replace with actual logged-in user's email
            report.setStatus("PENDING");
            report.setCreatedAt(LocalDateTime.now());
            report.setUpdatedAt(LocalDateTime.now());
            report.setEntityType("LISTING");
            report.setDescription("Report for listing: " + listingId);

            reportService.submitReport(report);
            return ResponseEntity.ok("Report submitted successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(500).body("Failed to submit report. Please try again.");
        }
    }

    /**
     * Get all reports submitted by a specific user.
     */
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Report>> getUserReports(@PathVariable String userId) {
        return ResponseEntity.ok(reportService.getReportsByUser(userId));
    }

    /**
     * Get all reports (admin or debug use).
     */
    @GetMapping
    public ResponseEntity<List<Report>> getAllReports() {
        return ResponseEntity.ok(reportService.getAllReports());
    }

    /**
     * Resolve a report (admin action).
     */
    @PostMapping("/{reportId}/resolve")
    public ResponseEntity<String> resolveReport(@PathVariable String reportId, @RequestParam String adminId) {
        try {
            reportService.resolveReport(reportId, adminId);
            return ResponseEntity.ok("Report resolved successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /**
     * Dismiss a report (admin action).
     */
    @PostMapping("/{reportId}/dismiss")
    public ResponseEntity<String> dismissReport(@PathVariable String reportId, @RequestParam String adminId) {
        try {
            reportService.dismissReport(reportId, adminId);
            return ResponseEntity.ok("Report dismissed successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /**
     * DTO (Data Transfer Object) used for incoming report requests.
     */
    public static class ReportSubmissionRequest {
        private String userId;
        private String reason;
        private String notes;
        private String evidenceUrl;

        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }

        public String getReason() { return reason; }
        public void setReason(String reason) { this.reason = reason; }

        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }

        public String getEvidenceUrl() { return evidenceUrl; }
        public void setEvidenceUrl(String evidenceUrl) { this.evidenceUrl = evidenceUrl; }
    }
}
