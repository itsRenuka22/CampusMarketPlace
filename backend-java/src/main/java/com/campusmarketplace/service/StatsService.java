package com.campusmarketplace.service;

import com.campusmarketplace.dto.DashboardStats;
import com.campusmarketplace.repository.UserRepository;
import com.campusmarketplace.repository.ListingRepository;
import com.campusmarketplace.repository.MessageRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;

@Service
public class StatsService {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ListingRepository listingRepository;

    @Autowired
    private MessageRepository messageRepository;

    public DashboardStats getDashboardStats() {
        String systemStatus = "Healthy";
        long totalUsers = 0;
        long activeListings = 0;
        long messagesToday = 0;

        try {
            totalUsers = userRepository.count();
        } catch (Exception e) {
            // If user count cannot be retrieved, consider the system offline
            systemStatus = "Offline";
            return new DashboardStats(0, 0, 0, systemStatus);
        }

        try {
            activeListings = listingRepository.countByStatus(com.campusmarketplace.entity.Listing.ListingStatus.ACTIVE);
        } catch (Exception e) {
            // Non-fatal: mark degraded but continue
            systemStatus = "Degraded";
        }

        try {
            LocalDateTime startOfDay = LocalDateTime.now().toLocalDate().atStartOfDay();
            messagesToday = messageRepository.countByCreatedAtAfter(startOfDay);
        } catch (Exception e) {
            // Non-fatal: mark degraded
            systemStatus = "Degraded";
        }

        return new DashboardStats(totalUsers, activeListings, messagesToday, systemStatus);
    }

    public long getTotalUsers() {
        return userRepository.count();
    }
}
