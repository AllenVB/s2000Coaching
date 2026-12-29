package com.s2000coaching.web;

import com.s2000coaching.service.ClientErrorService;
import com.s2000coaching.web.dto.ClientErrorResponse;
import com.s2000coaching.web.dto.ReportClientErrorRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/** The app's error reports: public to send, coach-only to read (behind the session gate in {@code WebConfig}). */
@RestController
public class ClientErrorController {

	private final ClientErrorService service;

	public ClientErrorController(ClientErrorService service) {
		this.service = service;
	}

	@PostMapping("/api/client-errors")
	public ResponseEntity<Void> report(@Valid @RequestBody ReportClientErrorRequest request, HttpServletRequest http) {
		service.report(request, clientAddress(http));
		return ResponseEntity.noContent().build();
	}

	@GetMapping("/api/admin/client-errors")
	public List<ClientErrorResponse> list() {
		return service.list();
	}

	@DeleteMapping("/api/admin/client-errors/{id}")
	public ResponseEntity<Void> delete(@PathVariable UUID id) {
		service.delete(id);
		return ResponseEntity.noContent().build();
	}

	/** The last entry is the one our own proxy added; the ones before it are whatever the caller claimed. */
	private static String clientAddress(HttpServletRequest http) {
		String forwarded = http.getHeader("X-Forwarded-For");
		if (forwarded != null && !forwarded.isBlank()) {
			return forwarded.substring(forwarded.lastIndexOf(',') + 1).trim();
		}
		return http.getRemoteAddr();
	}
}
