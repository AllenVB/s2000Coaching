package com.s2000coaching.push;

/** Notifications to the installed app (iOS through APNs, Android through Firebase), next to Web Push for browsers. */
public interface NativePushGateway {

	/** The {@code DeviceToken} platform this gateway serves: {@code IOS} or {@code ANDROID}. */
	String platform();

	boolean enabled();

	default PushGateway.Result send(String deviceToken, String title, String body, String url) {
		return send(deviceToken, title, body, url, null);
	}

	/**
	 * @param badge the number for the app icon (unread notifications), or null to leave the icon as it is: the
	 *              member turned the number off on that phone
	 */
	PushGateway.Result send(String deviceToken, String title, String body, String url, Integer badge);
}
