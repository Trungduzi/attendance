package com.aface.attendance.config;

import com.aface.attendance.security.JwtTokenProvider;
import com.aface.attendance.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.socket.server.support.DefaultHandshakeHandler;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Configuration
@EnableWebSocketMessageBroker
@RequiredArgsConstructor
@Slf4j
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtTokenProvider tokenProvider;
    private final UserRepository userRepository;

    @Override
    public void configureMessageBroker(MessageBrokerRegistry config) {
        config.enableSimpleBroker("/topic");
        config.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*")
                .addInterceptors(new JwtHandshakeInterceptor())
                .setHandshakeHandler(new DefaultHandshakeHandler() {
                    @Override
                    protected Principal determineUser(ServerHttpRequest request, WebSocketHandler wsHandler, Map<String, Object> attributes) {
                        Principal p = (Principal) attributes.get("principal");
                        if (p != null) return p;
                        return super.determineUser(request, wsHandler, attributes);
                    }
                })
                .withSockJS();
        // also allow native WS (for stompjs without SockJS)
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns("*")
                .addInterceptors(new JwtHandshakeInterceptor());
    }

    private class JwtHandshakeInterceptor implements HandshakeInterceptor {
        @Override
        public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler, Map<String, Object> attributes) {
            try {
                String uri = request.getURI().toString();
                String token = null;
                int idx = uri.indexOf("token=");
                if (idx != -1) {
                    token = uri.substring(idx + 6);
                    int amp = token.indexOf("&");
                    if (amp != -1) token = token.substring(0, amp);
                    // URL decode if needed
                    token = java.net.URLDecoder.decode(token, java.nio.charset.StandardCharsets.UTF_8);
                }
                if (token != null && !token.isBlank()) {
                    var claims = tokenProvider.parseAccessToken(token);
                    var user = userRepository.findById(UUID.fromString(claims.getSubject()))
                            .filter(account -> tokenProvider.isCurrent(claims, account))
                            .orElse(null);
                    if (user == null) return false;
                    var auth = new UsernamePasswordAuthenticationToken(user, null,
                            List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole())));
                    attributes.put("principal", (Principal) user::getUsername);
                    attributes.put("auth", auth);
                    log.debug("WS handshake auth ok userId={}", user.getId());
                }
            } catch (Exception e) {
                log.warn("WS handshake authentication failed");
                return false;
            }
            return true;
        }

        @Override
        public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler wsHandler, Exception exception) {}
    }
}
