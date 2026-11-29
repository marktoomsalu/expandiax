package com.expandiax.app;

import android.content.ContentUris;
import android.content.Context;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.provider.MediaStore;
import android.util.Log;

import androidx.exifinterface.media.ExifInterface;

import java.io.InputStream;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Where and when a photo or video was taken, read from the file on the phone.
 * Android hides a photo's place from apps unless it asks for the original
 * (Access media location), so MediaStore items are opened that way.
 */
final class MediaPlace {
    private MediaPlace() {}

    static final class Info {
        double lat, lng;
        boolean has;
        /** ms UTC from the file itself (0: unknown). */
        long taken;
        /** The day as it was where it was taken (yyyy-MM-dd), from the photo's own clock; null: unknown. */
        String day;

        boolean ok() { return has && !(lat == 0 && lng == 0) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180; }
    }

    /** A MediaStore photo or video. */
    static Info read(Context ctx, long id, boolean video) {
        Uri uri = ContentUris.withAppendedId(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                uri = MediaStore.setRequireOriginal(uri);
            } catch (Exception ignored) {
                // Without Access media location the place is hidden: then there's none.
            }
        }
        return read(ctx, uri, video);
    }

    /** Any photo or video by its address (a shared file, or a MediaStore item). */
    static Info read(Context ctx, Uri uri, boolean video) {
        Info info = new Info();
        try {
            if (video) readVideo(ctx, uri, info);
            else readPhoto(ctx, uri, info);
        } catch (Throwable e) {
            // Unreadable: no place.
            Log.w("ExpandiaX", "MediaPlace: couldn't read " + uri + ": " + e);
        }
        return info;
    }

    private static void readPhoto(Context ctx, Uri uri, Info info) throws Exception {
        ExifInterface exif;
        try (ParcelFileDescriptor pfd = ctx.getContentResolver().openFileDescriptor(uri, "r")) {
            if (pfd != null) {
                exif = new ExifInterface(pfd.getFileDescriptor());
                fromExif(exif, info);
                return;
            }
        } catch (Exception e) {
            // Some providers only give a stream.
            Log.w("ExpandiaX", "MediaPlace: no file for " + uri + ": " + e);
        }
        try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
            if (in == null) return;
            exif = new ExifInterface(in);
            fromExif(exif, info);
        }
    }

    private static void fromExif(ExifInterface exif, Info info) {
        double[] ll = exif.getLatLong();
        if (ll != null) {
            info.lat = ll[0];
            info.lng = ll[1];
            info.has = true;
            // A place that isn't where you were: taken from a plane (high up, or fast).
            double alt = exif.getAltitude(0);
            if (alt > 4500) info.has = false;
            double speed = exif.getAttributeDouble(ExifInterface.TAG_GPS_SPEED, -1);
            if (speed >= 0) {
                String ref = exif.getAttribute(ExifInterface.TAG_GPS_SPEED_REF);
                double kmh = "M".equals(ref) ? speed * 1.609 : "N".equals(ref) ? speed * 1.852 : speed;
                if (kmh > 250) info.has = false;
            }
            String err = exif.getAttribute(ExifInterface.TAG_GPS_H_POSITIONING_ERROR);
            if (err != null) {
                try {
                    String[] f = err.split("/");
                    double m = f.length == 2 ? Double.parseDouble(f[0]) / Double.parseDouble(f[1]) : Double.parseDouble(err);
                    if (m > 1500) info.has = false;
                } catch (NumberFormatException ignored) {
                    // Fine.
                }
            }
        }
        Long t = exif.getDateTimeOriginal();
        if (t != null && t > 0) info.taken = t;
        // "2024:05:03 18:22:10": the day as it was there.
        String stamp = exif.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL);
        if (stamp != null && stamp.length() >= 10 && stamp.charAt(4) == ':') info.day = stamp.substring(0, 10).replace(':', '-');
    }

    private static final Pattern ISO6709 = Pattern.compile("([+-]\\d+(?:\\.\\d+)?)([+-]\\d+(?:\\.\\d+)?)");

    private static void readVideo(Context ctx, Uri uri, Info info) throws Exception {
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(ctx, uri);
            String loc = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION);
            if (loc != null) {
                Matcher m = ISO6709.matcher(loc);
                if (m.find()) {
                    info.lat = Double.parseDouble(m.group(1));
                    info.lng = Double.parseDouble(m.group(2));
                    info.has = true;
                }
            }
            String date = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DATE);
            if (date != null) {
                // "20260712T183005.000Z"
                try {
                    java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyyMMdd'T'HHmmss", java.util.Locale.US);
                    f.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
                    java.util.Date d = f.parse(date.length() >= 15 ? date.substring(0, 15) : date);
                    if (d != null && d.getTime() > 86_400_000L * 365) {
                        info.taken = d.getTime();
                        info.day = f.format(d).substring(0, 8).replaceFirst("(\\d{4})(\\d{2})(\\d{2})", "$1-$2-$3");
                    }
                } catch (Exception ignored) {
                    // No date.
                }
            }
        } finally {
            try {
                mmr.release();
            } catch (Exception ignored) {
                // Fine.
            }
        }
    }
}
