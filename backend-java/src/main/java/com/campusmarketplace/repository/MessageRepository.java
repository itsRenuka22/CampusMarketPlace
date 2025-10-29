package com.campusmarketplace.repository;

import com.campusmarketplace.entity.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MessageRepository extends JpaRepository<Message, String> {
    
    @Query("SELECT m FROM Message m WHERE " +
           "(m.sender.id = :userId OR m.receiver.id = :userId) AND " +
           "m.listing.id = :listingId " +
           "ORDER BY m.createdAt ASC")
    List<Message> findByUsersAndListing(@Param("userId") String userId, @Param("listingId") String listingId);
    
    @Query("SELECT m FROM Message m WHERE " +
           "(m.sender.id = :userId OR m.receiver.id = :userId) " +
           "ORDER BY m.createdAt DESC")
    Page<Message> findByUser(@Param("userId") String userId, Pageable pageable);
    
    @Query("SELECT m FROM Message m WHERE " +
           "((m.sender.id = :user1Id AND m.receiver.id = :user2Id) OR " +
           "(m.sender.id = :user2Id AND m.receiver.id = :user1Id)) " +
           "ORDER BY m.createdAt ASC")
    List<Message> findConversationBetweenUsers(@Param("user1Id") String user1Id, @Param("user2Id") String user2Id);
    
    @Query("SELECT COUNT(m) FROM Message m WHERE m.receiver.id = :userId AND m.isRead = false")
    Long countUnreadMessagesByUserId(@Param("userId") String userId);

       // Count messages created after a given timestamp (used for "messages today")
       long countByCreatedAtAfter(java.time.LocalDateTime from);
    
    @Query("SELECT m FROM Message m WHERE m.receiver.id = :userId AND m.isRead = false ORDER BY m.createdAt DESC")
    List<Message> findUnreadMessagesByUserId(@Param("userId") String userId);
}
