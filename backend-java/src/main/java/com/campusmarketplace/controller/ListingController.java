package com.campusmarketplace.controller;

import com.campusmarketplace.dto.ListingDto;
import com.campusmarketplace.service.ListingService;
import com.campusmarketplace.service.FileStorageService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import jakarta.servlet.http.HttpServletRequest;

import java.util.List;
import java.util.Optional;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.math.BigDecimal;

@RestController
@RequestMapping("/api/listings")
public class ListingController {
    
    @Autowired
    private ListingService listingService;
    
    @Autowired
    private FileStorageService fileStorageService;
    
    @Value("${file.upload-dir:uploads}")
    private String uploadDir;
    
    @PostMapping
    public ResponseEntity<?> createListing(@Valid @RequestBody ListingDto listingDto, Authentication authentication, HttpServletRequest request) {
        try {
            String sellerId;
            if (authentication != null) {
                sellerId = authentication.getName();
            } else {
                // Try to get user ID from request headers or body
                String userIdFromHeader = request.getHeader("X-User-ID");
                String userIdFromBody = listingDto.getSellerId(); // Add this field to ListingDto
                
                if (userIdFromHeader != null && !userIdFromHeader.isEmpty()) {
                    sellerId = userIdFromHeader;
                } else if (userIdFromBody != null && !userIdFromBody.isEmpty()) {
                    sellerId = userIdFromBody;
                } else {
                    // No authentication provided - return error
                    return ResponseEntity.badRequest().body("Authentication required to create listing");
                }
            }
            
            System.out.println("Creating listing with seller ID: " + sellerId);
                ListingDto createdListing = listingService.createListingNotify(listingDto, sellerId);
            return ResponseEntity.ok(createdListing);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @PostMapping(value = "/with-images", consumes = "multipart/form-data")
    public ResponseEntity<?> createListingWithImages(
            @RequestParam("title") String title,
            @RequestParam("description") String description,
            @RequestParam("price") Double price,
            @RequestParam("category") String category,
            @RequestParam("condition") String condition,
            @RequestParam("location") String location,
            @RequestParam("files") MultipartFile[] files,
            Authentication authentication,
            HttpServletRequest request) {
        try {
            String sellerId;
            if (authentication != null) {
                sellerId = authentication.getName();
            } else {
                // Try to get user ID from request headers
                String userIdFromHeader = request.getHeader("X-User-ID");
                if (userIdFromHeader != null && !userIdFromHeader.isEmpty()) {
                    sellerId = userIdFromHeader;
                } else {
                    // No authentication provided - return error
                    return ResponseEntity.badRequest().body("Authentication required to create listing");
                }
            }

            // Store uploaded files
            List<String> imageUrls = fileStorageService.storeFiles(files);

            // Create listing DTO
            ListingDto listingDto = new ListingDto();
            listingDto.setTitle(title);
            listingDto.setDescription(description);
            listingDto.setPrice(BigDecimal.valueOf(price));
            listingDto.setCategory(category);
            listingDto.setCondition(condition);
            listingDto.setLocation(location);
            listingDto.setImageUrls(imageUrls);

                    ListingDto createdListing = listingService.createListingNotify(listingDto, sellerId);
            return ResponseEntity.ok(createdListing);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body("Error creating listing: " + e.getMessage());
        }
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<ListingDto> getListingById(@PathVariable String id) {
        Optional<ListingDto> listing = listingService.getListingById(id);
        return listing.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
    
    @PostMapping("/{id}/view")
    public ResponseEntity<?> recordView(@PathVariable String id, 
                                       Authentication authentication,
                                       HttpServletRequest request) {
        try {
            String userId = null;
            if (authentication != null) {
                userId = authentication.getName();
            }
            
            // Get IP address for anonymous user tracking
            String ipAddress = getClientIpAddress(request);
            
            boolean viewRecorded = listingService.recordView(id, userId, ipAddress);
            
            if (viewRecorded) {
                // Return updated listing with new view count
                Optional<ListingDto> listing = listingService.getListingById(id);
                return listing.map(ResponseEntity::ok)
                        .orElse(ResponseEntity.notFound().build());
            } else {
                // View already recorded or listing not found, return current listing
                Optional<ListingDto> listing = listingService.getListingById(id);
                return listing.map(ResponseEntity::ok)
                        .orElse(ResponseEntity.notFound().build());
            }
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body("Error recording view: " + e.getMessage());
        }
    }
    
    /**
     * Extract client IP address from request, handling proxies
     */
    private String getClientIpAddress(HttpServletRequest request) {
        String ipAddress = request.getHeader("X-Forwarded-For");
        if (ipAddress == null || ipAddress.isEmpty() || "unknown".equalsIgnoreCase(ipAddress)) {
            ipAddress = request.getHeader("X-Real-IP");
        }
        if (ipAddress == null || ipAddress.isEmpty() || "unknown".equalsIgnoreCase(ipAddress)) {
            ipAddress = request.getHeader("Proxy-Client-IP");
        }
        if (ipAddress == null || ipAddress.isEmpty() || "unknown".equalsIgnoreCase(ipAddress)) {
            ipAddress = request.getHeader("WL-Proxy-Client-IP");
        }
        if (ipAddress == null || ipAddress.isEmpty() || "unknown".equalsIgnoreCase(ipAddress)) {
            ipAddress = request.getRemoteAddr();
        }
        // Handle comma-separated IPs (from proxies)
        if (ipAddress != null && ipAddress.contains(",")) {
            ipAddress = ipAddress.split(",")[0].trim();
        }
        return ipAddress;
    }
    
    @GetMapping
    public ResponseEntity<Page<ListingDto>> getAllListings(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "false") boolean includeSold) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.getAllListings(pageable, includeSold);
        return ResponseEntity.ok(listings);
    }
    
    @GetMapping("/seller/{sellerId}")
    public ResponseEntity<Page<ListingDto>> getListingsBySeller(
            @PathVariable String sellerId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.getListingsBySeller(sellerId, pageable);
        return ResponseEntity.ok(listings);
    }
    
    @GetMapping("/category/{category}")
    public ResponseEntity<Page<ListingDto>> getListingsByCategory(
            @PathVariable String category,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.getListingsByCategory(category, pageable);
        return ResponseEntity.ok(listings);
    }
    
    @GetMapping("/search")
    public ResponseEntity<Page<ListingDto>> searchListings(
            @RequestParam(required = false) String title,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Double minPrice,
            @RequestParam(required = false) Double maxPrice,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.searchListings(title, category, minPrice, maxPrice, pageable);
        return ResponseEntity.ok(listings);
    }
    
    @GetMapping("/search/text")
    public ResponseEntity<Page<ListingDto>> searchByText(
            @RequestParam String query,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ListingDto> listings = listingService.searchByText(query, pageable);
        return ResponseEntity.ok(listings);
    }
    
    @GetMapping("/featured")
    public ResponseEntity<List<ListingDto>> getFeaturedListings() {
        List<ListingDto> listings = listingService.getFeaturedListings();
        return ResponseEntity.ok(listings);
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<?> updateListing(@PathVariable String id, 
                                         @Valid @RequestBody ListingDto listingDto,
                                         Authentication authentication) {
        try {
            String userId = authentication.getName();
            ListingDto updatedListing = listingService.updateListing(id, listingDto, userId);
            return ResponseEntity.ok(updatedListing);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteListing(@PathVariable String id, Authentication authentication, HttpServletRequest request) {
        try {
            String userId;
            if (authentication != null) {
                userId = authentication.getName();
            } else {
                // Try to get user ID from request headers
                String userIdFromHeader = request.getHeader("X-User-ID");
                if (userIdFromHeader != null && !userIdFromHeader.isEmpty()) {
                    userId = userIdFromHeader;
                } else {
                    return ResponseEntity.badRequest().body("Authentication required to delete listing");
                }
            }
            listingService.deleteListing(id, userId);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @PutMapping("/{id}/sold")
    public ResponseEntity<?> markAsSold(@PathVariable String id, Authentication authentication) {
        try {
            String userId = authentication.getName();
            ListingDto updatedListing = listingService.markAsSold(id, userId);
            return ResponseEntity.ok(updatedListing);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @PutMapping("/{id}/active")
    public ResponseEntity<?> markAsActive(@PathVariable String id, Authentication authentication) {
        try {
            String userId = authentication.getName();
            ListingDto updatedListing = listingService.markAsActive(id, userId);
            return ResponseEntity.ok(updatedListing);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<Resource> serveImage(@PathVariable String filename) {
        try {
            Path filePath = Paths.get(uploadDir).resolve(filename).normalize();
            Resource resource = new UrlResource(filePath.toUri());
            
            if (resource.exists() && resource.isReadable()) {
                return ResponseEntity.ok()
                    .contentType(MediaType.IMAGE_JPEG)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                    .body(resource);
            } else {
                return ResponseEntity.notFound().build();
            }
        } catch (Exception e) {
            return ResponseEntity.notFound().build();
        }
    }
}
