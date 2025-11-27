package com.campusmarketplace.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "moderation_actions")
public class ModerationAction {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long reportId; // Link to the report

    @Column(nullable = false)
    private String adminId; // Admin who performed this action (supports numeric IDs or UUIDs)

    @Column(nullable = false)
    private String action; // e.g., "DISMISS", "WARN", "RESOLVE"

    @Column(length = 500)
    private String notes; // Optional explanation

    @Column
    private String listingId; // optional link to the listing affected

    @Column(nullable = false)
    private LocalDateTime createdAt;

    // Automatically set timestamp before persisting
    @PrePersist
    protected void onCreate() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }

    // -----------------------------
    // Getters and Setters
    // -----------------------------

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getReportId() {
        return reportId;
    }

    public void setReportId(Long reportId) {
        this.reportId = reportId;
    }

    public String getAdminId() {
        return adminId;
    }

    public void setAdminId(String adminId) {
        this.adminId = adminId;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public String getListingId() {
        return listingId;
    }

    public void setListingId(String listingId) {
        this.listingId = listingId;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    // ✅ Added setter for flexibility (optional)
    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
