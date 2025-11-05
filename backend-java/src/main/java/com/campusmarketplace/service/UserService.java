package com.campusmarketplace.service;

import com.campusmarketplace.dto.UserDto;
import com.campusmarketplace.entity.User;
import com.campusmarketplace.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
import java.util.List;
import java.util.stream.Collectors;

@Service
@Transactional
public class UserService {
    
    @Autowired
    private UserRepository userRepository;
    
    @Autowired
    private PasswordEncoder passwordEncoder;
    @Autowired
    private com.campusmarketplace.service.StatsPublisher statsPublisher;
    
    public UserDto createUser(UserDto userDto, String password) {
        if (userRepository.existsByUsername(userDto.getUsername())) {
            throw new RuntimeException("Username already exists");
        }
        
        if (userRepository.existsByEmail(userDto.getEmail())) {
            throw new RuntimeException("Email already exists");
        }
        
        User user = new User();
        user.setUsername(userDto.getUsername());
        user.setEmail(userDto.getEmail());
        user.setPassword(passwordEncoder.encode(password));
        user.setFullName(userDto.getFullName());
        user.setStudentId(userDto.getStudentId());
        user.setBio(userDto.getBio());
        user.setProfileImageUrl(userDto.getProfileImageUrl());
        
        User savedUser = userRepository.save(user);
        // notify subscribers of stats change
        try { statsPublisher.publishCurrentStatsSilently(); } catch (Exception ignored) {}
        return convertToDto(savedUser);
    }
    
    public Optional<UserDto> getUserById(String id) {
        return userRepository.findById(id)
                .map(this::convertToDto);
    }
    
    public Optional<UserDto> getUserByUsername(String username) {
        return userRepository.findByUsername(username)
                .map(this::convertToDto);
    }
    
    public Optional<UserDto> getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .map(this::convertToDto);
    }
    
    public UserDto updateUser(String id, UserDto userDto) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        user.setFullName(userDto.getFullName());
        user.setStudentId(userDto.getStudentId());
        user.setBio(userDto.getBio());
        user.setProfileImageUrl(userDto.getProfileImageUrl());
        
        User savedUser = userRepository.save(user);
        return convertToDto(savedUser);
    }
    
    public void deleteUser(String id) {
        if (!userRepository.existsById(id)) {
            throw new RuntimeException("User not found");
        }
        userRepository.deleteById(id);
    }

    /**
     * Suspend or unsuspend a user (admin action).
     * @param userId id of the target user
     * @param suspended true to suspend, false to unsuspend
     * @param adminId id of the admin performing the action (for safety checks)
     */
    public void suspendUser(String userId, boolean suspended, String adminId) {
        if (userId == null || userId.isBlank()) throw new RuntimeException("Invalid user id");
        if (adminId != null && userId.equals(adminId)) {
            throw new RuntimeException("Admins cannot suspend themselves");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        user.setSuspended(suspended);
        userRepository.save(user);
    }

    /**
     * Permanently delete a user as an admin. This performs a hard delete; consider
     * changing to soft-delete if you want to preserve relational integrity.
     */
    public void deleteUserAsAdmin(String userId, String adminId) {
        if (userId == null || userId.isBlank()) throw new RuntimeException("Invalid user id");
        if (adminId != null && userId.equals(adminId)) {
            throw new RuntimeException("Admins cannot delete their own account");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        // soft-delete: mark deleted flag so we can show deleted users in admin UI
        user.setDeleted(true);
        userRepository.save(user);
    }
    
    public boolean existsByUsername(String username) {
        return userRepository.existsByUsername(username);
    }
    
    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }
    
    public UserDto loginUser(String email, String password) {
        Optional<User> userOpt = userRepository.findByEmail(email);
        if (userOpt.isPresent()) {
            User user = userOpt.get();
            // check suspended state first
            if (Boolean.TRUE.equals(user.getSuspended())) {
                throw new com.campusmarketplace.exception.AccountSuspendedException("Your account has been suspended. Please contact the administrator.");
            }
            if (passwordEncoder.matches(password, user.getPassword())) {
                return convertToDto(user);
            }
        }
        return null;
    }

    public List<UserDto> getAllUsers() {
        return userRepository.findAll()
                .stream()
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }

    /**
     * Return the most recent registered users (limit to the provided count).
     */
    public List<UserDto> getRecentUsers(int limit) {
        // Repository method returns top 5; if different limit requested, trim accordingly.
        List<User> users = userRepository.findTop5ByOrderByCreatedAtDesc();
        return users.stream()
                .limit(limit > 0 ? limit : 5)
                .map(this::convertToDto)
                .collect(Collectors.toList());
    }
    
    private UserDto convertToDto(User user) {
        UserDto dto = new UserDto();
        dto.setId(user.getId());
        dto.setUsername(user.getUsername());
        dto.setEmail(user.getEmail());
        dto.setFullName(user.getFullName());
        dto.setStudentId(user.getStudentId());
        dto.setBio(user.getBio());
        dto.setProfileImageUrl(user.getProfileImageUrl());
        dto.setIsVerified(user.getIsVerified());
        dto.setSuspended(user.getSuspended());
        dto.setDeleted(user.getDeleted());
        // derive role from authorities
        boolean isAdmin = user.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        dto.setRole(isAdmin ? "ADMIN" : "USER");
        dto.setCreatedAt(user.getCreatedAt());
        return dto;
    }
}
