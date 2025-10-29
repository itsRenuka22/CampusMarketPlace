package com.campusmarketplace.service;

import com.campusmarketplace.dto.ModerationRequestDto;
import com.campusmarketplace.entity.ModerationAction;
import com.campusmarketplace.entity.Report;
import com.campusmarketplace.repository.ModerationActionRepository;
import com.campusmarketplace.repository.ReportRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ModerationService {

    private final ModerationActionRepository moderationActionRepository;
    private final ReportRepository reportRepository;

    @Autowired
    public ModerationService(ModerationActionRepository moderationActionRepository,
                             ReportRepository reportRepository) {
        this.moderationActionRepository = moderationActionRepository;
        this.reportRepository = reportRepository;
    }

    /**
     * 🔹 Fetch all moderation actions (for admin audit log).
     */
    public List<ModerationAction> getAllModerationActions() {
        return moderationActionRepository.findAll();
    }

    /**
     * 🔹 Perform a moderation action (DISMISS, RESOLVE, WARN, etc.).
     */
    public ModerationAction performModerationAction(ModerationRequestDto request, Long adminId) {
        // 1️⃣ Fetch the report or throw an exception if not found
        Report report = reportRepository.findById(request.getReportId())
                .orElseThrow(() ->
                        new EntityNotFoundException("Report not found with ID: " + request.getReportId()));

        // 2️⃣ Update report status based on the action
        String actionType = request.getAction().toUpperCase();

        switch (actionType) {
            case "DISMISS":
                report.setStatus("DISMISSED");
                break;
            case "RESOLVE":
                report.setStatus("RESOLVED");
                break;
            case "WARN":
                report.setStatus("UNDER_REVIEW");
                break;
            default:
                throw new IllegalArgumentException("Invalid action type: " + request.getAction());
        }

        // 3️⃣ Update report metadata (resolvedBy, resolvedAt, updatedAt)
        report.setResolvedBy(String.valueOf(adminId));  // Ensure it’s stored as String
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());

        // 4️⃣ Save the updated report to the database
        reportRepository.save(report);

        // 5️⃣ Create and save the moderation action log
        ModerationAction action = new ModerationAction();
        action.setReportId(report.getId());
        action.setAdminId(adminId);
        action.setAction(actionType);
        action.setNotes(request.getNotes());

        return moderationActionRepository.save(action);
    }
}
