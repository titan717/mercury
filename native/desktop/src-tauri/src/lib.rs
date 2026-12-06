//! Mercury desktop: a native window around https://secretsgg.vercel.app.
//!
//! The web app does the work; this shell adds what a browser tab can't: an installer, signed
//! auto-updates from GitHub Releases (driven from the web UI through the updater plugin),
//! one window per machine, and microphone/camera access for calls on Linux.
use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.unminimize();
                let _ = w.show();
                let _ = w.set_focus();
            }
        }))
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            #[cfg(target_os = "linux")]
            if let Some(w) = app.get_webview_window("main") {
                // WebKitGTK ships with WebRTC and media capture off and denies permission
                // requests unless someone answers them. Calls need all three.
                let _ = w.with_webview(|wv| {
                    use webkit2gtk::{PermissionRequestExt, SettingsExt, WebViewExt};
                    let view = wv.inner();
                    if let Some(settings) = WebViewExt::settings(&view) {
                        settings.set_enable_webrtc(true);
                        settings.set_enable_media_stream(true);
                        settings.set_enable_mediasource(true);
                    }
                    view.connect_permission_request(|_, req| {
                        req.allow();
                        true
                    });
                });
            }
            let _ = app;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Mercury");
}
