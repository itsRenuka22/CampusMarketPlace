package com.campusmarketplace.repository;

import com.campusmarketplace.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReportRepository extends JpaRepository<Report, Long> {

    // Use String for referenced listing IDs (Listing.id is a UUID String)
    List<Report> findByListingId(String listingId);

    List<Report> findByUserId(String userId);

    List<Report> findByStatus(String status);

    // Accept the enum type for reason so queries are type-safe
    List<Report> findByReason(Report.Reason reason);
}
