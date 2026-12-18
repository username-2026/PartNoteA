# Keep @JavascriptInterface methods for WebView bridge
-keepattributes JavascriptInterface, *Annotation*
-keepclassmembers class com.cosmo.partsnote.WebAppBridge {
    @android.webkit.JavascriptInterface <methods>;
}

# Keep WorkManager Workers & AndroidX Startup Initializers for R8 release builds
-keep class com.cosmo.partsnote.*Worker { *; }
-keep class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.work.Worker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep class * extends androidx.startup.Initializer { *; }

# Strip verbose debug logs in release builds
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}
