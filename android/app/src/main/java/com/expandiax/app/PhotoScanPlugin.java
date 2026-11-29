package com.expandiax.app;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * "Discover my world" on Android: the trips hiding in the photo library.
 *
 * The same as the iPhone's PhotoScanPlugin.swift, answer for answer, so the
 * website runs the whole experience unchanged: only WHEN and WHERE photos were
 * taken are read, here on the phone, and summed up per day and place (with
 * the best one to show) and in "moments" (many photos in one spot within a few
 * hours: a concert, a match). Nothing leaves the phone here. Pictures are only
 * made (images) for the cards on screen and, for a kept trip, its cover,
 * without location or camera data.
 *
 * Android's photo access: "Allow all" is full, "Allow limited access"
 * (Android 14 on) is limited. The places in photos need Access media location.
 */
@CapacitorPlugin(
    name = "PhotoScan",
    permissions = {
        @Permission(alias = "media", strings = { Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO }),
        @Permission(alias = "selected", strings = { Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "mediaLocation", strings = { Manifest.permission.ACCESS_MEDIA_LOCATION }),
    }
)
public class PhotoScanPlugin extends Plugin {

    private static final String PREFS = "expandiax.photoscan";
    private final ExecutorService work = Executors.newSingleThreadExecutor();

    // MARK: access

    private String[] aliasesForThisPhone() {
        if (Build.VERSION.SDK_INT >= 34) return new String[] { "media", "selected", "mediaLocation" };
        if (Build.VERSION.SDK_INT >= 33) return new String[] { "media", "mediaLocation" };
        if (Build.VERSION.SDK_INT >= 29) return new String[] { "storage", "mediaLocation" };
        return new String[] { "storage" };
    }

    private boolean granted(String permission) {
        return ContextCompat.checkSelfPermission(getContext(), permission) == PackageManager.PERMISSION_GRANTED;
    }

    /** "full", "limited", "ask" (Android will show its question) or "denied" (only Settings now). */
    private String status() {
        String main = Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE;
        if (granted(main)) return "full";
        if (Build.VERSION.SDK_INT >= 34 && granted(Manifest.permission.READ_MEDIA_VISUAL_USER_SELECTED)) return "limited";
        boolean asked = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("asked", false);
        if (!asked) return "ask";
        // Said no once: Android still asks again. Said no twice (or "don't ask again"): Settings only.
        return getActivity() != null && ActivityCompat.shouldShowRequestPermissionRationale(getActivity(), main) ? "ask" : "denied";
    }

    private JSObject statusResult() {
        JSObject r = new JSObject();
        r.put("status", status());
        return r;
    }

    @PluginMethod
    public void access(PluginCall call) {
        call.resolve(statusResult());
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        if ("full".equals(status())) {
            call.resolve(statusResult());
            return;
        }
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("asked", true).apply();
        requestPermissionForAliases(aliasesForThisPhone(), call, "afterAsking");
    }

    @PermissionCallback
    private void afterAsking(PluginCall call) {
        call.resolve(statusResult());
    }

    /** The app's page in Settings, for someone who said no and changed their mind. */
    @PluginMethod
    public void openSettings(PluginCall call) {
        Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
        call.resolve();
    }

    /** With limited access: Android's own question again, where more photos can be chosen. */
    @PluginMethod
    public void chooseMore(PluginCall call) {
        requestPermissionForAliases(aliasesForThisPhone(), call, "afterAsking");
    }

    // MARK: the scan

    private static class Place {
        String day;
        double latSum, lngSum, bestScore;
        int count, favourites;
        String best;
    }

    private static class Shot {
        double time, lat, lng, score;
        String id;
        boolean favourite, video;
    }

    private static class Moment {
        double start, end, latSum, lngSum;
        int count, videos, favourites;
        List<Object[]> shots = new ArrayList<>();
        double lat() { return latSum / count; }
        double lng() { return lngSum / count; }
    }

    private static SimpleDateFormat utc(String pattern) {
        SimpleDateFormat f = new SimpleDateFormat(pattern, Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f;
    }

    /** One row of the library: what MediaStore knows, before the file is read for its place. */
    private static class Row {
        long id;
        boolean video, favourite, screenshot;
        long taken; // ms, UTC; 0 when unknown
        long pixels;
    }

    private List<Row> library(Long fromMs, Long toMs, boolean videos) {
        List<Row> rows = new ArrayList<>();
        ContentResolver cr = getContext().getContentResolver();
        Uri files = MediaStore.Files.getContentUri("external");
        List<String> cols = new ArrayList<>();
        Collections.addAll(cols, MediaStore.Files.FileColumns._ID, MediaStore.Files.FileColumns.MEDIA_TYPE, MediaStore.MediaColumns.DATE_TAKEN,
            MediaStore.MediaColumns.WIDTH, MediaStore.MediaColumns.HEIGHT);
        if (Build.VERSION.SDK_INT >= 30) cols.add(MediaStore.MediaColumns.IS_FAVORITE);
        cols.add(Build.VERSION.SDK_INT >= 29 ? MediaStore.MediaColumns.RELATIVE_PATH : MediaStore.MediaColumns.DATA);
        String sel = videos
            ? "(" + MediaStore.Files.FileColumns.MEDIA_TYPE + "=1 OR " + MediaStore.Files.FileColumns.MEDIA_TYPE + "=3)"
            : MediaStore.Files.FileColumns.MEDIA_TYPE + "=1";
        List<String> args = new ArrayList<>();
        if (fromMs != null) {
            sel += " AND " + MediaStore.MediaColumns.DATE_TAKEN + ">=? AND " + MediaStore.MediaColumns.DATE_TAKEN + "<?";
            args.add(String.valueOf(fromMs));
            args.add(String.valueOf(toMs));
        }
        try (Cursor c = cr.query(files, cols.toArray(new String[0]), sel, args.toArray(new String[0]), MediaStore.MediaColumns.DATE_TAKEN + " ASC")) {
            if (c == null) return rows;
            int iId = c.getColumnIndex(MediaStore.Files.FileColumns._ID), iType = c.getColumnIndex(MediaStore.Files.FileColumns.MEDIA_TYPE);
            int iTaken = c.getColumnIndex(MediaStore.MediaColumns.DATE_TAKEN), iW = c.getColumnIndex(MediaStore.MediaColumns.WIDTH);
            int iH = c.getColumnIndex(MediaStore.MediaColumns.HEIGHT);
            int iFav = Build.VERSION.SDK_INT >= 30 ? c.getColumnIndex(MediaStore.MediaColumns.IS_FAVORITE) : -1;
            int iPath = c.getColumnIndex(Build.VERSION.SDK_INT >= 29 ? MediaStore.MediaColumns.RELATIVE_PATH : MediaStore.MediaColumns.DATA);
            while (c.moveToNext()) {
                Row r = new Row();
                r.id = c.getLong(iId);
                r.video = c.getInt(iType) == 3;
                r.taken = c.isNull(iTaken) ? 0 : c.getLong(iTaken);
                r.pixels = (long) c.getInt(iW) * (long) c.getInt(iH);
                r.favourite = iFav >= 0 && c.getInt(iFav) == 1;
                String path = iPath >= 0 ? c.getString(iPath) : null;
                r.screenshot = path != null && path.toLowerCase(Locale.ROOT).contains("screenshot");
                rows.add(r);
            }
        } catch (Exception ignored) {
            // A phone without a library, or no access: nothing to look at.
        }
        return rows;
    }

    static String idOf(Row r) { return (r.video ? "v" : "i") + r.id; }

    /** Every photo and video with a place and a date, per day and place, and the moments. */
    @PluginMethod
    public void scan(PluginCall call) {
        work.execute(() -> {
            List<Row> rows = library(null, null, true);
            int total = rows.size();
            AtomicInteger done = new AtomicInteger(), located = new AtomicInteger();
            List<Shot> shots = Collections.synchronizedList(new ArrayList<>());

            // Reading each file's place is the slow part: a few at a time.
            ExecutorService pool = Executors.newFixedThreadPool(4);
            for (Row r : rows) {
                pool.execute(() -> {
                    try {
                        MediaPlace.Info info = MediaPlace.read(getContext(), r.id, r.video);
                        long taken = r.taken > 0 ? r.taken : info.taken;
                        if (info.ok() && taken > 0) {
                            located.incrementAndGet();
                            Shot s = new Shot();
                            // The day where it was taken: UTC moved by the longitude (an hour per 15°).
                            s.time = taken / 1000.0 + info.lng * 240;
                            s.lat = info.lat;
                            s.lng = info.lng;
                            s.id = idOf(r);
                            s.favourite = r.favourite;
                            s.video = r.video;
                            boolean weak = r.video || r.screenshot;
                            s.score = (r.favourite ? 1000.0 : 0) + (weak ? -500 : 0) + r.pixels / 1e8;
                            shots.add(s);
                        }
                    } finally {
                        done.incrementAndGet();
                    }
                });
            }
            pool.shutdown();
            try {
                while (!pool.awaitTermination(120, TimeUnit.MILLISECONDS)) {
                    JSObject p = new JSObject();
                    p.put("done", done.get());
                    p.put("total", total);
                    p.put("located", located.get());
                    notifyListeners("progress", p);
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            JSObject last = new JSObject();
            last.put("done", total);
            last.put("total", total);
            last.put("located", located.get());
            notifyListeners("progress", last);

            SimpleDateFormat day = utc("yyyy-MM-dd"), stamp = utc("yyyy-MM-dd'T'HH:mm");
            List<Shot> all = new ArrayList<>(shots);
            all.sort((a, b) -> Double.compare(a.time, b.time));

            // Per day and place (about 5 km squares).
            Map<String, Place> places = new HashMap<>();
            for (Shot s : all) {
                String d = day.format(new java.util.Date((long) (s.time * 1000)));
                double la = Math.round(s.lat * 20) / 20.0, ln = Math.round(s.lng * 20) / 20.0;
                String key = d + "|" + la + "|" + ln;
                Place p = places.get(key);
                if (p == null) {
                    p = new Place();
                    p.day = d;
                    p.best = s.id;
                    p.bestScore = s.score;
                    places.put(key, p);
                } else if (s.score > p.bestScore) {
                    p.best = s.id;
                    p.bestScore = s.score;
                }
                p.count++;
                if (s.favourite) p.favourites++;
                p.latSum += s.lat;
                p.lngSum += s.lng;
            }

            // Moments: 90 minutes at most between two photos, half a kilometre from the middle.
            List<Moment> moments = new ArrayList<>();
            Moment cur = null;
            for (Shot s : all) {
                if (cur != null) {
                    double dLat = (s.lat - cur.lat()) * 111.0;
                    double dLng = (s.lng - cur.lng()) * 111.0 * Math.cos(cur.lat() * Math.PI / 180);
                    if (s.time - cur.end <= 90 * 60 && dLat * dLat + dLng * dLng <= 0.25) {
                        cur.end = s.time;
                        cur.latSum += s.lat;
                        cur.lngSum += s.lng;
                        cur.count++;
                        if (s.video) cur.videos++;
                        if (s.favourite) cur.favourites++;
                        cur.shots.add(new Object[] { s.id, s.score });
                        continue;
                    }
                    if (cur.count >= 6 && cur.end - cur.start >= 25 * 60) moments.add(cur);
                }
                cur = new Moment();
                cur.start = s.time;
                cur.end = s.time;
                cur.latSum = s.lat;
                cur.lngSum = s.lng;
                cur.count = 1;
                cur.videos = s.video ? 1 : 0;
                cur.favourites = s.favourite ? 1 : 0;
                cur.shots.add(new Object[] { s.id, s.score });
            }
            if (cur != null && cur.count >= 6 && cur.end - cur.start >= 25 * 60) moments.add(cur);

            JSArray outPlaces = new JSArray();
            for (Place p : places.values()) {
                JSObject o = new JSObject();
                o.put("d", p.day);
                o.put("la", p.latSum / p.count);
                o.put("ln", p.lngSum / p.count);
                o.put("n", p.count);
                o.put("f", p.favourites);
                o.put("a", p.best);
                outPlaces.put(o);
            }
            JSArray outMoments = new JSArray();
            for (Moment m : moments) {
                m.shots.sort((a, b) -> Double.compare((double) b[1], (double) a[1]));
                JSArray best = new JSArray();
                for (int i = 0; i < Math.min(6, m.shots.size()); i++) best.put(m.shots.get(i)[0]);
                JSObject o = new JSObject();
                o.put("s", stamp.format(new java.util.Date((long) (m.start * 1000))));
                o.put("e", stamp.format(new java.util.Date((long) (m.end * 1000))));
                o.put("la", m.lat());
                o.put("ln", m.lng());
                o.put("n", m.count);
                o.put("v", m.videos);
                o.put("f", m.favourites);
                o.put("a", best);
                outMoments.put(o);
            }
            JSObject result = new JSObject();
            result.put("total", total);
            result.put("located", located.get());
            result.put("places", outPlaces);
            result.put("moments", outMoments);
            call.resolve(result);
        });
    }

    /** The photos taken on the given days (local to where each was taken), oldest first. Photos only, no screenshots. */
    @PluginMethod
    public void photosBetween(PluginCall call) {
        String fromDay = call.getString("from"), toDay = call.getString("to");
        if (fromDay == null || toDay == null) {
            call.reject("from and to are needed");
            return;
        }
        int limit = Math.max(1, Math.min(2000, call.getInt("limit", 600)));
        work.execute(() -> {
            SimpleDateFormat day = utc("yyyy-MM-dd"), stamp = utc("yyyy-MM-dd'T'HH:mm");
            long from, to;
            try {
                from = day.parse(fromDay).getTime();
                to = day.parse(toDay).getTime();
            } catch (Exception e) {
                call.reject("Dates are yyyy-MM-dd");
                return;
            }
            // A day on either side: local time can be up to 14 hours from UTC.
            List<Row> rows = library(from - 86_400_000L, to + 2 * 86_400_000L, false);
            double offsetHere = TimeZone.getDefault().getOffset(System.currentTimeMillis()) / 1000.0;
            JSArray out = new JSArray();
            int n = 0;
            for (Row r : rows) {
                if (r.screenshot || r.taken <= 0) continue;
                MediaPlace.Info info = MediaPlace.read(getContext(), r.id, false);
                double local = r.taken / 1000.0 + (info.ok() ? info.lng * 240 : offsetHere);
                java.util.Date at = new java.util.Date((long) (local * 1000));
                String d = day.format(at);
                if (d.compareTo(fromDay) < 0 || d.compareTo(toDay) > 0) continue;
                JSObject o = new JSObject();
                o.put("id", idOf(r));
                o.put("t", stamp.format(at));
                o.put("f", r.favourite);
                if (info.ok()) {
                    o.put("la", info.lat);
                    o.put("ln", info.lng);
                }
                out.put(o);
                if (++n >= limit) break;
            }
            JSObject result = new JSObject();
            result.put("photos", out);
            call.resolve(result);
        });
    }

    /** Pictures of the given photos, at most `size` px on the long side, as JPEG (base64) without location or camera data. */
    @PluginMethod
    public void images(PluginCall call) {
        JSArray ids = call.getArray("ids");
        int size = Math.max(64, Math.min(4096, call.getInt("size", 640)));
        double quality = Math.max(0.3, Math.min(0.95, call.getDouble("quality", 0.8)));
        work.execute(() -> {
            JSObject images = new JSObject();
            try {
                List<String> list = ids == null ? new ArrayList<>() : ids.toList();
                for (String id : list) {
                    if (id == null || id.length() < 2) continue;
                    boolean video = id.charAt(0) == 'v';
                    long n;
                    try {
                        n = Long.parseLong(id.substring(1));
                    } catch (NumberFormatException e) {
                        continue;
                    }
                    Uri uri = ContentUris.withAppendedId(video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI, n);
                    String b64 = Pictures.jpegBase64(getContext(), uri, video, size, quality);
                    if (b64 != null) images.put(id, b64);
                }
            } catch (Exception ignored) {
                // Whatever couldn't be made is left out.
            }
            JSObject result = new JSObject();
            result.put("images", images);
            call.resolve(result);
        });
    }
}
