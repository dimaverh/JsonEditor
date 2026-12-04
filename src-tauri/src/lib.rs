mod mock_server;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .manage(mock_server::MockServer::default())
        .invoke_handler(tauri::generate_handler![
            mock_server::start_mock_server,
            mock_server::stop_mock_server
        ])
        .run(tauri::generate_context!())
        .expect("Не удалось запустить JSON Editor");
}
