package com.s2000coaching.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import javax.imageio.ImageIO;

/** Real, decodable images for tests of code that runs uploads through {@link PhotoSanitizer}. */
final class TestPhotos {

	/** Stands in for the GPS block a phone writes into EXIF; must not survive an upload. */
	static final String GPS_SECRET = "GPSLatitude41.0082N";

	private TestPhotos() {
	}

	static byte[] jpeg(int w, int h) {
		return encode("jpeg", w, h);
	}

	static byte[] png(int w, int h) {
		return encode("png", w, h);
	}

	private static byte[] encode(String format, int w, int h) {
		BufferedImage img = new BufferedImage(w, h, BufferedImage.TYPE_INT_RGB);
		var g = img.createGraphics();
		g.setColor(Color.ORANGE);
		g.fillRect(0, 0, w, h);
		g.dispose();
		ByteArrayOutputStream out = new ByteArrayOutputStream();
		try {
			ImageIO.write(img, format, out);
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
		return out.toByteArray();
	}

	/** A phone-style JPEG: an EXIF APP1 right after SOI with an orientation tag and {@link #GPS_SECRET}. */
	static byte[] phoneJpeg(int w, int h, int orientation) {
		byte[] jpeg = jpeg(w, h);
		ByteArrayOutputStream tiff = new ByteArrayOutputStream();
		tiff.writeBytes(new byte[] {'I', 'I', 42, 0, 8, 0, 0, 0, 1, 0, 0x12, 0x01, 3, 0, 1, 0, 0, 0,
				(byte) orientation, 0, 0, 0, 0, 0, 0, 0});
		tiff.writeBytes(GPS_SECRET.getBytes(StandardCharsets.US_ASCII));
		ByteArrayOutputStream app1 = new ByteArrayOutputStream();
		app1.writeBytes(new byte[] {'E', 'x', 'i', 'f', 0, 0});
		app1.writeBytes(tiff.toByteArray());
		int length = app1.size() + 2;

		ByteArrayOutputStream out = new ByteArrayOutputStream();
		out.write(jpeg, 0, 2);
		out.write(0xFF);
		out.write(0xE1);
		out.write(length >> 8);
		out.write(length & 0xFF);
		out.writeBytes(app1.toByteArray());
		out.write(jpeg, 2, jpeg.length - 2);
		return out.toByteArray();
	}

	static boolean contains(byte[] haystack, String needle) {
		return new String(haystack, StandardCharsets.ISO_8859_1).contains(needle);
	}

	static BufferedImage decode(byte[] bytes) {
		try {
			return ImageIO.read(new ByteArrayInputStream(bytes));
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
