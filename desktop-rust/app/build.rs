fn main() {
    // Listing the commands makes Tauri refuse every page that was not given them explicitly.
    let commands = tauri_build::AppManifest::new().commands(&[
        "beat",
        "report_error",
        "prepare_media",
        "forget_media",
        "clear_media",
        "get_settings",
        "save_settings",
        "retry",
    ]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("Tauri build setup failed");
}
