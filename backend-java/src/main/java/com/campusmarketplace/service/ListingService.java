package com.campusmarketplace.service;

import com.campusmarketplace.dto.ListingDto;
import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.entity.Listing;
import com.campusmarketplace.entity.ListingImage;
import com.campusmarketplace.entity.ListingView;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.repository.ListingImageRepository;
import com.campusmarketplace.repository.ListingRepository;
import com.campusmarketplace.repository.ListingViewRepository;
import com.campusmarketplace.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

@Service
@Transactional
public class ListingService {
    
    @Autowired
    private ListingRepository listingRepository;
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private ListingImageRepository listingImageRepository;
    
    @Autowired
    private ListingViewRepository listingViewRepository;
    
    @Autowired
    private com.campusmarketplace.service.StatsPublisher statsPublisher;
    
    public ListingDto createListing(ListingDto listingDto, String sellerId) {
        User seller = userRepository.findById(sellerId)
                .orElseThrow(() -> new RuntimeException("Seller not found"));

        // Check if user is suspended
        if (Boolean.TRUE.equals(seller.getSuspended())) {
            throw new RuntimeException("Your account has been suspended. You cannot create listings.");
        }

        // Check if user is deleted
        if (Boolean.TRUE.equals(seller.getDeleted())) {
            throw new RuntimeException("Your account has been deleted. You cannot create listings.");
        }

        Listing listing = new Listing();
        listing.setTitle(listingDto.getTitle());
        listing.setDescription(listingDto.getDescription());
        listing.setPrice(listingDto.getPrice());
        listing.setCategory(listingDto.getCategory());
        listing.setCondition(listingDto.getCondition());
        listing.setLocation(listingDto.getLocation());
        listing.setSeller(seller);
        
        Listing savedListing = listingRepository.save(listing);
        
        // Handle image URLs if provided
        if (listingDto.getImageUrls() != null && !listingDto.getImageUrls().isEmpty()) {
            for (int i = 0; i < listingDto.getImageUrls().size(); i++) {
                String imageUrl = listingDto.getImageUrls().get(i);
                if (imageUrl != null && !imageUrl.trim().isEmpty()) {
                    ListingImage image = new ListingImage();
                    image.setImageUrl(imageUrl);
                    image.setListing(savedListing);
                    image.setIsPrimary(i == 0); // First image is primary
                    image.setDisplayOrder(i);
                    listingImageRepository.save(image);
                }
            }
        }
        
        return convertToDto(savedListing);
    }

    public ListingDto createListingNotify(ListingDto listingDto, String sellerId) {
        ListingDto dto = createListing(listingDto, sellerId);
        // notify stats publisher
        try { statsPublisher.publishCurrentStatsSilently(); } catch (Exception ignored) {}
        return dto;
    }
    
    public Optional<ListingDto> getListingById(String id) {
        return listingRepository.findById(id)
                .map(this::convertToDto);
    }
    
    public Page<ListingDto> getAllListings(Pageable pageable, boolean includeSold) {
        if (includeSold) {
            return listingRepository.findAllExcludingDeletedOrderByCreatedAtDesc(pageable)
                    .map(this::convertToDto);
        } else {
            return listingRepository.findByStatusOrderByCreatedAtDesc(Listing.ListingStatus.ACTIVE, pageable)
                    .map(this::convertToDto);
        }
    }
    
    public Page<ListingDto> getListingsBySeller(String sellerId, Pageable pageable) {
        return listingRepository.findBySellerIdOrderByCreatedAtDesc(sellerId, pageable)
                .map(this::convertToDto);
    }
    
    public Page<ListingDto> getListingsByCategory(String category, Pageable pageable) {
        return listingRepository.findByCategoryOrderByCreatedAtDesc(category, pageable)
                .map(this::convertToDto);
    }
    
    public Page<ListingDto> searchListings(String title, String category, Double minPrice, Double maxPrice, Pageable pageable) {
        return listingRepository.searchListings(title, category, minPrice, maxPrice, pageable)
                .map(this::convertToDto);
    }
    
    public Page<ListingDto> searchByText(String query, Pageable pageable) {
        return listingRepository.searchByText(query, pageable)
                .map(this::convertToDto);
    }
    
    public List<ListingDto> getFeaturedListings() {
        return listingRepository.findTop10ByStatusOrderByCreatedAtDesc(Listing.ListingStatus.ACTIVE)
                .stream()
                .map(this::convertToDto)
                .toList();
    }

    /**
     * Get all listings for admin - includes ACTIVE, SOLD, DRAFT, and DELETED
     */
    public Page<ListingDto> getAllListingsForAdmin(Pageable pageable) {
        return listingRepository.findAllByOrderByCreatedAtDesc(pageable)
                .map(this::convertToDto);
    }

    /**
     * Return the most recent listings up to the specified limit (latest first).
     */
    public List<ListingDto> getRecentListings(int limit) {
        List<Listing> listings = listingRepository.findTop5ByOrderByCreatedAtDesc();
        return listings.stream()
                .limit(limit > 0 ? limit : 5)
                .map(this::convertToDto)
                .toList();
    }
    
    public ListingDto updateListing(String id, ListingDto listingDto, String userId) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Listing not found"));
        
        if (!listing.getSeller().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to update this listing");
        }
        
        listing.setTitle(listingDto.getTitle());
        listing.setDescription(listingDto.getDescription());
        listing.setPrice(listingDto.getPrice());
        listing.setCategory(listingDto.getCategory());
        listing.setCondition(listingDto.getCondition());
        listing.setLocation(listingDto.getLocation());
        
        Listing savedListing = listingRepository.save(listing);
        return convertToDto(savedListing);
    }
    
    public void deleteListing(String id, String userId) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Listing not found"));
        
        if (!listing.getSeller().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to delete this listing");
        }
        
        listing.setStatus(Listing.ListingStatus.DELETED);
        listingRepository.save(listing);
    }

    /**
     * Delete a listing as an admin. This bypasses the owner check and marks the listing as DELETED.
     * @param id listing id
     * @param adminId admin performing the deletion (for auditing / logs if needed)
     */
    public void deleteListingAsAdmin(String id, String adminId) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Listing not found"));

        listing.setStatus(Listing.ListingStatus.DELETED);
        listingRepository.save(listing);
        // Optionally: record adminId somewhere or emit an event; moderation service will create an audit entry
    }
    
    public ListingDto markAsSold(String id, String userId) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Listing not found"));
        
        if (!listing.getSeller().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to mark this listing as sold");
        }
        
        listing.setStatus(Listing.ListingStatus.SOLD);
        Listing savedListing = listingRepository.save(listing);
        return convertToDto(savedListing);
    }
    
    public ListingDto markAsActive(String id, String userId) {
        Listing listing = listingRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Listing not found"));
        
        if (!listing.getSeller().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to mark this listing as active");
        }
        
        listing.setStatus(Listing.ListingStatus.ACTIVE);
        Listing savedListing = listingRepository.save(listing);
        return convertToDto(savedListing);
    }
    
    private ListingDto convertToDto(Listing listing) {
        ListingDto dto = new ListingDto();
        dto.setId(listing.getId());
        dto.setTitle(listing.getTitle());
        dto.setDescription(listing.getDescription());
        dto.setPrice(listing.getPrice());
        dto.setCategory(listing.getCategory());
        dto.setCondition(listing.getCondition());
        dto.setLocation(listing.getLocation());
        dto.setStatus(listing.getStatus().toString());
        dto.setCreatedAt(listing.getCreatedAt());
        dto.setUpdatedAt(listing.getUpdatedAt());
        dto.setViewCount(listing.getViewCount() != null ? listing.getViewCount() : 0L);
        
        // Convert seller to DTO
        if (listing.getSeller() != null) {
            UserDto sellerDto = new UserDto();
            sellerDto.setId(listing.getSeller().getId());
            sellerDto.setUsername(listing.getSeller().getUsername());
            sellerDto.setFullName(listing.getSeller().getFullName());
            // include email and createdAt so client can display "Member since"
            sellerDto.setEmail(listing.getSeller().getEmail());
            sellerDto.setCreatedAt(listing.getSeller().getCreatedAt());
            sellerDto.setProfileImageUrl(listing.getSeller().getProfileImageUrl());
            sellerDto.setIsVerified(listing.getSeller().getIsVerified());
            dto.setSeller(sellerDto);
        }
        
        // Convert images to URLs
        List<ListingImage> images = listingImageRepository.findByListingIdOrderByDisplayOrder(listing.getId());
        if (images != null && !images.isEmpty()) {
            dto.setImageUrls(images.stream()
                    .map(image -> image.getImageUrl())
                    .toList());
        }
        
        return dto;
    }
    
    /**
     * Record a view for a listing. Only increments view count if the user hasn't viewed it before.
     * @param listingId The ID of the listing
     * @param userId The ID of the user viewing (null for anonymous users)
     * @param ipAddress The IP address of the viewer (for anonymous user tracking)
     * @return true if view was recorded (new view), false if user already viewed
     */
    public boolean recordView(String listingId, String userId, String ipAddress) {
        Optional<Listing> listingOpt = listingRepository.findById(listingId);
        if (listingOpt.isEmpty()) {
            return false;
        }
        
        Listing listing = listingOpt.get();
        boolean isNewView = false;
        
        if (userId != null && !userId.isEmpty()) {
            // Check if user has already viewed this listing
            Optional<ListingView> existingView = listingViewRepository.findByListingIdAndUserId(listingId, userId);
            if (existingView.isEmpty()) {
                // New view from this user
                Optional<User> userOpt = userRepository.findById(userId);
                if (userOpt.isPresent()) {
                    ListingView view = new ListingView(listing, userOpt.get());
                    listingViewRepository.save(view);
                    
                    // Increment view count
                    if (listing.getViewCount() == null) {
                        listing.setViewCount(0L);
                    }
                    listing.setViewCount(listing.getViewCount() + 1);
                    listingRepository.save(listing);
                    isNewView = true;
                }
            }
        } else if (ipAddress != null && !ipAddress.isEmpty()) {
            // For anonymous users, track by IP address
            Optional<ListingView> existingView = listingViewRepository.findByListingIdAndIpAddress(listingId, ipAddress);
            if (existingView.isEmpty()) {
                // New view from this IP
                ListingView view = new ListingView(listing, ipAddress);
                listingViewRepository.save(view);
                
                // Increment view count
                if (listing.getViewCount() == null) {
                    listing.setViewCount(0L);
                }
                listing.setViewCount(listing.getViewCount() + 1);
                listingRepository.save(listing);
                isNewView = true;
            }
        }
        
        return isNewView;
    }
}
