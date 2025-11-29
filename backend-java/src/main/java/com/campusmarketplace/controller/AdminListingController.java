package com.campusmarketplace.controller;

import com.campusmarketplace.dto.ListingDto;
import com.campusmarketplace.service.ListingService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/listings")
@CrossOrigin(origins = "*")
public class AdminListingController {

    @Autowired
    private ListingService listingService;

    @GetMapping("/recent")
    public ResponseEntity<List<ListingDto>> getRecentListings(@RequestParam(defaultValue = "5") int limit) {
        List<ListingDto> listings = listingService.getRecentListings(limit);
        return ResponseEntity.ok(listings);
    }

    /**
     * Get all listings for admin view - includes ACTIVE, SOLD, DRAFT, and DELETED
     */
    @GetMapping("/all")
    public ResponseEntity<Page<ListingDto>> getAllListingsForAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.getAllListingsForAdmin(pageable);
        return ResponseEntity.ok(listings);
    }
}
