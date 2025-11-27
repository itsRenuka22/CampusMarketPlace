package com.campusmarketplace.dto;

import java.time.LocalDateTime;

public class ModerationActionDto {
    private Long id;
    private Long reportId;
    private String adminId;
    private String action;
    private String notes;
    private LocalDateTime createdAt;

    // Constructors
    public ModerationActionDto() {}

    public ModerationActionDto(Long id, Long reportId, String adminId, String action, String notes, LocalDateTime createdAt) {
        this.id = id;
        this.reportId = reportId;
        this.adminId = adminId;
        this.action = action;
        this.notes = notes;
        this.createdAt = createdAt;
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getReportId() { return reportId; }
    public void setReportId(Long reportId) { this.reportId = reportId; }

    public String getAdminId() { return adminId; }
    public void setAdminId(String adminId) { this.adminId = adminId; }

    public String getAction() { return action; }
    public void setAction(String action) { this.action = action; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
