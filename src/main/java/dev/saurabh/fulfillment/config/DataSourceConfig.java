package dev.saurabh.fulfillment.config;

import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;

import javax.sql.DataSource;
import java.net.URI;

/**
 * Accepts both jdbc:postgresql:// URLs (local/compose) and the
 * postgres://user:pass@host:port/db connection string Render provides.
 */
@Configuration
public class DataSourceConfig {

    @Bean
    DataSource dataSource(Environment env) {
        String url = env.getProperty("spring.datasource.url",
                "jdbc:postgresql://localhost:5432/fulfillment");
        String user = env.getProperty("spring.datasource.username", "fulfillment");
        String pass = env.getProperty("spring.datasource.password", "fulfillment");
        if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
            URI uri = URI.create(url);
            String jdbc = "jdbc:postgresql://" + uri.getHost()
                    + (uri.getPort() > 0 ? ":" + uri.getPort() : "") + uri.getPath();
            if (uri.getUserInfo() != null && uri.getUserInfo().contains(":")) {
                String[] parts = uri.getUserInfo().split(":", 2);
                user = parts[0];
                pass = parts[1];
            }
            url = jdbc;
        }
        return DataSourceBuilder.create().url(url).username(user).password(pass).build();
    }
}
