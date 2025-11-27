package com.campusmarketplace.controller;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.repository.ReportRepository;
import org.springframework.beans.factory.annotation.Autowired;

import java.time.LocalDateTime;
import java.util.List;

// NOTE: This class was duplicated with the real service implementation.
// Renamed and moved into controller package to avoid duplicate FQCN during compilation.
class ReportServiceDeprecatedInternal {

    @Autowired
    private ReportRepository reportRepository;

    /**
     * 🔹 Submit a new report.
     */
    public void submitReport(Report report) {
        // Validation — use null checks for Long and Enum fields
        if (report.getListingId() == null || report.getListingId().isBlank()) {
            throw new IllegalArgumentException("Listing ID is required.");
        }
        if (report.getUserId() == null || report.getUserId().isBlank()) {
            throw new IllegalArgumentException("User ID is required.");
        }
        if (report.getReason() == null) {
            throw new IllegalArgumentException("Reason is required.");
        }

        // Default values if not provided
        if (report.getCreatedAt() == null) {
            report.setCreatedAt(LocalDateTime.now());
        }
        if (report.getUpdatedAt() == null) {
            report.setUpdatedAt(LocalDateTime.now());
        }
        if (report.getStatus() == null) {
            report.setStatus("PENDING");
        }
        if (report.getEntityType() == null) {
            report.setEntityType("LISTING");
        }

        reportRepository.save(report);
    }

    /**
     * 🔹 Get reports submitted by a specific user.
     */
    public List<Report> getReportsByUser(String userId) {
        return reportRepository.findByUserId(userId);
    }

    /**
     * 🔹 Get reports for a specific listing.
     */
    public List<Report> getReportsByListing(String listingId) {
        return reportRepository.findByListingId(listingId);
    }

    /**
     * 🔹 Get all reports (admin use).
     */
    public List<Report> getAllReports() {
        return reportRepository.findAll();
    }

    /**
     * 🔹 Update an existing report.
     */
    public void updateReport(Report report) {
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }

    /**
     * 🔹 Get reports by status (e.g., PENDING, RESOLVED, DISMISSED).
     */
    public List<Report> getReportsByStatus(String status) {
        return reportRepository.findByStatus(status);
    }

    /**
     * 🔹 Get reports by reason (enum type).
     */
    public List<Report> getReportsByReason(Report.Reason reason) {
        return reportRepository.findByReason(reason);
    }

    /**
     * 🔹 Get a single report by its ID.
     */
    public Report getReportById(Long reportId) {
        return reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found with ID: " + reportId));
    }

    /**
     * 🔹 Resolve a report (admin action).
     */
    public void resolveReport(Long reportId, Long adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("RESOLVED");
        report.setResolvedBy(String.valueOf(adminUserId)); // convert Long → String for entity field
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }

    /**
     * 🔹 Dismiss a report (admin action).
     */
    public void dismissReport(Long reportId, Long adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("DISMISSED");
        report.setResolvedBy(String.valueOf(adminUserId)); // convert Long → String for entity field
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }
}
