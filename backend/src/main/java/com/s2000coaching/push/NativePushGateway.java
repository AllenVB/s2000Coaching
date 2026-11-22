package com.s2000coaching.push;

/** Notifications to the installed app (iOS through APNs, Android through Firebase), next to Web Push for browsers. */
public interface NativePushGateway {

	/** The {@code DeviceToken} platform this gateway serves: {@code IOS} or {@code ANDROID}. */
	String platform();

	boolean enabled();

	PushGateway.Result send(String deviceToken, String title, String body, String url);
}
