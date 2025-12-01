package com.campusmarketplace.config;

import com.campusmarketplace.entity.User;
import com.campusmarketplace.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.lang.NonNull;
import java.io.IOException;
import java.util.Optional;

/**
 * Simple token filter for local/dev testing.
 *
 * Accepts Authorization: Bearer token-{userId} where the token value is exactly the
 * value returned by the current `UserController.login` implementation.
 */
@Component
public class TokenAuthenticationFilter extends OncePerRequestFilter {

    private final UserRepository userRepository;
    private static final Logger log = LoggerFactory.getLogger(TokenAuthenticationFilter.class);

    public TokenAuthenticationFilter(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request, @NonNull HttpServletResponse response, @NonNull FilterChain filterChain) throws ServletException, IOException {
        // Skip authentication for WebSocket upgrade requests and SockJS endpoints
        // These need to pass through without token authentication to allow the handshake
        String path = request.getRequestURI();
        String connection = request.getHeader("Connection");
        String upgrade = request.getHeader("Upgrade");
        
        // Allow WebSocket upgrade requests and SockJS endpoints without authentication
        if (path != null && (path.startsWith("/ws") || 
                             ("Upgrade".equalsIgnoreCase(connection) && "websocket".equalsIgnoreCase(upgrade)))) {
            log.debug("TokenAuthenticationFilter: skipping authentication for WebSocket/SockJS request: {}", path);
            filterChain.doFilter(request, response);
            return;
        }
        
        String auth = request.getHeader("Authorization");
        if (auth != null && auth.startsWith("Bearer ")) {
            String token = auth.substring(7).trim();
            if (token.startsWith("token-")) {
                String userId = token.substring("token-".length());
                try {
                    log.debug("TokenAuthenticationFilter: received token for userId={}", userId);
                    Optional<User> maybe = userRepository.findById(userId);
                    if (maybe.isPresent()) {
                        User u = maybe.get();
                        // Allow suspended users to authenticate - frontend handles display restrictions
                        // Only block deleted users from making authenticated requests

                        // principal = user id (String), credentials = null, authorities from user
                        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(u.getId(), null, u.getAuthorities());
                        SecurityContextHolder.getContext().setAuthentication(authentication);
                        log.info("TokenAuthenticationFilter: authenticated user id={} authorities={} suspended={}", u.getId(), u.getAuthorities(), u.getSuspended());
                    } else {
                        log.debug("TokenAuthenticationFilter: no user found for id={}", userId);
                    }
                } catch (Exception e) {
                    log.warn("TokenAuthenticationFilter: error while authenticating token for userId={}", userId, e);
                    // ignore and continue as anonymous
                }
            }
        }

        filterChain.doFilter(request, response);
    }
}
