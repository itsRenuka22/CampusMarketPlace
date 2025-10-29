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
        long totalUsers = userRepository.count();
        long activeListings = listingRepository.countByStatus(com.campusmarketplace.entity.Listing.ListingStatus.ACTIVE);
        LocalDateTime startOfDay = LocalDateTime.now().toLocalDate().atStartOfDay();
        long messagesToday = messageRepository.countByCreatedAtAfter(startOfDay);
        String systemStatus = "Healthy"; // placeholder; extend with real checks if desired
        return new DashboardStats(totalUsers, activeListings, messagesToday, systemStatus);
    }
}
