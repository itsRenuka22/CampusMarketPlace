package com.campusmarketplace.controller;

import com.campusmarketplace.dto.DashboardStats;
import com.campusmarketplace.service.StatsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/stats")
@CrossOrigin(origins = "*")
public class StatsController {

    @Autowired
    private StatsService statsService;

    @GetMapping
    public ResponseEntity<DashboardStats> getStats() {
        DashboardStats stats = statsService.getDashboardStats();
        return ResponseEntity.ok(stats);
    }
}
