package com.campusmarketplace.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "reports")
public class Report {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(name = "entity_id", nullable = false)
    private String listingId; // Associated listing

    @Column(name = "reporter_id", nullable = false)
    private String userId; // User submitting the report

    @Column(name = "report_type", nullable = false, length = 100)
    private String reason; // SPAM, FRAUD, etc.

    @Column(name = "notes", length = 2000)
    private String notes; // longer text allowed

    @Column(name = "evidence_url", length = 1000)
    private String evidenceUrl; // long URLs allowed

    @Column(name = "status", length = 50)
    private String status; // OPEN, UNDER_REVIEW, RESOLVED

    @Column(name = "entity_type", length = 100)
    private String entityType = "LISTING";

    @Column(name = "reporter_email", length = 320)
    private String reporterEmail; // email max length ~320 chars (RFC standard)

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Column(name = "resolved_by", length = 255)
    private String resolvedBy;

    @Column(name = "admin_notes", length = 2000)
    private String adminNotes; // longer admin text allowed

    @Column(name = "description", length = 2000)
    private String description; // longer content allowed

    // Enum for documentation (optional use)
    public enum Reason {
        SPAM,
        FRAUD,
        INAPPROPRIATE_CONTENT,
        OTHER
    }

    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getListingId() { return listingId; }
    public void setListingId(String listingId) { this.listingId = listingId; }

    public String getUserId() { return userId; }
    public void setUserId(String userId) { this.userId = userId; }

    public String getReason() { return reason; }
    public void setReason(String reason) { this.reason = reason; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public String getEvidenceUrl() { return evidenceUrl; }
    public void setEvidenceUrl(String evidenceUrl) { this.evidenceUrl = evidenceUrl; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getEntityType() { return entityType; }
    public void setEntityType(String entityType) { this.entityType = entityType; }

    public String getReporterEmail() { return reporterEmail; }
    public void setReporterEmail(String reporterEmail) { this.reporterEmail = reporterEmail; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(LocalDateTime resolvedAt) { this.resolvedAt = resolvedAt; }

    public String getResolvedBy() { return resolvedBy; }
    public void setResolvedBy(String resolvedBy) { this.resolvedBy = resolvedBy; }

    public String getAdminNotes() { return adminNotes; }
    public void setAdminNotes(String adminNotes) { this.adminNotes = adminNotes; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
}
