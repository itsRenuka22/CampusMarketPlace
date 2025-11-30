package com.campusmarketplace.service;

import com.campusmarketplace.dto.MessageDto;
import com.campusmarketplace.dto.ModerationRequestDto;
import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.entity.Message;
import com.campusmarketplace.entity.ModerationAction;
import com.campusmarketplace.entity.Report;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.repository.ListingRepository;
import com.campusmarketplace.repository.MessageRepository;
import com.campusmarketplace.repository.ModerationActionRepository;
import com.campusmarketplace.repository.ReportRepository;
import com.campusmarketplace.repository.UserRepository;
import jakarta.persistence.EntityNotFoundException;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import com.campusmarketplace.service.ListingService;

@Service
public class ModerationService {

    private final ModerationActionRepository moderationActionRepository;
    private final ReportRepository reportRepository;
    private final ListingService listingService;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final ListingRepository listingRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @Autowired
    public ModerationService(ModerationActionRepository moderationActionRepository,
                             ReportRepository reportRepository,
                             ListingService listingService,
                             MessageRepository messageRepository,
                             UserRepository userRepository,
                             ListingRepository listingRepository,
                             SimpMessagingTemplate messagingTemplate) {
        this.moderationActionRepository = moderationActionRepository;
        this.reportRepository = reportRepository;
        this.listingService = listingService;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.listingRepository = listingRepository;
        this.messagingTemplate = messagingTemplate;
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
                
                // Get the listing to find the owner before deletion
                Optional<Listing> listingOpt = listingRepository.findById(listingId);
                if (listingOpt.isEmpty()) {
                    throw new EntityNotFoundException("Listing not found with ID: " + listingId);
                }
                Listing listing = listingOpt.get();
                User listingOwner = listing.getSeller();
                
                // Get the reporter user
                Optional<User> reporterOpt = userRepository.findById(report.getUserId());
                if (reporterOpt.isEmpty()) {
                    throw new EntityNotFoundException("Reporter user not found with ID: " + report.getUserId());
                }
                User reporter = reporterOpt.get();
                
                // Get the admin user to send messages from
                Optional<User> adminUserOpt = userRepository.findById(adminId);
                if (adminUserOpt.isEmpty()) {
                    throw new EntityNotFoundException("Admin user not found with ID: " + adminId);
                }
                User adminUser = adminUserOpt.get();
                
                // Get listing name for messages
                String listingName = listing.getTitle();
                
                // Use ListingService to remove the posting as admin
                listingService.deleteListingAsAdmin(listingId, adminId);
                
                // Send message to listing owner
                Message ownerMessage = new Message();
                ownerMessage.setContent("Your listing \"" + listingName + "\" has been deleted. Please reach out to admin@sjsu.edu for further clarification.");
                ownerMessage.setSender(adminUser);
                ownerMessage.setReceiver(listingOwner);
                ownerMessage.setListing(listing); // Keep reference to the listing even though it's deleted
                ownerMessage.setIsRead(false);
                ownerMessage.setCreatedAt(LocalDateTime.now());
                Message savedOwnerMessage = messageRepository.save(ownerMessage);
                
                // Send WebSocket notification to listing owner
                try {
                    MessageDto ownerMessageDto = convertToDto(savedOwnerMessage);
                    messagingTemplate.convertAndSendToUser(
                        listingOwner.getId(),
                        "/queue/messages",
                        ownerMessageDto
                    );
                } catch (Exception e) {
                    // Log error but don't fail the moderation action if WebSocket fails
                    System.err.println("Failed to send WebSocket notification to listing owner: " + e.getMessage());
                }
                
                // Send message to reporter
                Message reporterMessage = new Message();
                reporterMessage.setContent("Your report #" + report.getId() + " on listing \"" + listingName + "\" has been resolved by admin.");
                reporterMessage.setSender(adminUser);
                reporterMessage.setReceiver(reporter);
                reporterMessage.setListing(listing); // Keep reference to the listing
                reporterMessage.setIsRead(false);
                reporterMessage.setCreatedAt(LocalDateTime.now());
                Message savedReporterMessage = messageRepository.save(reporterMessage);
                
                // Send WebSocket notification to reporter
                try {
                    MessageDto reporterMessageDto = convertToDto(savedReporterMessage);
                    messagingTemplate.convertAndSendToUser(
                        reporter.getId(),
                        "/queue/messages",
                        reporterMessageDto
                    );
                } catch (Exception e) {
                    // Log error but don't fail the moderation action if WebSocket fails
                    System.err.println("Failed to send WebSocket notification to reporter: " + e.getMessage());
                }
                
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

    /**
     * Helper method to convert Message entity to MessageDto for WebSocket transmission
     */
    private MessageDto convertToDto(Message message) {
        MessageDto dto = new MessageDto();
        dto.setId(message.getId());
        dto.setContent(message.getContent());
        dto.setIsRead(message.getIsRead());
        dto.setCreatedAt(message.getCreatedAt());
        dto.setListingId(message.getListing() != null ? message.getListing().getId() : null);
        
        // Convert sender to UserDto
        UserDto senderDto = new UserDto();
        senderDto.setId(message.getSender().getId());
        senderDto.setFullName(message.getSender().getFullName());
        senderDto.setEmail(message.getSender().getEmail());
        senderDto.setProfileImageUrl(message.getSender().getProfileImageUrl());
        dto.setSender(senderDto);
        
        // Convert receiver to UserDto
        UserDto receiverDto = new UserDto();
        receiverDto.setId(message.getReceiver().getId());
        receiverDto.setFullName(message.getReceiver().getFullName());
        receiverDto.setEmail(message.getReceiver().getEmail());
        receiverDto.setProfileImageUrl(message.getReceiver().getProfileImageUrl());
        dto.setReceiver(receiverDto);
        
        return dto;
    }
}
