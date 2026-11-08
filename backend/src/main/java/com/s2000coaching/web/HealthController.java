package com.s2000coaching.web;

import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * The address an uptime monitor asks: 200 when the server answers and can reach its database, 503 when it cannot.
 * It reveals nothing (no versions, no details) and reads no member data, so it is public. {@code /api/site} also
 * answers 200 on a healthy site, but it can be served from the web server's memory; this one goes to the database.
 */
@RestController
public class HealthController {

	private static final Logger log = LoggerFactory.getLogger(HealthController.class);

	private final JdbcTemplate jdbc;

	public HealthController(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	@GetMapping("/api/health")
	public ResponseEntity<Map<String, String>> health() {
		try {
			jdbc.queryForObject("select 1", Integer.class);
			return ResponseEntity.ok(Map.of("status", "UP"));
		}
		catch (RuntimeException ex) {
			log.warn("Health check: the database did not answer", ex);
			return ResponseEntity.status(503).body(Map.of("status", "DOWN"));
		}
	}
}
