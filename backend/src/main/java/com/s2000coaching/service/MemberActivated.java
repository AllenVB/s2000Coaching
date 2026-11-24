package com.s2000coaching.service;

import java.util.UUID;

/** A member's account became active (verified, or opened without verification). Heard after the change is saved. */
public record MemberActivated(UUID memberId) {
}
