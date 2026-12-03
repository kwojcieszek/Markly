use std::sync::mpsc::{self, Sender};

use tauri::webview::PlatformWebview;
use tauri::WebviewWindow;

type ExportResult = Result<(), String>;

const PAGE_MARGIN_INCHES: f64 = 0.6;

/// Saves the page shown in a webview as a PDF file using the native WebView2 PrintToPdf.
pub struct PdfService;

impl PdfService
{
    pub async fn export(window: &WebviewWindow, path: String) -> ExportResult
    {
        let (sender, receiver) = mpsc::channel::<ExportResult>();
        let error_sender = sender.clone();

        // WebView2 must be called on the UI thread; with_webview runs the closure there.
        window
            .with_webview(move |webview|
            {
                if let Err(error) = Self::start(&webview, &path, sender)
                {
                    let _ = error_sender.send(Err(error));
                }
            })
            .map_err(|error| error.to_string())?;

        tauri::async_runtime::spawn_blocking(move ||
        {
            receiver.recv().map_err(|error| error.to_string())?
        })
        .await
        .map_err(|error| error.to_string())?
    }

    #[cfg(windows)]
    fn start(webview: &PlatformWebview, path: &str, sender: Sender<ExportResult>) -> ExportResult
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{ICoreWebView2Environment6, ICoreWebView2_7};
        use webview2_com::PrintToPdfCompletedHandler;
        use windows_core::{Interface, HSTRING};

        let to_text = |error: windows_core::Error| error.message();

        unsafe
        {
            let core = webview.controller().CoreWebView2().map_err(to_text)?;
            let printer: ICoreWebView2_7 = core.cast().map_err(to_text)?;
            let environment: ICoreWebView2Environment6 = webview.environment().cast().map_err(to_text)?;
            let settings = environment.CreatePrintSettings().map_err(to_text)?;

            settings.SetShouldPrintBackgrounds(true).map_err(to_text)?;
            settings.SetShouldPrintHeaderAndFooter(false).map_err(to_text)?;
            settings.SetMarginTop(PAGE_MARGIN_INCHES).map_err(to_text)?;
            settings.SetMarginBottom(PAGE_MARGIN_INCHES).map_err(to_text)?;
            settings.SetMarginLeft(PAGE_MARGIN_INCHES).map_err(to_text)?;
            settings.SetMarginRight(PAGE_MARGIN_INCHES).map_err(to_text)?;

            let handler = PrintToPdfCompletedHandler::create(Box::new(move |result, success|
            {
                let outcome = match result
                {
                    Ok(()) if success => Ok(()),
                    Ok(()) => Err("The PDF file could not be written.".to_string()),
                    Err(error) => Err(error.message()),
                };

                let _ = sender.send(outcome);

                Ok(())
            }));

            printer
                .PrintToPdf(&HSTRING::from(path), &settings, &handler)
                .map_err(to_text)
        }
    }

    #[cfg(not(windows))]
    fn start(_webview: &PlatformWebview, _path: &str, _sender: Sender<ExportResult>) -> ExportResult
    {
        Err("PDF export is supported on Windows only.".to_string())
    }
}
