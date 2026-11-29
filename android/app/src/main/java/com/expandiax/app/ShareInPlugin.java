package com.expandiax.app;

import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.media.MediaCodec;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.media.MediaMuxer;
import android.net.Uri;
import android.os.Parcelable;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Share to ExpandiaX on Android: photos and videos shared from the gallery
 * (Google Photos, Samsung Gallery, Files…) arrive here. They're copied into
 * the app at once (the gallery's permission to read them ends soon), and the
 * website's /share-in screen picks the trip, like the iPhone's share sheet,
 * using the same /api/share steps. On the phone, before anything is sent,
 * photos are made at most 2560 px as plain JPEG and videos are copied without
 * their metadata: no location or camera details leave the phone.
 *
 * Events: "shared" when something arrives while the app is open.
 */
@CapacitorPlugin(name = "ShareIn")
public class ShareInPlugin extends Plugin {

    static final class Item {
        String id;
        String kind; // image | video
        File file;
        String mime;
    }

    private static final Map<String, Item> pending = new LinkedHashMap<>();
    /** Copies still being made (the website waits for them). */
    private static final java.util.concurrent.atomic.AtomicInteger copying = new java.util.concurrent.atomic.AtomicInteger();
    private static ShareInPlugin live;
    private static final ExecutorService work = Executors.newFixedThreadPool(3);
    private static final long MAX_VIDEO_BYTES = 300L * 1024 * 1024;

    @Override
    public void load() {
        live = this;
    }

    /** From MainActivity: a share intent. Copies what came in, then tells the website. */
    static void receive(Context ctx, Intent intent) {
        if (intent == null) return;
        String action = intent.getAction();
        if (!Intent.ACTION_SEND.equals(action) && !Intent.ACTION_SEND_MULTIPLE.equals(action)) return;
        List<Uri> uris = new ArrayList<>();
        if (Intent.ACTION_SEND.equals(action)) {
            Parcelable p = intent.getParcelableExtra(Intent.EXTRA_STREAM);
            if (p instanceof Uri) uris.add((Uri) p);
        } else {
            ArrayList<Parcelable> list = intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (list != null) for (Parcelable p : list) if (p instanceof Uri) uris.add((Uri) p);
        }
        ClipData clip = intent.getClipData();
        if (uris.isEmpty() && clip != null) for (int i = 0; i < clip.getItemCount(); i++) if (clip.getItemAt(i).getUri() != null) uris.add(clip.getItemAt(i).getUri());
        // Handled: a rotation or a return to the app won't bring it in twice.
        intent.setAction(Intent.ACTION_MAIN);
        if (uris.isEmpty()) return;

        Context app = ctx.getApplicationContext();
        String fallbackType = intent.getType();
        copying.incrementAndGet();
        // Copied in the background (dozens of videos would freeze the app); the website waits for it.
        work.execute(() -> {
            try {
                copyIn(app, uris, fallbackType);
            } finally {
                copying.decrementAndGet();
            }
            if (live != null) live.notifyListeners("shared", new JSObject(), true);
        });
    }

    private static void copyIn(Context app, List<Uri> uris, String fallbackType) {
        File dir = new File(app.getCacheDir(), "shared-in");
        //noinspection ResultOfMethodCallIgnored
        dir.mkdirs();
        List<Item> copied = new ArrayList<>();
        for (Uri uri : uris.subList(0, Math.min(60, uris.size()))) {
            String mime = app.getContentResolver().getType(uri);
            if (mime == null) mime = fallbackType;
            if (mime == null || !(mime.startsWith("image/") || mime.startsWith("video/"))) continue;
            Item item = new Item();
            item.id = UUID.randomUUID().toString();
            item.kind = mime.startsWith("video/") ? "video" : "image";
            item.mime = mime;
            item.file = new File(dir, item.id);
            try (InputStream in = app.getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(item.file)) {
                if (in == null) continue;
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                copied.add(item);
            } catch (Exception ignored) {
                // That one couldn't be read: left out.
            }
        }
        if (copied.isEmpty()) return;
        synchronized (pending) {
            for (Item i : pending.values()) //noinspection ResultOfMethodCallIgnored
                i.file.delete();
            pending.clear();
            for (Item i : copied) pending.put(i.id, i);
        }
    }

    /** Whether something was shared in (or is still arriving): the website then opens /share-in. */
    @PluginMethod
    public void has(PluginCall call) {
        boolean any;
        synchronized (pending) {
            any = !pending.isEmpty();
        }
        JSObject r = new JSObject();
        r.put("waiting", any || copying.get() > 0);
        call.resolve(r);
    }

    /** What's waiting: kind, when (UTC, from the file) and where, read on the phone to pick the trip. */
    @PluginMethod
    public void pending(PluginCall call) {
        work.execute(() -> {
            // still copying: wait for it (a minute at most)
            for (int i = 0; i < 600 && copying.get() > 0; i++) {
                try {
                    Thread.sleep(100);
                } catch (InterruptedException e) {
                    break;
                }
            }
            List<Item> items;
            synchronized (pending) {
                items = new ArrayList<>(pending.values());
            }
            SimpleDateFormat iso = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US);
            iso.setTimeZone(TimeZone.getTimeZone("UTC"));
            JSArray out = new JSArray();
            for (Item i : items) {
                MediaPlace.Info info = MediaPlace.read(getContext(), Uri.fromFile(i.file), "video".equals(i.kind));
                JSObject o = new JSObject();
                o.put("id", i.id);
                o.put("kind", i.kind);
                if (info.taken > 0) o.put("t", iso.format(new java.util.Date(info.taken)));
                if (info.day != null) o.put("d", info.day);
                if (info.ok()) {
                    o.put("la", info.lat);
                    o.put("ln", info.lng);
                }
                out.put(o);
            }
            JSObject r = new JSObject();
            r.put("items", out);
            call.resolve(r);
        });
    }

    /** Small pictures for the screen, as JPEG (base64). */
    @PluginMethod
    public void images(PluginCall call) {
        JSArray ids = call.getArray("ids");
        int size = Math.max(64, Math.min(2048, call.getInt("size", 360)));
        work.execute(() -> {
            JSObject images = new JSObject();
            try {
                for (String id : ids == null ? new ArrayList<String>() : ids.<String>toList()) {
                    Item i;
                    synchronized (pending) {
                        i = pending.get(id);
                    }
                    if (i == null) continue;
                    String b64 = Pictures.jpegBase64(getContext(), Uri.fromFile(i.file), "video".equals(i.kind), size, 0.78);
                    if (b64 != null) images.put(id, b64);
                }
            } catch (Exception ignored) {
                // Left out.
            }
            JSObject r = new JSObject();
            r.put("images", images);
            call.resolve(r);
        });
    }

    /** Prepares one (no location, photo ≤ 2560 px) and PUTs it to the signed upload address. */
    @PluginMethod
    public void upload(PluginCall call) {
        String id = call.getString("id"), url = call.getString("url");
        Item i;
        synchronized (pending) {
            i = id == null ? null : pending.get(id);
        }
        if (i == null || url == null) {
            call.reject("Nothing to send");
            return;
        }
        work.execute(() -> {
            File ready = null;
            try {
                boolean video = "video".equals(i.kind);
                ready = video ? withoutMetadata(i.file) : photo(i.file);
                if (ready == null) {
                    call.reject(video ? "That video couldn't be read." : "That photo couldn't be read.");
                    return;
                }
                if (video && ready.length() > MAX_VIDEO_BYTES) {
                    call.reject("too-big");
                    return;
                }
                for (int attempt = 0; attempt < 3; attempt++) {
                    if (put(url, ready, video ? "video/mp4" : "image/jpeg")) {
                        JSObject r = new JSObject();
                        r.put("ok", true);
                        call.resolve(r);
                        return;
                    }
                    Thread.sleep(1500L * (attempt + 1));
                }
                call.reject("upload-failed");
            } catch (Exception e) {
                call.reject("upload-failed");
            } finally {
                if (ready != null && !ready.equals(i.file)) //noinspection ResultOfMethodCallIgnored
                    ready.delete();
            }
        });
    }

    /** Done or cancelled: the copies go. */
    @PluginMethod
    public void clear(PluginCall call) {
        synchronized (pending) {
            for (Item i : pending.values()) //noinspection ResultOfMethodCallIgnored
                i.file.delete();
            pending.clear();
        }
        call.resolve();
    }

    /** Back to where they shared from (the gallery). */
    @PluginMethod
    public void back(PluginCall call) {
        if (getActivity() != null) getActivity().runOnUiThread(() -> getActivity().moveTaskToBack(true));
        call.resolve();
    }

    // MARK: making them ready

    private File photo(File src) {
        byte[] jpeg = Pictures.jpeg(getContext(), Uri.fromFile(src), false, 2560, 0.85);
        if (jpeg == null) return null;
        File out = new File(src.getParentFile(), src.getName() + ".jpg");
        try (OutputStream o = new FileOutputStream(out)) {
            o.write(jpeg);
            return out;
        } catch (Exception e) {
            return null;
        }
    }

    /** The same video, its picture and sound only: no location, no camera details (only the way up is kept). */
    private File withoutMetadata(File src) {
        File out = new File(src.getParentFile(), src.getName() + ".mp4");
        MediaExtractor ex = new MediaExtractor();
        MediaMuxer mux = null;
        try {
            ex.setDataSource(src.getAbsolutePath());
            mux = new MediaMuxer(out.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            MediaMetadataRetriever mmr = new MediaMetadataRetriever();
            try {
                mmr.setDataSource(src.getAbsolutePath());
                String rot = mmr.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION);
                if (rot != null) mux.setOrientationHint(Integer.parseInt(rot));
            } finally {
                mmr.release();
            }
            int tracks = ex.getTrackCount();
            int[] map = new int[tracks];
            int maxSize = 1 << 20;
            for (int t = 0; t < tracks; t++) {
                MediaFormat f = ex.getTrackFormat(t);
                String mime = f.getString(MediaFormat.KEY_MIME);
                if (mime == null || !(mime.startsWith("video/") || mime.startsWith("audio/"))) {
                    map[t] = -1;
                    continue;
                }
                ex.selectTrack(t);
                map[t] = mux.addTrack(f);
                if (f.containsKey(MediaFormat.KEY_MAX_INPUT_SIZE)) maxSize = Math.max(maxSize, f.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE));
            }
            mux.start();
            ByteBuffer buf = ByteBuffer.allocate(Math.max(maxSize, 4 << 20));
            MediaCodec.BufferInfo info = new MediaCodec.BufferInfo();
            while (true) {
                info.offset = 0;
                info.size = ex.readSampleData(buf, 0);
                if (info.size < 0) break;
                int t = ex.getSampleTrackIndex();
                if (t >= 0 && map[t] >= 0) {
                    info.presentationTimeUs = ex.getSampleTime();
                    info.flags = (ex.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0;
                    mux.writeSampleData(map[t], buf, info);
                }
                ex.advance();
            }
            mux.stop();
            return out;
        } catch (Exception e) {
            //noinspection ResultOfMethodCallIgnored
            out.delete();
            return null;
        } finally {
            ex.release();
            if (mux != null) {
                try {
                    mux.release();
                } catch (Exception ignored) {
                    // Fine.
                }
            }
        }
    }

    private static boolean put(String url, File file, String type) {
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setRequestMethod("PUT");
            c.setDoOutput(true);
            c.setConnectTimeout(20_000);
            c.setReadTimeout(300_000);
            c.setRequestProperty("Content-Type", type);
            c.setRequestProperty("Cache-Control", "max-age=3600");
            c.setFixedLengthStreamingMode(file.length());
            try (InputStream in = new FileInputStream(file); OutputStream o = c.getOutputStream()) {
                byte[] buf = new byte[1 << 16];
                int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
            }
            return c.getResponseCode() < 300;
        } catch (Exception e) {
            return false;
        } finally {
            if (c != null) c.disconnect();
        }
    }
}
