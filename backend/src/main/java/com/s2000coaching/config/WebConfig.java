package com.s2000coaching.config;

import com.s2000coaching.service.CoachAuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {

	private final String[] allowedOrigins;
	private final CoachAuthService coachAuthService;
	private final int minClientVersion;

	public WebConfig(@Value("${app.cors.allowed-origins}") String allowedOrigins,
			@Value("${app.cors.app-origins:}") String appOrigins,
			@Lazy CoachAuthService coachAuthService,
			@Value("${app.client.min-version:0}") int minClientVersion) {
		this.allowedOrigins = java.util.stream.Stream.of(allowedOrigins.split(","), appOrigins.split(","))
				.flatMap(java.util.Arrays::stream)
				.map(String::trim)
				.filter(origin -> !origin.isEmpty())
				.distinct()
				.toArray(String[]::new);
		this.coachAuthService = coachAuthService;
		this.minClientVersion = minClientVersion;
	}

	@Override
	public void addCorsMappings(CorsRegistry registry) {
		registry.addMapping("/api/**")
				.allowedOrigins(allowedOrigins)
				.allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS");
	}

	@Override
	public void addInterceptors(InterceptorRegistry registry) {
		registry.addInterceptor(new ClientVersionInterceptor(minClientVersion)).addPathPatterns("/api/**");
		registry.addInterceptor(new CoachAuthInterceptor(coachAuthService))
				.addPathPatterns("/api/admin/**")
				// Signing in cannot itself require a session.
				.excludePathPatterns("/api/admin/auth/login");
	}
}
