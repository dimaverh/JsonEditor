use serde_json::Value;
use std::sync::Mutex;
use tauri::State;
use tiny_http::{Header, Response, Server};

#[derive(Default)]
pub struct MockServer {
    running: Mutex<Option<std::thread::JoinHandle<()>>>,
    stop: Mutex<Option<std::sync::mpsc::Sender<()>>>,
}

#[tauri::command]
pub fn start_mock_server(
    state: State<'_, MockServer>,
    port: u16,
    path: String,
    json: String,
) -> Result<String, String> {
    let mut running = state.running.lock().unwrap();

    if running.is_some() {
        return Err("Mock server is already running".into());
    }

    let route = if path.starts_with('/') {
        path
    } else {
        format!("/{}", path)
    };

    let parsed: Value = serde_json::from_str(&json)
        .map_err(|error| format!("Invalid JSON: {}", error))?;

    let server = Server::http(format!("127.0.0.1:{}", port))
        .map_err(|error| format!("Cannot start server: {}", error))?;

    let (tx, rx) = std::sync::mpsc::channel::<()>();

    let route_for_thread = route.clone();

    let handle = std::thread::spawn(move || {
        loop {
            match rx.try_recv() {
                Ok(_) | Err(std::sync::mpsc::TryRecvError::Disconnected) => break,
                Err(std::sync::mpsc::TryRecvError::Empty) => {}
            }

            if let Ok(Some(request)) =
                server.recv_timeout(std::time::Duration::from_millis(200))
            {
                let body = serde_json::to_string_pretty(&parsed).unwrap_or_default();

                let json_header = Header::from_bytes(
                    &b"Content-Type"[..],
                    &b"application/json; charset=utf-8"[..],
                )
                .unwrap();

                let response = if request.url() == route_for_thread {
                    Response::from_string(body).with_header(json_header)
                } else {
                    let not_found =
                        serde_json::json!({ "error": "Not found" }).to_string();

                    Response::from_string(not_found)
                        .with_header(json_header)
                        .with_status_code(404)
                };

                let _ = request.respond(response);
            }
        }
    });

    *running = Some(handle);
    *state.stop.lock().unwrap() = Some(tx);

    Ok(format!(
        "http://127.0.0.1:{}/{}",
        port,
        route.trim_start_matches('/')
    ))
}

#[tauri::command]
pub fn stop_mock_server(state: State<'_, MockServer>) -> Result<(), String> {
    let mut running = state.running.lock().unwrap();

    if let Some(handle) = running.take() {
        if let Some(stop) = state.stop.lock().unwrap().take() {
            let _ = stop.send(());
        }

        let _ = handle.join();
    }

    Ok(())
}
