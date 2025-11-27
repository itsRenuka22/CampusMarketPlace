package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ReportService;
import com.campusmarketplace.service.ListingService;
import org.springframework.security.core.Authentication;
import org.springframework.http.HttpStatus;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.List;

@RestController
@RequestMapping("/api/admin/reports")
public class AdminReportController {

    @Autowired
    private ReportService reportService;

    @Autowired
    private ListingService listingService;

    @GetMapping
    public ResponseEntity<List<Report>> getReports(
        @RequestParam(required = false) String status,
        @RequestParam(required = false) String reason,
        @RequestParam(required = false) String listingId) {

        try {
            List<Report> reports;

            if (status != null && !status.isEmpty()) {
                reports = reportService.getReportsByStatus(status.trim().toUpperCase());
            } else if (reason != null && !reason.isEmpty()) {
                try {
                    // safe enum parsing
                    Report.Reason enumReason = null;
                    for (Report.Reason r : Report.Reason.values()) {
                        if (r.name().equalsIgnoreCase(reason.replace("-", "_").replace(" ", "_"))) {
                            enumReason = r;
                            break;
                        }
                    }
                    if (enumReason == null) {
                        return ResponseEntity.badRequest().body(Collections.emptyList());
                    }
                    reports = reportService.getReportsByReason(enumReason);
                } catch (Exception ex) {
                    return ResponseEntity.badRequest().body(Collections.emptyList());
                }
            } else if (listingId != null && !listingId.isBlank()) {
                reports = reportService.getReportsByListing(listingId);
            } else {
                reports = reportService.getAllReports();
            }

            return ResponseEntity.ok(reports);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body(Collections.emptyList());
        }
    }

    @PostMapping("/{reportId}/dismiss")
    public ResponseEntity<String> dismissReport(@PathVariable Long reportId) {
        try {
            Report report = reportService.getReportById(reportId);
            report.setStatus("DISMISSED");
            reportService.updateReport(report);
            return ResponseEntity.ok("Report dismissed successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Failed to dismiss report. Please try again.");
        }
    }

    @PostMapping("/{reportId}/resolve")
    public ResponseEntity<String> resolveReport(@PathVariable Long reportId) {
        try {
            Report report = reportService.getReportById(reportId);
            report.setStatus("RESOLVED");
            reportService.updateReport(report);
            return ResponseEntity.ok("Report resolved successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Failed to resolve report. Please try again.");
        }
    }

    @GetMapping("/all")
    public ResponseEntity<List<Report>> getAllReports() {
        try {
            List<Report> allReports = reportService.getAllReports();
            return ResponseEntity.ok(allReports);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body(Collections.emptyList());
        }
    }

    @PostMapping("/{listingId}")
    public ResponseEntity<String> submitReport(
            @PathVariable String listingId,
            @RequestBody Report report) {
        try {
            // Log incoming request for debugging
            System.out.println("[AdminReportController] submitReport called with listingId=" + listingId + ", body=" + report);
            report.setListingId(listingId);
            reportService.submitReport(report);
            return ResponseEntity.ok("Report submitted successfully.");
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.internalServerError().body("Failed to submit report. Please try again.");
        }
    }

    /**
     * Admin-only delete of a listing. Marks listing as DELETED and returns 200.
     */
    @DeleteMapping("/listings/{id}")
    public ResponseEntity<String> adminDeleteListing(@PathVariable String id, Authentication authentication) {
        try {
            if (authentication == null) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Permission denied: authentication required");
            }

            boolean isAdmin = authentication.getAuthorities().stream()
                    .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

            if (!isAdmin) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Permission denied: you must be an admin to perform this action");
            }

            // Keep admin id as String (supports UUIDs)
            String adminId = authentication.getName();
            listingService.deleteListingAsAdmin(id, adminId);
            return ResponseEntity.ok("Listing deleted by admin");
        } catch (IllegalArgumentException iae) {
            return ResponseEntity.badRequest().body(iae.getMessage());
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to delete listing. Please try again.");
        }
    }
}
