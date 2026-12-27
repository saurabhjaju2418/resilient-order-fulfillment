package dev.saurabh.fulfillment.config;

import jakarta.servlet.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

@Configuration
public class WebConfig {

    /** CORS locked to configured origins (comma-separated, patterns allowed). */
    @Bean
    CorsFilter corsFilter(@Value("${app.cors-allowed-origins:http://localhost:*,https://*.pages.dev}") String origins) {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of(origins.split(",")));
        config.setAllowedMethods(List.of("GET", "POST", "OPTIONS"));
        config.setAllowedHeaders(List.of("Content-Type", "Idempotency-Key", "X-Role", "X-Api-Key", "X-Correlation-Id"));
        config.setExposedHeaders(List.of("Idempotent-Replay", "X-Correlation-Id"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", config);
        source.registerCorsConfiguration("/actuator/health", config);
        return new CorsFilter(source);
    }

    /** Optional API-key auth for writes + per-IP rate limit (429).
     *  API_KEY unset (demo default) = no key needed, nothing breaks. */
    @Bean
    Filter apiKeyRateLimitFilter(
            @Value("${app.api-key:}") String apiKey,
            @Value("${app.rate-limit-per-minute:120}") int rateLimitPerMinute) {
        return new ApiKeyRateLimitFilter(apiKey, rateLimitPerMinute);
    }

    /** Every response carries a correlation id for tracing. */
    @Bean
    Filter correlationIdFilter() {
        return new Filter() {
            @Override
            public void doFilter(ServletRequest req, ServletResponse res, FilterChain chain)
                    throws IOException, ServletException {
                String id = ((HttpServletRequest) req).getHeader("X-Correlation-Id");
                if (id == null || id.isBlank()) id = UUID.randomUUID().toString();
                ((HttpServletResponse) res).setHeader("X-Correlation-Id", id);
                chain.doFilter(req, res);
            }
        };
    }
}
