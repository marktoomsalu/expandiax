package com.expandiax.app;

import android.content.Intent;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // The app's own native parts, before the bridge starts: World Connect,
        // Discover my world (the photo scan) and Share to ExpandiaX.
        registerPlugin(GlobeTouchPlugin.class);
        registerPlugin(PhotoScanPlugin.class);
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
