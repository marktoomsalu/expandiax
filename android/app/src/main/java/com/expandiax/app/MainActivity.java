package com.expandiax.app;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own native parts, before the bridge starts: World Connect and
        // Share to ExpandiaX. PhotoScanPlugin (Discover my world) stays out until it
        // works without broad photo access, which Google Play refused; without it
        // the website doesn't offer Discover my world on Android.
        registerPlugin(GlobeTouchPlugin.class);
        registerPlugin(ShareInPlugin.class);
        super.onCreate(savedInstanceState);
        // Opened from the gallery's Share: what was shared.
        ShareInPlugin.receive(this, getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Shared to while it was already open.
        ShareInPlugin.receive(this, intent);
    }
}
