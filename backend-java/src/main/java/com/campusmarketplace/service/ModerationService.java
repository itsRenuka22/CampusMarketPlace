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
import com.campusmarketplace.service.ListingService;

@Service
public class ModerationService {

    private final ModerationActionRepository moderationActionRepository;
    private final ReportRepository reportRepository;
    private final ListingService listingService;

    @Autowired
    public ModerationService(ModerationActionRepository moderationActionRepository,
                             ReportRepository reportRepository,
                             ListingService listingService) {
        this.moderationActionRepository = moderationActionRepository;
        this.reportRepository = reportRepository;
        this.listingService = listingService;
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
    public ModerationAction performModerationAction(ModerationRequestDto request, String adminId) {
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
            case "REMOVE_POSTING":
                // Admin requested to remove the underlying listing
                // Prefer an explicit listingId supplied in the request (if any), otherwise use the report's listingId
                String explicitListingId = null;
                try {
                    explicitListingId = (String) request.getClass().getMethod("getListingId").invoke(request);
                } catch (Exception ignore) {
                    // reflection fallback: field may not exist (older clients)
                }
                String listingId = explicitListingId != null && !explicitListingId.isEmpty() ? explicitListingId : report.getListingId();
                if (listingId == null || listingId.isEmpty()) {
                    throw new IllegalArgumentException("Report does not reference a listing to remove");
                }
                // Use ListingService to remove the posting as admin
                listingService.deleteListingAsAdmin(listingId, adminId);
                report.setStatus("RESOLVED");
                actionType = "REMOVE_POSTING";
                break;
            default:
                throw new IllegalArgumentException("Invalid action type: " + request.getAction());
        }

        // 3️⃣ Update report metadata (resolvedBy, resolvedAt, updatedAt)
    report.setResolvedBy(adminId);
        report.setResolvedAt(LocalDateTime.now());
        report.setUpdatedAt(LocalDateTime.now());

        // 4️⃣ Save the updated report to the database
        reportRepository.save(report);

        // 5️⃣ Create and save the moderation action log
        ModerationAction action = new ModerationAction();
    action.setReportId(report.getId());
    action.setAdminId(adminId);
        action.setAction(actionType);
    // link to the listing if available
    action.setListingId(report.getListingId());
        action.setNotes(request.getNotes());

        return moderationActionRepository.save(action);
    }
}
