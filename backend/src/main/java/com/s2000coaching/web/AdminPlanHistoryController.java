package com.s2000coaching.web;

import com.s2000coaching.service.PlanHistoryService;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** "Geçmiş": the days a plan was changed, and the plan as it stood at the end of one of them. */
@RestController
public class AdminPlanHistoryController {

	private final PlanHistoryService history;

	public AdminPlanHistoryController(PlanHistoryService history) {
		this.history = history;
	}

	@GetMapping("/api/admin/plans/{planId}/history")
	public List<PlanHistoryService.Entry> history(@PathVariable UUID planId) {
		return history.history(planId);
	}

	@GetMapping("/api/admin/plan-history/{snapshotId}")
	public PlanHistoryService.Snapshot snapshot(@PathVariable UUID snapshotId) {
		return history.get(snapshotId);
	}
}
