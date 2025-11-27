package com.campusmarketplace.controller;

import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.dto.LoginRequest;
import com.campusmarketplace.service.UserService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.Optional;
import java.util.Map;
import java.util.HashMap;
import java.util.List;

@RestController
@RequestMapping("/api/users")
public class UserController {
    
    @Autowired
    private UserService userService;
    
    @PostMapping("/login")
    public ResponseEntity<?> loginUser(@RequestBody LoginRequest loginRequest) {
        try {
            UserDto user = userService.loginUser(loginRequest.getEmail(), loginRequest.getPassword());
            if (user != null) {
                // In a real app, you'd generate a JWT token here
                // For now, we'll return a simple token structure
                Map<String, Object> response = new HashMap<>();
                response.put("user", user);
                response.put("token", "token-" + user.getId());
                return ResponseEntity.ok().body(response);
            } else {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid credentials");
            }
        } catch (com.campusmarketplace.exception.AccountSuspendedException ase) {
            // Return 403 Forbidden for suspended accounts with a clear message
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ase.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(e.getMessage());
        }
    }
    
    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@Valid @RequestBody UserDto userDto) {
        try {
            // Extract password from the request body if it exists
            String password = userDto.getPassword();
            if (password == null || password.isEmpty()) {
                return ResponseEntity.badRequest().body("Password is required");
            }

            UserDto createdUser = userService.createUser(userDto, password);

            // Return same format as login for consistency
            Map<String, Object> response = new HashMap<>();
            response.put("user", createdUser);
            response.put("token", "token-" + createdUser.getId());
            return ResponseEntity.status(HttpStatus.CREATED).body(response);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @GetMapping("/{id}")
    public ResponseEntity<UserDto> getUserById(@PathVariable String id) {
        Optional<UserDto> user = userService.getUserById(id);
        return user.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
    
    @GetMapping("/username/{username}")
    public ResponseEntity<UserDto> getUserByUsername(@PathVariable String username) {
        Optional<UserDto> user = userService.getUserByUsername(username);
        return user.map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }
    
    @PutMapping("/{id}")
    public ResponseEntity<?> updateUser(@PathVariable String id, 
                                     @Valid @RequestBody UserDto userDto,
                                     Authentication authentication) {
        try {
            // Check if user is updating their own profile
            String currentUserId = authentication.getName();
            if (!currentUserId.equals(id)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Not authorized");
            }
            
            UserDto updatedUser = userService.updateUser(id, userDto);
            return ResponseEntity.ok(updatedUser);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteUser(@PathVariable String id, Authentication authentication) {
        try {
            // Check if user is deleting their own profile
            String currentUserId = authentication.getName();
            if (!currentUserId.equals(id)) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Not authorized");
            }
            
            userService.deleteUser(id);
            return ResponseEntity.ok().build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    
    @GetMapping("/check-username")
    public ResponseEntity<Boolean> checkUsername(@RequestParam String username) {
        boolean exists = userService.existsByUsername(username);
        return ResponseEntity.ok(exists);
    }
    
    @GetMapping("/check-email")
    public ResponseEntity<Boolean> checkEmail(@RequestParam String email) {
        boolean exists = userService.existsByEmail(email);
        return ResponseEntity.ok(exists);
    }

    @GetMapping
    public ResponseEntity<List<UserDto>> getAllUsers() {
        List<UserDto> users = userService.getAllUsers();
        return ResponseEntity.ok(users);
    }
}
