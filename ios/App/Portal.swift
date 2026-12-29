import SwiftUI
import WebKit

@MainActor
final class Portal: NSObject, ObservableObject, WKNavigationDelegate, WKUIDelegate {
    let home: URL
    @Published var loading = true
    @Published var failed = false
    @Published var notice: String?
    let web = WKWebView()
    private let relay = Relay()

    init(home: URL) {
        self.home = home
        super.init()
        web.navigationDelegate = self
        web.uiDelegate = self
        web.scrollView.contentInsetAdjustmentBehavior = .never
        relay.owner = self
        let controller = web.configuration.userContentController
        controller.add(relay, name: "eymen")
        controller.addUserScript(WKUserScript(source: script("Bridge"), injectionTime: .atDocumentStart, forMainFrameOnly: true))
        start()
    }

    func script(_ name: String) -> String {
        guard let url = Bundle.main.url(forResource: name, withExtension: "js"),
              let text = try? String(contentsOf: url, encoding: .utf8) else { return "" }
        return text
    }

    func start() {
        failed = false
        loading = true
        web.load(URLRequest(url: home, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 25))
    }

    func trusted(_ url: URL?) -> Bool {
        guard let url, url.scheme == "https", url.host == home.host,
              (url.port ?? 443) == 443, url.user == nil, url.password == nil else { return false }
        return [home.path, home.appendingPathComponent("index.php").path, home.appendingPathComponent("index.html").path].contains(url.path)
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if action.targetFrame?.isMainFrame == false || trusted(url) {
            decisionHandler(.allow)
            return
        }
        decisionHandler(.cancel)
        if let url, action.navigationType == .linkActivated, url.scheme == "https",
           ["wa.me", "api.whatsapp.com"].contains(url.host ?? "") {
            UIApplication.shared.open(url)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { loading = false }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { stop(error) }
    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) { stop(error) }
    func stop(_ error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { loading = false; failed = true }
    }
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { failed = true; loading = false }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        notice = message
        completionHandler()
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        guard let root = web.window?.rootViewController, root.presentedViewController == nil else {
            completionHandler(false); return
        }
        let alert = UIAlertController(title: "Eymen Takip", message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Vazgeç", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "Onayla", style: .default) { _ in completionHandler(true) })
        root.present(alert, animated: true)
    }

    func receive(_ message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, trusted(message.frameInfo.request.url),
              let payload = message.body as? [String:String], let type = payload["type"],
              let root = web.window?.rootViewController, root.presentedViewController == nil else { return }
        if type == "print" {
            let printer = UIPrintInteractionController.shared
            printer.printFormatter = web.viewPrintFormatter()
            printer.present(animated: true, completionHandler: nil)
            return
        }
        guard ["pdf","ics"].contains(type), let encoded = payload["data"], encoded.count < 23000000,
              let data = Data(base64Encoded: encoded),
              data.starts(with: (type == "pdf" ? "%PDF-" : "BEGIN:VCALENDAR").utf8) else {
            notice = "Dosya aktarılamadı. Boyutu ve biçimi kontrol edin."; return
        }
        let dir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        let url = dir.appendingPathComponent("Eymen-Takip." + type)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try data.write(to: url, options: [.atomic, .completeFileProtection])
            let sheet = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            sheet.completionWithItemsHandler = { _,_,_,_ in try? FileManager.default.removeItem(at: dir) }
            root.present(sheet, animated: true)
        } catch { notice = "Dosya kaydedilemedi." }
    }
}

@MainActor
private final class Relay: NSObject, WKScriptMessageHandler {
    weak var owner: Portal?
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        owner?.receive(message)
    }
}

struct Browser: UIViewRepresentable {
    let portal: Portal
    func makeUIView(context: Context) -> WKWebView { portal.web }
    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
