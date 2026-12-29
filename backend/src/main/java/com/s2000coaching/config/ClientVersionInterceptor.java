package com.s2000coaching.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.nio.charset.StandardCharsets;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.servlet.HandlerInterceptor;

/**
 * Turns away an app build that is too old. The website is updated for everyone at once; an app installed from a
 * store can stay on an old build for weeks, and an API change that breaks it would leave the person with a broken
 * app until they update. A store build sends its build number in {@code X-Client-Version}; below the minimum set in
 * {@code app.client.min-version} it gets {@code 426} and a message in the usual {@code {"messages": [...]}} shape.
 *
 * <p>A request with no header, or one that is not a number, is the website (or something else) and always passes: the
 * check can only ever turn away a build that announces itself as old. With the default minimum of 0 it does nothing.
 */
public class ClientVersionInterceptor implements HandlerInterceptor {

	public static final String HEADER = "X-Client-Version";

	/** Whether the request comes from an installed app: only those send their build number. */
	public static boolean isPhoneApp(String header) {
		return header != null && header.trim().matches("\\d+");
	}

	private final int minVersion;

	public ClientVersionInterceptor(int minVersion) {
		this.minVersion = minVersion;
	}

	@Override
	public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler)
			throws Exception {
		if (minVersion <= 0 || HttpMethod.OPTIONS.matches(request.getMethod())) {
			return true;
		}
		String header = request.getHeader(HEADER);
		if (header == null) {
			return true;
		}
		int version;
		try {
			version = Integer.parseInt(header.trim());
		}
		catch (NumberFormatException ex) {
			return true;
		}
		if (version >= minVersion) {
			return true;
		}
		response.setStatus(HttpStatus.UPGRADE_REQUIRED.value());
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		response.setCharacterEncoding(StandardCharsets.UTF_8.name());
		response.getWriter().write("{\"messages\":[\"Uygulamanın bu sürümü artık desteklenmiyor. Mağazadan güncelle.\"]}");
		return false;
	}
}
