package com.campusmarketplace.controller;

import com.campusmarketplace.dto.ModerationRequestDto;
import com.campusmarketplace.entity.ModerationAction;
import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ModerationService;
import com.campusmarketplace.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/moderation")
@CrossOrigin(origins = "*") // allow frontend to access this API if running on different port
public class ModerationController {

    private final ModerationService moderationService;
    private final ReportService reportService;

    @Autowired
    public ModerationController(ModerationService moderationService, ReportService reportService) {
        this.moderationService = moderationService;
        this.reportService = reportService;
    }

    private static final Logger logger = LoggerFactory.getLogger(ModerationController.class);

    /**
     * 🔹 GET /api/admin/moderation/actions
     * Returns all moderation actions (audit log).
     */
    @GetMapping("/actions")
    public ResponseEntity<List<ModerationAction>> getAllModerationActions() {
        List<ModerationAction> actions = moderationService.getAllModerationActions();
        return ResponseEntity.ok(actions);
    }

    /**
     * 🔹 GET /api/admin/moderation/reports
     * Returns reports for the admin dashboard (delegates to ReportService).
     */
    @GetMapping("/reports")
    public ResponseEntity<List<Report>> getReports() {
        try {
            List<Report> reports = reportService.getAllReports();
            return ResponseEntity.ok(reports);
        } catch (Exception e) {
            return ResponseEntity.status(500).build();
        }
    }

    /**
     * 🔹 POST /api/admin/moderation/action
     * Performs a moderation action (e.g., DISMISS, WARN, RESOLVE) on a report.
     */
    @PostMapping("/action")
    public ResponseEntity<?> performModerationAction(
            @RequestBody ModerationRequestDto request,
            Authentication authentication) {

        // Basic request validation
        if (request == null || request.getAction() == null || request.getAction().trim().isEmpty() || request.getReportId() == null) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body("Invalid moderation request: reportId and action are required");
        }

        try {
            // Extract admin ID from the authentication principal (keep as String to support UUIDs)
            String resolvedAdminId = authentication != null ? authentication.getName() : null;
            ModerationAction action = moderationService.performModerationAction(request, resolvedAdminId);
            return ResponseEntity.ok(action);
        } catch (jakarta.persistence.EntityNotFoundException enfe) {
            logger.warn("Moderation action failed - not found: {}", enfe.getMessage());
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(enfe.getMessage());
        } catch (IllegalArgumentException iae) {
            logger.warn("Moderation action invalid input: {}", iae.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(iae.getMessage());
        } catch (org.springframework.security.access.AccessDeniedException ade) {
            logger.warn("Moderation action denied: {}", ade.getMessage());
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Permission denied");
        } catch (Exception e) {
            // Log full stack trace for debugging but return a user-friendly message
            logger.error("Unexpected error performing moderation action", e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Server error while performing moderation action.");
        }
    }
}
