package com.campusmarketplace.repository;

import com.campusmarketplace.entity.ListingImage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ListingImageRepository extends JpaRepository<ListingImage, String> {
    List<ListingImage> findByListingIdOrderByDisplayOrder(String listingId);
}

