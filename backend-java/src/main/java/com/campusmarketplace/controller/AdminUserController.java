package com.campusmarketplace.controller;

import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.service.UserService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin/users")
public class AdminUserController {

    @Autowired
    private UserService userService;

    @GetMapping
    public ResponseEntity<List<UserDto>> getAllUsers() {
        List<UserDto> users = userService.getAllUsers();
        return ResponseEntity.ok(users);
    }

    @GetMapping("/recent")
    public ResponseEntity<List<UserDto>> getRecentUsers(@RequestParam(defaultValue = "5") int limit) {
        List<UserDto> users = userService.getRecentUsers(limit);
        return ResponseEntity.ok(users);
    }

    @PutMapping("/{id}/suspend")
    public ResponseEntity<String> suspendUser(@PathVariable String id, @RequestBody(required = false) SuspendRequest req, @RequestHeader(value = "X-Admin-ID", required = false) String adminId) {
        try {
            boolean suspended = req != null && req.suspended;
            userService.suspendUser(id, suspended, adminId);
            return ResponseEntity.ok(suspended ? "User suspended" : "User unsuspended");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    /**
     * Patch to update user status (suspend/unsuspend). Useful for RESTful clients.
     */
    @PatchMapping("/{id}/status")
    public ResponseEntity<String> updateUserStatus(@PathVariable String id, @RequestBody(required = false) SuspendRequest req, @RequestHeader(value = "X-Admin-ID", required = false) String adminId) {
        try {
            boolean suspended = req != null && req.suspended;
            userService.suspendUser(id, suspended, adminId);
            return ResponseEntity.ok(suspended ? "User suspended" : "User unsuspended");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<String> deleteUserAsAdmin(@PathVariable String id, @RequestHeader(value = "X-Admin-ID", required = false) String adminId) {
        try {
            userService.deleteUserAsAdmin(id, adminId);
            return ResponseEntity.ok("User deleted");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // Simple DTO for suspend request
    public static class SuspendRequest {
        public boolean suspended;
    }
}
