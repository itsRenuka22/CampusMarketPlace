package com.campusmarketplace.repository;

import com.campusmarketplace.entity.ListingView;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ListingViewRepository extends JpaRepository<ListingView, Long> {
    
    // Check if a user has already viewed a listing
    @Query("SELECT lv FROM ListingView lv WHERE lv.listing.id = :listingId AND lv.user.id = :userId")
    Optional<ListingView> findByListingIdAndUserId(@Param("listingId") String listingId, @Param("userId") String userId);
    
    // Check if an IP address has already viewed a listing (for anonymous users)
    @Query("SELECT lv FROM ListingView lv WHERE lv.listing.id = :listingId AND lv.ipAddress = :ipAddress AND lv.user IS NULL")
    Optional<ListingView> findByListingIdAndIpAddress(@Param("listingId") String listingId, @Param("ipAddress") String ipAddress);
    
    // Count total views for a listing
    @Query("SELECT COUNT(lv) FROM ListingView lv WHERE lv.listing.id = :listingId")
    Long countByListingId(@Param("listingId") String listingId);
}

