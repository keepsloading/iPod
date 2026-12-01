package com.keepsloading.ipod.twa;

import android.app.Activity;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.trusted.TrustedWebActivityDisplayMode;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import com.google.androidbrowserhelper.trusted.TwaLauncher;

import java.util.Arrays;
import java.util.List;

public class BraveLauncherActivity extends Activity {
    private static final String DEFAULT_URL =
        "https://ipod-classic.aceso-6c492cb62d.workers.dev/ipod";

    private static final List<String> BRAVE_PACKAGES = Arrays.asList(
        "com.brave.browser",
        "com.brave.browser_beta",
        "com.brave.browser_nightly"
    );

    private TwaLauncher twaLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Uri launchUri = getIntent() != null && getIntent().getData() != null
            ? getIntent().getData()
            : Uri.parse(DEFAULT_URL);

        String bravePackage = findBravePackage();
        twaLauncher = bravePackage != null
            ? new TwaLauncher(this, bravePackage, TwaLauncher.DEFAULT_SESSION_ID, null)
            : new TwaLauncher(this);

        CustomTabColorSchemeParams darkParams = new CustomTabColorSchemeParams.Builder()
            .setToolbarColor(Color.BLACK)
            .setNavigationBarColor(Color.BLACK)
            .build();

        int cutoutMode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
            : 0;

        TrustedWebActivityIntentBuilder builder = new TrustedWebActivityIntentBuilder(launchUri)
            .setDefaultColorSchemeParams(darkParams)
            .setDisplayMode(new TrustedWebActivityDisplayMode.ImmersiveMode(true, cutoutMode));

        twaLauncher.launch(builder, null, () -> finish());
    }

    private String findBravePackage() {
        String customTabsBrave = CustomTabsClient.getPackageName(this, BRAVE_PACKAGES, true);
        if (customTabsBrave != null) {
            return customTabsBrave;
        }
        PackageManager pm = getPackageManager();
        for (String pkg : BRAVE_PACKAGES) {
            try {
                pm.getPackageInfo(pkg, 0);
                return pkg;
            } catch (PackageManager.NameNotFoundException ignored) {
                // Try next Brave channel
            }
        }
        return null;
    }

    @Override
    protected void onDestroy() {
        if (twaLauncher != null) {
            twaLauncher.destroy();
        }
        super.onDestroy();
    }
}
