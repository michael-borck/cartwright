// The desktop shell. Everything Cartwright does happens in the web page it
// shows; this adds native Save and Open windows, updates, and a place in the
// computer's keychain for the AI keys.

/** The keychain entry's service name: the app's identifier. */
const SERVICE: &str = "dev.borck.cartwright";

/** Only these two keys can be stored, so the page cannot use the keychain for anything else. */
fn entry(name: &str) -> Result<keyring::Entry, String> {
  match name {
    "anthropic" | "openai" => keyring::Entry::new(SERVICE, name).map_err(|e| e.to_string()),
    _ => Err(format!("no such key: {name}")),
  }
}

#[tauri::command]
fn secret_get(name: String) -> Result<Option<String>, String> {
  match entry(&name)?.get_password() {
    Ok(value) => Ok(Some(value)),
    Err(keyring::Error::NoEntry) => Ok(None),
    Err(e) => Err(e.to_string()),
  }
}

#[tauri::command]
fn secret_set(name: String, value: String) -> Result<(), String> {
  entry(&name)?.set_password(&value).map_err(|e| e.to_string())
}

#[tauri::command]
fn secret_delete(name: String) -> Result<(), String> {
  match entry(&name)?.delete_credential() {
    Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
    Err(e) => Err(e.to_string()),
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_dialog::init())
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_process::init())
    .plugin(tauri_plugin_updater::Builder::new().build())
    .invoke_handler(tauri::generate_handler![secret_get, secret_set, secret_delete])
    .run(tauri::generate_context!())
    .expect("error while running Cartwright");
}
