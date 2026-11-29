package com.expandiax.app;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Matrix;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.util.Base64;
import android.util.Size;

import androidx.exifinterface.media.ExifInterface;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * Pictures of photos and videos at a given size, as JPEG with nothing in it
 * but the picture: Bitmap.compress writes no location or camera details.
 */
final class Pictures {
    private Pictures() {}

    static String jpegBase64(Context ctx, Uri uri, boolean video, int size, double quality) {
        byte[] jpeg = jpeg(ctx, uri, video, size, quality);
        return jpeg == null ? null : Base64.encodeToString(jpeg, Base64.NO_WRAP);
    }

    static byte[] jpeg(Context ctx, Uri uri, boolean video, int size, double quality) {
        Bitmap bmp = null;
        try {
            bmp = video ? videoFrame(ctx, uri, size) : photo(ctx, uri, size);
            if (bmp == null) return null;
            bmp = fit(bmp, size);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, (int) Math.round(quality * 100), out);
            return out.toByteArray();
        } catch (Throwable e) {
            return null;
        } finally {
            if (bmp != null) bmp.recycle();
        }
    }

    /** A photo decoded at about the size needed (never the whole 50 MP in memory), turned the right way up. */
    private static Bitmap photo(Context ctx, Uri uri, int size) throws Exception {
        BitmapFactory.Options bounds = new BitmapFactory.Options();
        bounds.inJustDecodeBounds = true;
        try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
            BitmapFactory.decodeStream(in, null, bounds);
        }
        Bitmap bmp = null;
        if (bounds.outWidth > 0 && bounds.outHeight > 0) {
            int sample = 1;
            while (Math.max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= size) sample *= 2;
            BitmapFactory.Options opts = new BitmapFactory.Options();
            opts.inSampleSize = sample;
            try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
                bmp = BitmapFactory.decodeStream(in, null, opts);
            }
        }
        // HEIC and others BitmapFactory can't read: the system's own picture of it.
        if (bmp == null && Build.VERSION.SDK_INT >= 29) {
            bmp = ctx.getContentResolver().loadThumbnail(uri, new Size(size, size), null);
            return bmp;
        }
        if (bmp == null) return null;
        int rotation = 0;
        try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
            if (in != null) rotation = new ExifInterface(in).getRotationDegrees();
        } catch (Exception ignored) {
            // Upright, then.
        }
        if (rotation != 0) {
            Matrix m = new Matrix();
            m.postRotate(rotation);
            Bitmap turned = Bitmap.createBitmap(bmp, 0, 0, bmp.getWidth(), bmp.getHeight(), m, true);
            if (turned != bmp) bmp.recycle();
            bmp = turned;
        }
        return bmp;
    }

    private static Bitmap videoFrame(Context ctx, Uri uri, int size) throws Exception {
        if (Build.VERSION.SDK_INT >= 29) {
            try {
                return ctx.getContentResolver().loadThumbnail(uri, new Size(size, size), null);
            } catch (Exception ignored) {
                // A shared file, not in the library: take a frame.
            }
        }
        MediaMetadataRetriever mmr = new MediaMetadataRetriever();
        try {
            mmr.setDataSource(ctx, uri);
            return mmr.getFrameAtTime(1_000_000, MediaMetadataRetriever.OPTION_CLOSEST_SYNC);
        } finally {
            try {
                mmr.release();
            } catch (Exception ignored) {
                // Fine.
            }
        }
    }

    /** At most `size` on the long side. */
    private static Bitmap fit(Bitmap bmp, int size) {
        int w = bmp.getWidth(), h = bmp.getHeight();
        int longSide = Math.max(w, h);
        if (longSide <= size) return bmp;
        double k = (double) size / longSide;
        Bitmap small = Bitmap.createScaledBitmap(bmp, Math.max(1, (int) Math.round(w * k)), Math.max(1, (int) Math.round(h * k)), true);
        if (small != bmp) bmp.recycle();
        return small;
    }
}
