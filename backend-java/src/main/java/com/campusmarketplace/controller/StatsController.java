package com.campusmarketplace.controller;

import com.campusmarketplace.dto.DashboardStats;
import com.campusmarketplace.service.StatsService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.Map;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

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

    @GetMapping("/dashboard/stats")
    public ResponseEntity<DashboardStats> getDashboardStats() {
        DashboardStats stats = statsService.getDashboardStats();
        return ResponseEntity.ok(stats);
    }

    @Autowired
    private com.campusmarketplace.service.StatsPublisher statsPublisher;

    @GetMapping(path = "/dashboard/stats/stream", produces = "text/event-stream")
    public SseEmitter streamDashboardStats() {
        return statsPublisher.subscribe();
    }

    @GetMapping("/users/count")
    public ResponseEntity<Map<String, Long>> getUserCount() {
        long total = statsService.getTotalUsers();
        return ResponseEntity.ok(Map.of("totalUsers", total));
    }
}
