package com.s2000coaching.push;

/** Notifications to the installed app (today: iOS through APNs), next to Web Push for browsers. */
public interface NativePushGateway {

	boolean enabled();

	PushGateway.Result send(String deviceToken, String title, String body, String url);
}
