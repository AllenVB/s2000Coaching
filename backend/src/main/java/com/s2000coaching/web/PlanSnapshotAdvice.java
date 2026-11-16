package com.s2000coaching.web;

import com.s2000coaching.service.PlanHistoryService;
import com.s2000coaching.web.dto.CardioPlanDtos;
import com.s2000coaching.web.dto.NutritionPlanResponse;
import com.s2000coaching.web.dto.TrainingPlanResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;

/**
 * Hands every changed plan the coach's editors send back to the plan history. Only changes (not GET) under
 * /api/admin, and only the three plan answers; recording never fails the change itself.
 */
@RestControllerAdvice
public class PlanSnapshotAdvice implements ResponseBodyAdvice<Object> {

	private static final Logger log = LoggerFactory.getLogger(PlanSnapshotAdvice.class);

	// Through a provider: controller slice tests load this advice without the history service, and simply skip it.
	private final ObjectProvider<PlanHistoryService> history;

	public PlanSnapshotAdvice(ObjectProvider<PlanHistoryService> history) {
		this.history = history;
	}

	@Override
	public boolean supports(MethodParameter returnType, Class<? extends HttpMessageConverter<?>> converterType) {
		return true;
	}

	@Override
	public Object beforeBodyWrite(Object body, MethodParameter returnType, MediaType contentType,
			Class<? extends HttpMessageConverter<?>> converterType, ServerHttpRequest request, ServerHttpResponse response) {
		PlanHistoryService service = history.getIfAvailable();
		if (service == null || body == null || request.getMethod() == HttpMethod.GET
				|| !request.getURI().getPath().startsWith("/api/admin/")) {
			return body;
		}
		try {
			switch (body) {
				case TrainingPlanResponse plan -> service.record("TRAINING", plan.id(), plan.name(), plan);
				case NutritionPlanResponse plan -> service.record("NUTRITION", plan.id(), plan.name(), plan);
				case CardioPlanDtos.Plan plan -> service.record("CARDIO", plan.id(), plan.name(), plan);
				default -> {
				}
			}
		} catch (RuntimeException e) {
			log.warn("Plan geçmişi kaydedilemedi: {}", e.getMessage());
		}
		return body;
	}
}
