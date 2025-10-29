// filepath: /Users/venkatasai/team-project-bytebusters-cmpe202-03-fall2025/backend-java/src/main/java/com/campusmarketplace/util/Action.java
package com.campusmarketplace.util;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class Action {

    private static final Logger logger = LoggerFactory.getLogger(Action.class);

    /**
     * Logs an admin action for auditing purposes.
     *
     * @param action  The action performed (e.g., "DISMISS", "RESOLVE").
     * @param adminId The ID of the admin performing the action.
     * @param details Additional details about the action.
     */
    public static void logAction(String action, Long adminId, String details) {
        logger.info("Admin ID: {} performed action: {} with details: {}", adminId, action, details);
    }
}