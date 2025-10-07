package com.campusmarketplace.dto;

import jakarta.validation.constraints.NotBlank;

import java.time.LocalDateTime;

public class MessageDto {
    
    private String id;
    
    @NotBlank
    private String content;
    
    private Boolean isRead;
    
    private LocalDateTime createdAt;
    
    private UserDto sender;
    
    private UserDto receiver;
    
    private String listingId;
    
    // Constructors
    public MessageDto() {}
    
    public MessageDto(String content, UserDto sender, UserDto receiver) {
        this.content = content;
        this.sender = sender;
        this.receiver = receiver;
    }
    
    public MessageDto(String content, UserDto sender, UserDto receiver, String listingId) {
        this(content, sender, receiver);
        this.listingId = listingId;
    }
    
    // Getters and Setters
    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    
    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }
    
    public Boolean getIsRead() { return isRead; }
    public void setIsRead(Boolean isRead) { this.isRead = isRead; }
    
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    
    public UserDto getSender() { return sender; }
    public void setSender(UserDto sender) { this.sender = sender; }
    
    public UserDto getReceiver() { return receiver; }
    public void setReceiver(UserDto receiver) { this.receiver = receiver; }
    
    public String getListingId() { return listingId; }
    public void setListingId(String listingId) { this.listingId = listingId; }
}
