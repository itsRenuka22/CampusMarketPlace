package com.campusmarketplace.repository;

import com.campusmarketplace.entity.Report;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ReportRepository extends JpaRepository<Report, String> {

    List<Report> findByListingId(String listingId);

    List<Report> findByUserId(String userId);

    List<Report> findByStatus(String status);

    List<Report> findByReason(String reason);
}
