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
	private final com.s2000coaching.service.PlanRestoreService restore;

	public AdminPlanHistoryController(PlanHistoryService history, com.s2000coaching.service.PlanRestoreService restore) {
		this.history = history;
		this.restore = restore;
	}

	/** Brings a day of the history back as a new plan beside the current one; the active plan stays as it is. */
	@org.springframework.web.bind.annotation.PostMapping("/api/admin/plan-history/{snapshotId}/restore")
	public Object restore(@PathVariable UUID snapshotId) {
		return restore.restore(snapshotId);
	}

	@GetMapping("/api/admin/plans/{planId}/history")
	public List<PlanHistoryService.Entry> history(@PathVariable UUID planId) {
		return history.history(planId);
	}

	/** The text "Öğrenciye bildir" starts from: what changed since the plan's previous day, for the coach to edit and send. */
	@GetMapping("/api/admin/plans/{planId}/change-summary")
	public java.util.Map<String, String> changeSummary(@PathVariable UUID planId) {
		return java.util.Map.of("text", history.changeSummary(planId));
	}

	@GetMapping("/api/admin/plan-history/{snapshotId}")
	public PlanHistoryService.Snapshot snapshot(@PathVariable UUID snapshotId) {
		return history.get(snapshotId);
	}
}
