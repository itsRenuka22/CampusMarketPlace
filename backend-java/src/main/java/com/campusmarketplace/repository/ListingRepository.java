package com.campusmarketplace.repository;

import com.campusmarketplace.entity.Listing;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ListingRepository extends JpaRepository<Listing, String> {
    
    Page<Listing> findByStatusOrderByCreatedAtDesc(Listing.ListingStatus status, Pageable pageable);
    
    Page<Listing> findBySellerIdOrderByCreatedAtDesc(String sellerId, Pageable pageable);
    
    Page<Listing> findByCategoryOrderByCreatedAtDesc(String category, Pageable pageable);
    
    @Query("SELECT l FROM Listing l WHERE " +
           "(:title IS NULL OR LOWER(l.title) LIKE LOWER(CONCAT('%', :title, '%'))) AND " +
           "(:category IS NULL OR l.category = :category) AND " +
           "(:minPrice IS NULL OR l.price >= :minPrice) AND " +
           "(:maxPrice IS NULL OR l.price <= :maxPrice) AND " +
           "l.status = 'ACTIVE' " +
           "ORDER BY l.createdAt DESC")
    Page<Listing> searchListings(@Param("title") String title,
                                @Param("category") String category,
                                @Param("minPrice") Double minPrice,
                                @Param("maxPrice") Double maxPrice,
                                Pageable pageable);
    
    @Query("SELECT l FROM Listing l WHERE " +
           "LOWER(l.title) LIKE LOWER(CONCAT('%', :query, '%')) OR " +
           "LOWER(l.description) LIKE LOWER(CONCAT('%', :query, '%')) AND " +
           "l.status = 'ACTIVE' " +
           "ORDER BY l.createdAt DESC")
    Page<Listing> searchByText(@Param("query") String query, Pageable pageable);
    
    List<Listing> findTop10ByStatusOrderByCreatedAtDesc(Listing.ListingStatus status);
    
    List<Listing> findByStatus(Listing.ListingStatus status);

    // Return the most recent listings regardless of status
    List<Listing> findTop5ByOrderByCreatedAtDesc();

    // Count helper for stats
    long countByStatus(Listing.ListingStatus status);

    // Get all listings excluding DELETED, ordered by createdAt
    @Query("SELECT l FROM Listing l WHERE l.status != 'DELETED' ORDER BY l.createdAt DESC")
    Page<Listing> findAllExcludingDeletedOrderByCreatedAtDesc(Pageable pageable);

    // Get all listings for admin - includes ACTIVE, SOLD, DRAFT, and DELETED
    Page<Listing> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
