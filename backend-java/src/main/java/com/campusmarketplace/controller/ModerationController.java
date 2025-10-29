package com.campusmarketplace.controller;

import com.campusmarketplace.dto.ModerationRequestDto;
import com.campusmarketplace.entity.ModerationAction;
import com.campusmarketplace.entity.Report;
import com.campusmarketplace.service.ModerationService;
import com.campusmarketplace.service.ReportService;
import org.springframework.beans.factory.annotation.Autowired;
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

        try {
            // Extract admin ID from the authentication principal
            Long resolvedAdminId = Long.parseLong(authentication.getName());
            ModerationAction action = moderationService.performModerationAction(request, resolvedAdminId);
            return ResponseEntity.ok(action);
        } catch (IllegalArgumentException e) {
            // if invalid report ID or action type
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(e.getMessage());
        } catch (Exception e) {
            // for any unexpected backend error
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                                 .body("An error occurred while performing moderation action.");
        }
    }
}
