package com.campusmarketplace.service;

import com.campusmarketplace.entity.Report;
import com.campusmarketplace.repository.ReportRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ReportService {

    @Autowired
    private ReportRepository reportRepository;

    // ✅ Submit a new report
    public void submitReport(Report report) {
        // Validation fixes — use null checks instead of isEmpty()
        if (report.getListingId() == null || report.getListingId().isBlank()) {
            throw new IllegalArgumentException("Listing ID is required.");
        }
        if (report.getUserId() == null || report.getUserId().isBlank()) {
            throw new IllegalArgumentException("User ID is required.");
        }
        if (report.getReason() == null) {
            throw new IllegalArgumentException("Reason is required.");
        }

        // Default values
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

    // ✅ Get reports by user (userId is a String UUID)
    public List<Report> getReportsByUser(String userId) {
        return reportRepository.findByUserId(userId);
    }

    // ✅ Get reports by listing (listingId is a String UUID)
    public List<Report> getReportsByListing(String listingId) {
        return reportRepository.findByListingId(listingId);
    }

    // ✅ Get all reports
    public List<Report> getAllReports() {
        return reportRepository.findAll();
    }

    // ✅ Update existing report
    public void updateReport(Report report) {
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }

    // ✅ Get reports by status
    public List<Report> getReportsByStatus(String status) {
        return reportRepository.findByStatus(status);
    }

    // ✅ Get reports by reason
    public List<Report> getReportsByReason(Report.Reason reason) {
        return reportRepository.findByReason(reason);
    }

    // ✅ Get report by ID
    public Report getReportById(Long reportId) {
        return reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found with ID: " + reportId));
    }

    // ✅ Resolve report
    public void resolveReport(Long reportId, Long adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("RESOLVED");
        report.setResolvedBy(String.valueOf(adminUserId)); // convert Long → String for resolvedBy field
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }

    // ✅ Dismiss report
    public void dismissReport(Long reportId, Long adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("DISMISSED");
        report.setResolvedBy(String.valueOf(adminUserId));
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }
}
