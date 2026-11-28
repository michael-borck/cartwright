// The desktop shell. Everything Cartwright does happens in the web page it
// shows; this only adds native Save and Open windows.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .run(tauri::generate_context!())
    .expect("error while running Cartwright");
}
