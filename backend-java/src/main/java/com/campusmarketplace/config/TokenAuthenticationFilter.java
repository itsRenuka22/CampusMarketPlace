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
                        // If the user is suspended, block the request and return 403 with a helpful message
                        if (Boolean.TRUE.equals(u.getSuspended())) {
                            log.info("TokenAuthenticationFilter: rejecting request for suspended user id={}", u.getId());
                            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                            response.setContentType("application/json");
                            String msg = "{\"message\":\"Your account has been suspended. Please contact the administrator.\"}";
                            response.getWriter().write(msg);
                            response.getWriter().flush();
                            return;
                        }

                        // principal = user id (String), credentials = null, authorities from user
                        UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(u.getId(), null, u.getAuthorities());
                        SecurityContextHolder.getContext().setAuthentication(authentication);
                        log.info("TokenAuthenticationFilter: authenticated user id={} authorities={}", u.getId(), u.getAuthorities());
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
