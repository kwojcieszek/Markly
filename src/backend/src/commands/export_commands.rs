use tauri::WebviewWindow;

use crate::services::pdf_service::PdfService;

/// Exports the calling window's page (the prepared preview) to a PDF file.
#[tauri::command]
pub async fn export_pdf(window: WebviewWindow, path: String) -> Result<(), String>
{
    PdfService::export(&window, path).await
}
