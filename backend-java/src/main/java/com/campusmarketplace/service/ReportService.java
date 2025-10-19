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
        if (report.getListingId() == null || report.getListingId().isEmpty()) {
            throw new IllegalArgumentException("Listing ID is required.");
        }
        if (report.getUserId() == null || report.getUserId().isEmpty()) {
            throw new IllegalArgumentException("User ID is required.");
        }
        if (report.getReason() == null || report.getReason().isEmpty()) {
            throw new IllegalArgumentException("Reason is required.");
        }

        // Default fields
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

    // ✅ Get reports by user
    public List<Report> getReportsByUser(String userId) {
        return reportRepository.findByUserId(userId);
    }

    // ✅ Get reports by listing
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
        return reportRepository.findByReason(reason.toString());
    }

    // ✅ Get report by ID
    public Report getReportById(String reportId) {
        return reportRepository.findById(reportId)
                .orElseThrow(() -> new IllegalArgumentException("Report not found with ID: " + reportId));
    }

    // ✅ Resolve report
    public void resolveReport(String reportId, String adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("RESOLVED");
        report.setResolvedBy(adminUserId);
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }

    // ✅ Dismiss report
    public void dismissReport(String reportId, String adminUserId) {
        Report report = getReportById(reportId);
        report.setStatus("DISMISSED");
        report.setResolvedBy(adminUserId);
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());
        reportRepository.save(report);
    }
}
