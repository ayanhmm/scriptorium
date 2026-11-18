// Story Timeline: a small native macOS app around the timeline page. (Nothing here is specific to one story: the name of the
// story is data in data.json, the name of the product comes from the app's own Info.plist.)
// The window is a WKWebView (Safari's engine) showing the page; the page talks to this file through one message
// handler, and this file writes data.json (with rolling backups) into the timeline folder. No server, no network.
import Cocoa
import WebKit
import UniformTypeIdentifiers

let appTitle = (Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String) ?? "Story Timeline"

// MARK: - command line (the test options are only used by the build checks)
struct Options {
    var testScript: String? = nil
    var dataDir: String? = nil
    var snapshotPrefix: String? = nil
    var size = NSSize(width: 1440, height: 900)
    var smoke = false
    var testMode: Bool { testScript != nil }
    var ephemeral: Bool { testScript != nil || smoke }     // checks never touch the saved window position or preferences
}
func parseOptions() -> Options {
    var o = Options()
    var a = Array(CommandLine.arguments.dropFirst())
    while !a.isEmpty {
        let k = a.removeFirst()
        switch k {
        case "--test-script": if !a.isEmpty { o.testScript = a.removeFirst() }
        case "--data-dir": if !a.isEmpty { o.dataDir = a.removeFirst() }
        case "--smoke": o.smoke = true
        case "--snapshot": if !a.isEmpty { o.snapshotPrefix = a.removeFirst() }
        case "--size":
            if !a.isEmpty {
                let p = a.removeFirst().split(separator: "x").compactMap { Double($0) }
                if p.count == 2 { o.size = NSSize(width: p[0], height: p[1]) }
            }
        default: break
        }
    }
    return o
}

// MARK: - helpers
func jsLit(_ s: String) -> String {
    guard let d = try? JSONSerialization.data(withJSONObject: [s], options: []), let a = String(data: d, encoding: .utf8) else { return "\"\"" }
    return String(a.dropFirst().dropLast())
}
func render(template: String, json: String, token: String = "") -> String {
    let blob = json.replacingOccurrences(of: "</", with: "<\\/")
    return template.replacingOccurrences(of: "__TOKEN__", with: token).replacingOccurrences(of: "__DATA__", with: blob)
}
func clock() -> String {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "HH:mm:ss"
    return f.string(from: Date())
}
func friendly(_ error: Error) -> String {
    let e = error as NSError
    let denied = (e.domain == NSCocoaErrorDomain && (e.code == 513 || e.code == 257)) || (e.domain == NSPOSIXErrorDomain && (e.code == 1 || e.code == 13))
    if denied {
        return "macOS is blocking this app from the timeline folder. Allow “\(appTitle)” in System Settings, Privacy & Security, Files & Folders (or Full Disk Access), then try again."
    }
    return e.localizedDescription
}

// MARK: - the data folder
enum StoreError: LocalizedError {
    case missing(String), tooLarge, notATimeline
    var errorDescription: String? {
        switch self {
        case .missing(let p): return "There is no data.json at \(p)."
        case .tooLarge: return "The timeline is larger than 2 MB, which looks wrong."
        case .notATimeline: return "That is not a timeline file."
        }
    }
}

final class Store {
    var dir: URL
    private let fm = FileManager.default
    init(dir: URL) { self.dir = dir }
    var dataURL: URL { dir.appendingPathComponent("data.json") }
    var backupsURL: URL { dir.appendingPathComponent("backups", isDirectory: true) }
    var staticURL: URL { dir.appendingPathComponent("timeline.html") }
    static func hasData(_ dir: URL) -> Bool { FileManager.default.fileExists(atPath: dir.appendingPathComponent("data.json").path) }
    /// The author's files live in a "user-data" folder next to the app; an older layout kept them beside the app. Either is accepted.
    static func locate(_ base: URL) -> URL? {
        let inner = base.appendingPathComponent("user-data", isDirectory: true)
        if hasData(inner) { return inner }
        return hasData(base) ? base : nil
    }

    /// A brand-new, empty story in <base>/user-data (nil if that cannot be written).
    static func startNew(in base: URL) -> URL? {
        let inner = base.appendingPathComponent("user-data", isDirectory: true)
        let empty = "{\"version\":4,\"meta\":{\"nextId\":1,\"saved\":\"\",\"id\":\"\",\"rev\":\"\",\"source\":\"\",\"title\":\"\"},\"groups\":[],\"places\":[],\"entities\":[],\"weapons\":[],\"moments\":[],\"keys\":[],\"wkeys\":[],\"filters\":[]}"
        do {
            try FileManager.default.createDirectory(at: inner, withIntermediateDirectories: true)
            try empty.write(to: inner.appendingPathComponent("data.json"), atomically: true, encoding: .utf8)
            return inner
        } catch { return nil }
    }

    func read() throws -> String {
        guard fm.fileExists(atPath: dataURL.path) else { throw StoreError.missing(dataURL.path) }
        return try String(contentsOf: dataURL, encoding: .utf8)
    }

    /// Writes data.json atomically, keeps a rolling backup (at most one a minute, newest 60) and refreshes the read-only page copy.
    func save(json: String, template: String?) throws -> String {
        guard json.utf8.count <= 12_000_000 else { throw StoreError.tooLarge }
        guard let obj = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any],
              ((obj["version"] as? Int) ?? 0) >= 3, obj["places"] is [Any], obj["moments"] is [Any], obj["entities"] is [Any], obj["weapons"] is [Any] else { throw StoreError.notATimeline }
        try backupIfNeeded()
        try Data((json + "\n").utf8).write(to: dataURL, options: .atomic)
        if let template = template { try? Data(render(template: template, json: json).utf8).write(to: staticURL, options: .atomic) }
        return clock()
    }

    private func backupIfNeeded() throws {
        guard fm.fileExists(atPath: dataURL.path) else { return }
        try fm.createDirectory(at: backupsURL, withIntermediateDirectories: true)
        func listing() -> [URL] {
            ((try? fm.contentsOfDirectory(at: backupsURL, includingPropertiesForKeys: nil)) ?? [])
                .filter { $0.lastPathComponent.hasPrefix("data-2") && $0.pathExtension == "json" }
                .sorted { $0.lastPathComponent < $1.lastPathComponent }
        }
        let existing = listing()
        if let newest = existing.last,
           let when = (try? newest.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate,
           Date().timeIntervalSince(when) < 60 { return }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyyMMdd-HHmmss"
        try fm.copyItem(at: dataURL, to: backupsURL.appendingPathComponent("data-\(f.string(from: Date())).json"))
        let all = listing()
        if all.count > 60 { for old in all.prefix(all.count - 60) { try? fm.removeItem(at: old) } }
    }
}

// MARK: - the app
final class OffscreenWindow: NSWindow {
    override func constrainFrameRect(_ frameRect: NSRect, to screen: NSScreen?) -> NSRect { frameRect }
}

/// Serves the pictures the author adds (stored in user-data/images/) to the page as tlimg://x/<file>. Only plain file names are served.
final class ImageSchemeHandler: NSObject, WKURLSchemeHandler {
    let dir: () -> URL?
    init(dir: @escaping () -> URL?) { self.dir = dir }
    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let base = dir() else { task.didFailWithError(URLError(.badURL)); return }
        let name = url.lastPathComponent
        guard name.range(of: "^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$", options: .regularExpression) != nil else { task.didFailWithError(URLError(.badURL)); return }
        let file = base.appendingPathComponent("images", isDirectory: true).appendingPathComponent(name)
        guard let data = try? Data(contentsOf: file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }
        let mimes = ["png": "image/png", "jpg": "image/jpeg", "jpeg": "image/jpeg", "gif": "image/gif", "webp": "image/webp"]
        let resp = URLResponse(url: url, mimeType: mimes[file.pathExtension.lowercased()] ?? "application/octet-stream", expectedContentLength: data.count, textEncodingName: nil)
        task.didReceive(resp); task.didReceive(data); task.didFinish()
    }
    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

final class WeakHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ t: WKScriptMessageHandler) { target = t }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) { target?.userContentController(c, didReceive: m) }
}

final class AppController: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    let opts: Options
    var window: NSWindow!
    var web: WKWebView!
    var store: Store!
    var template = ""
    var waitingToQuit = false
    var pendingReload = false
    var focusItem: NSMenuItem?   // View ▸ Focus Chart: ticked while the panels are hidden
    var testStarted = false

    init(opts: Options) { self.opts = opts }

    // ----- launch
    func applicationDidFinishLaunching(_ n: Notification) {
        guard let url = Bundle.main.url(forResource: "template", withExtension: "html"), let t = try? String(contentsOf: url, encoding: .utf8) else {
            fatal("The app is missing its page (template.html). Rebuild it with app-src/build.py."); return
        }
        template = t
        guard let dir = resolveDataDir() else { NSApp.terminate(nil); return }
        store = Store(dir: dir)
        if !opts.testMode { buildMenu() }
        buildWindow()
        loadPage()
        if !opts.ephemeral { NSApp.activate(ignoringOtherApps: true) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { if opts.smoke { print("quit: clean") } }

    func fatal(_ message: String) {
        if opts.testMode { print("FATAL: \(message)"); exit(3) }
        let a = NSAlert(); a.alertStyle = .critical; a.messageText = appTitle; a.informativeText = message; a.runModal(); NSApp.terminate(nil)
    }

    /// Where the story's files are. Everything is found relative to the app, so a copied folder is a separate story:
    ///   1. the folder the app sits in (its user-data/ subfolder, or data.json beside it);
    ///   2. a folder you picked yourself with "Choose data folder…" — but only for this very copy of the app;
    ///   3. otherwise a new, empty story is started in <app folder>/user-data (or you are asked to pick a folder if that is not writable).
    func resolveDataDir() -> URL? {
        if let d = opts.dataDir { let u = URL(fileURLWithPath: d, isDirectory: true); return Store.locate(u) ?? u }
        let defaults = UserDefaults.standard
        let home = Bundle.main.bundleURL.deletingLastPathComponent()
        if let found = Store.locate(home) { return found }
        if !opts.ephemeral, defaults.string(forKey: "dataDirApp") == Bundle.main.bundlePath,
           let saved = defaults.string(forKey: "dataDir"), let found = Store.locate(URL(fileURLWithPath: saved, isDirectory: true)) { return found }
        if let fresh = Store.startNew(in: home) { return fresh }
        return chooseFolder(required: true)
    }

    func chooseFolder(required: Bool) -> URL? {
        let p = NSOpenPanel()
        p.canChooseFiles = false; p.canChooseDirectories = true; p.allowsMultipleSelection = false
        p.message = "Choose the timeline folder (or its user-data folder): the one that contains data.json."
        p.prompt = "Use this folder"
        while p.runModal() == .OK {
            if let u = p.url, let found = Store.locate(u) { if !opts.ephemeral { UserDefaults.standard.set(found.path, forKey: "dataDir"); UserDefaults.standard.set(Bundle.main.bundlePath, forKey: "dataDirApp") }; return found }
            let a = NSAlert(); a.messageText = "That folder has no data.json."; a.informativeText = "Pick the folder that holds the timeline's data.json."; a.runModal()
        }
        return nil
    }

    // ----- window and page
    func buildWindow() {
        let rect = NSRect(x: 0, y: 0, width: opts.size.width, height: opts.size.height)
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(WeakHandler(self), name: "tl")
        cfg.setURLSchemeHandler(ImageSchemeHandler(dir: { [weak self] in self?.store?.dir }), forURLScheme: "tlimg")
        web = WKWebView(frame: rect, configuration: cfg)
        web.navigationDelegate = self
        web.uiDelegate = self
        if #available(macOS 13.3, *) { web.isInspectable = true }
        let z = opts.ephemeral ? 1 : UserDefaults.standard.double(forKey: "zoom"); web.pageZoom = z >= 0.5 && z <= 3 ? z : 1
        if opts.testMode {
            window = NSWindow(contentRect: NSRect(x: -6000, y: -6000, width: rect.width, height: rect.height), styleMask: [.borderless], backing: .buffered, defer: false)
            window.contentView = web
            window.orderFront(nil)
        } else {
            let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]
            window = opts.smoke ? OffscreenWindow(contentRect: NSRect(x: -7000, y: -7000, width: rect.width, height: rect.height), styleMask: style, backing: .buffered, defer: false)
                                : NSWindow(contentRect: rect, styleMask: style, backing: .buffered, defer: false)
            window.title = appTitle
            window.minSize = NSSize(width: 900, height: 600)
            window.isReleasedWhenClosed = false
            window.contentView = web
            if !opts.smoke {
                if !window.setFrameUsingName("TimelineWindow") { window.center() }
                window.setFrameAutosaveName("TimelineWindow")
            }
            window.makeKeyAndOrderFront(nil)
        }
    }

    func loadPage() {
        do {
            let json = try store.read()
            guard (try? JSONSerialization.jsonObject(with: Data(json.utf8))) != nil else { throw StoreError.notATimeline }
            let uc = web.configuration.userContentController
            uc.removeAllUserScripts()
            var prefs = "{}"
            if !opts.ephemeral, let s = UserDefaults.standard.string(forKey: "prefs"), let o = try? JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any],
               let d = try? JSONSerialization.data(withJSONObject: o), let str = String(data: d, encoding: .utf8) { prefs = str }
            uc.addUserScript(WKUserScript(source: "window.__TL_PREFS = \(prefs);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
            web.loadHTMLString(render(template: template, json: json), baseURL: nil)
        } catch {
            fatal("The timeline data could not be opened.\n\n\(error.localizedDescription)\n\nFolder: \(store.dir.path)")
        }
    }

    // ----- messages from the page
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any], let type = body["type"] as? String else { return }
        switch type {
        case "save":
            guard let json = body["json"] as? String else { return }
            do {
                let t = try store.save(json: json, template: template)
                ack(true, "", t)
                if waitingToQuit { waitingToQuit = false; NSApp.reply(toApplicationShouldTerminate: true) }
                if pendingReload { pendingReload = false; loadPage() }
            } catch {
                let msg = friendly(error)
                ack(false, msg, "")
                if waitingToQuit {
                    waitingToQuit = false
                    let a = NSAlert(); a.alertStyle = .warning; a.messageText = "Your last change could not be saved."; a.informativeText = msg
                    a.addButton(withTitle: "Cancel"); a.addButton(withTitle: "Quit Anyway")
                    NSApp.reply(toApplicationShouldTerminate: a.runModal() == .alertSecondButtonReturn)
                }
                pendingReload = false
            }
        case "image":
            guard let token = body["token"] as? String, let b64 = body["data"] as? String, let ext0 = body["ext"] as? String else { return }
            let ext = ext0.lowercased() == "jpeg" ? "jpg" : ext0.lowercased()
            func reply(_ ok: Bool, _ v: String) { web.evaluateJavaScript("window.__tlImage && window.__tlImage(\(jsLit(token)), \(ok ? "true" : "false"), \(jsLit(v)))") }
            guard ["png", "jpg", "gif", "webp"].contains(ext), b64.utf8.count <= 14_000_000, let data = Data(base64Encoded: b64) else { reply(false, "That picture could not be read."); return }
            do {
                let imgs = store.dir.appendingPathComponent("images", isDirectory: true)
                try FileManager.default.createDirectory(at: imgs, withIntermediateDirectories: true)
                let name = "img-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(Int.random(in: 4096...65535), radix: 16)).\(ext)"
                try data.write(to: imgs.appendingPathComponent(name), options: .atomic)
                reply(true, name)
            } catch { reply(false, friendly(error)) }
        case "export":
            guard let json = body["json"] as? String, let name = body["name"] as? String else { return }
            if opts.testMode {
                try? Data(json.utf8).write(to: store.dir.appendingPathComponent("test-export-\(name)"))
                return
            }
            let p = NSSavePanel()
            p.allowedContentTypes = [.json]; p.nameFieldStringValue = name; p.canCreateDirectories = true
            p.directoryURL = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
            p.beginSheetModal(for: window) { r in
                guard r == .OK, let u = p.url else { return }
                do { try Data(json.utf8).write(to: u, options: .atomic) } catch {
                    let a = NSAlert(); a.alertStyle = .warning; a.messageText = "The copy could not be saved."; a.informativeText = friendly(error); a.runModal()
                }
            }
        case "state":
            if let f = body["focus"] as? Bool { focusItem?.state = f ? .on : .off }
            if let t = body["title"] as? String { window.title = t.isEmpty ? appTitle : "\(t) · \(appTitle)" }   // the name of the story is data; the window shows it
        case "exportText":   // the story bible / script: a Markdown or web-page file, saved wherever you choose
            guard let text = body["text"] as? String, let name = body["name"] as? String, let ext = body["ext"] as? String, ["md", "html"].contains(ext), text.utf8.count <= 40_000_000 else { return }
            if opts.testMode {
                try? Data(text.utf8).write(to: store.dir.appendingPathComponent("test-export-\(name)"))
                return
            }
            let p = NSSavePanel()
            p.allowedContentTypes = [UTType(filenameExtension: ext) ?? .plainText]; p.nameFieldStringValue = name; p.canCreateDirectories = true
            p.directoryURL = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first
            p.beginSheetModal(for: window) { r in
                guard r == .OK, let u = p.url else { return }
                do { try Data(text.utf8).write(to: u, options: .atomic) } catch {
                    let a = NSAlert(); a.alertStyle = .warning; a.messageText = "The file could not be saved."; a.informativeText = friendly(error); a.runModal()
                }
            }
        case "prefs":
            if !opts.ephemeral, let j = body["json"] as? String { UserDefaults.standard.set(j, forKey: "prefs") }
        case "snapshot":
            guard opts.testMode, let prefix = opts.snapshotPrefix, let name = body["name"] as? String else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { self.snapshot(to: "\(prefix)-\(name).png") { _ in self.web.evaluateJavaScript("window.__snapDone && window.__snapDone()") } }
        default: break
        }
    }

    func ack(_ ok: Bool, _ msg: String, _ time: String) {
        web.evaluateJavaScript("window.__tlSaved && window.__tlSaved(\(ok ? "true" : "false"), \(jsLit(msg)), \(jsLit(time)))")
    }

    func snapshot(to path: String, done: @escaping (Bool) -> Void) {
        web.takeSnapshot(with: WKSnapshotConfiguration()) { img, _ in
            guard let img = img, let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff), let png = rep.representation(using: .png, properties: [:]) else { done(false); return }
            done((try? png.write(to: URL(fileURLWithPath: path))) != nil)
        }
    }

    // ----- navigation: the page never leaves itself
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        if let url = navigationAction.request.url, ["http", "https"].contains(url.scheme ?? "") { NSWorkspace.shared.open(url); decisionHandler(.cancel); return }
        decisionHandler(navigationAction.navigationType == .other ? .allow : .cancel)
    }
    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        if opts.smoke && !testStarted {
            testStarted = true
            web.evaluateJavaScript("document.querySelectorAll('svg .col').length + ' columns, app bridge: ' + (!!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tl))") { r, _ in
                let menus = (NSApp.mainMenu?.items ?? []).map { item -> String in
                    let n = item.submenu?.items.filter { !$0.isSeparatorItem }.count ?? 0
                    return "\(item.submenu?.title ?? "?") (\(n))"
                }
                print("window: \"\(self.window.title)\" \(Int(self.window.frame.width))x\(Int(self.window.frame.height))")
                print("page: \(r as? String ?? "?")")
                print("menus: \(menus.joined(separator: ", "))")
                print("data folder: \(self.store.dir.path)")
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { NSApp.terminate(nil) }
            }
            return
        }
        guard opts.testMode, !testStarted, let path = opts.testScript else { return }
        testStarted = true
        guard let src = try? String(contentsOfFile: path, encoding: .utf8) else { print("FATAL: cannot read the test script"); exit(3) }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            self.web.callAsyncJavaScript(src, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case .success(let v):
                    if JSONSerialization.isValidJSONObject(v), let d = try? JSONSerialization.data(withJSONObject: v, options: [.prettyPrinted, .sortedKeys]) { print(String(data: d, encoding: .utf8) ?? "") }
                    else { print(String(describing: result)) }
                    if let prefix = self.opts.snapshotPrefix { self.snapshot(to: "\(prefix)-final.png") { _ in exit(0) } } else { exit(0) }
                case .failure(let e):
                    print("TEST SCRIPT FAILED: \(e.localizedDescription)"); exit(1)
                }
            }
        }
    }

    // ----- alert / confirm / prompt / file chooser for the page
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        if opts.testMode { print("alert: \(message)"); completionHandler(); return }
        let a = NSAlert(); a.messageText = message; a.addButton(withTitle: "OK"); a.runModal(); completionHandler()
    }
    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        if opts.testMode { print("confirm: \(message)"); completionHandler(true); return }
        let a = NSAlert(); a.messageText = message; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
        completionHandler(a.runModal() == .alertFirstButtonReturn)
    }
    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        if opts.testMode { completionHandler(defaultText); return }
        let a = NSAlert(); a.messageText = prompt; a.addButton(withTitle: "OK"); a.addButton(withTitle: "Cancel")
        let f = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24)); f.stringValue = defaultText ?? ""; a.accessoryView = f
        completionHandler(a.runModal() == .alertFirstButtonReturn ? f.stringValue : nil)
    }
    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let p = NSOpenPanel(); p.canChooseDirectories = false; p.allowsMultipleSelection = parameters.allowsMultipleSelection; p.allowedContentTypes = [.json]
        p.directoryURL = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask).first
        p.begin { r in completionHandler(r == .OK ? p.urls : nil) }
    }

    // ----- quitting: let the page write its last change first
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if opts.testMode || web == nil { return .terminateNow }
        web.evaluateJavaScript("window.__tlFlush ? window.__tlFlush() : 'clean'") { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? String) == "flushed" {
                self.waitingToQuit = true
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { if self.waitingToQuit { self.waitingToQuit = false; NSApp.reply(toApplicationShouldTerminate: true) } }
            } else { NSApp.reply(toApplicationShouldTerminate: true) }
        }
        return .terminateLater
    }

    // ----- menu commands
    func call(_ cmd: String) { web.evaluateJavaScript("window.__tlMenu && window.__tlMenu(\(jsLit(cmd)))") }
    @objc func menuExport() { call("export") }
    @objc func menuBible() { call("bible") }
    @objc func menuWriting() { call("writing") }
    @objc func menuCompileRead() { call("compile:read") }
    @objc func menuCompileChrono() { call("compile:chrono") }
    @objc func menuBoard() { call("board") }
    @objc func menuSearch() { call("search") }
    @objc func menuImport() { call("import") }
    @objc func menuEdit() { call("edit") }
    @objc func menuTable() { call("table") }
    @objc func showInFinder() { NSWorkspace.shared.activateFileViewerSelecting([store.dataURL]) }
    @objc func menuChooseFolder() {
        guard let u = chooseFolder(required: false) else { return }
        store = Store(dir: u); loadPage()
    }
    @objc func menuReload() {
        web.evaluateJavaScript("window.__tlFlush ? window.__tlFlush() : 'clean'") { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? String) == "flushed" { self.pendingReload = true } else { self.loadPage() }
        }
    }
    @objc func menuUndo() { call("undo") }
    @objc func menuRedo() { call("redo") }
    @objc func menuFocus() { call("focus") }
    @objc func menuBlackout() { call("blackout") }
    @objc func menuThemeSystem() { call("theme:system") }
    @objc func menuThemeLight() { call("theme:light") }
    @objc func menuThemeDark() { call("theme:dark") }
    @objc func menuHide() { call("hide") }
    /// ⌘V pastes while you are typing in a field; otherwise it hides / shows the selected character.
    @objc func menuPasteOrHide() {
        if NSApp.keyWindow?.firstResponder is NSText { NSApp.sendAction(Selector(("paste:")), to: nil, from: nil); return }
        web.evaluateJavaScript("(function(){var a=document.activeElement;return !!(a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable));})()") { [weak self] r, _ in
            if (r as? Bool) == true { NSApp.sendAction(Selector(("paste:")), to: nil, from: nil) } else { self?.call("hide") }
        }
    }
    @objc func zoomIn() { call("zoomin") }
    @objc func zoomOut() { call("zoomout") }
    @objc func zoomReset() { call("zoomfit") }
    @objc func textZoomIn() { setZoom(web.pageZoom + 0.1) }
    @objc func textZoomOut() { setZoom(web.pageZoom - 0.1) }
    @objc func textZoomReset() { setZoom(1) }
    func setZoom(_ z: Double) { let v = max(0.5, min(3, (z * 10).rounded() / 10)); web.pageZoom = v; if !opts.ephemeral { UserDefaults.standard.set(v, forKey: "zoom") } }

    func buildMenu() {
        let main = NSMenu()
        func add(_ menu: NSMenu, _ title: String, _ action: Selector?, _ key: String = "", _ mods: NSEvent.ModifierFlags = [.command], target: AnyObject? = nil) {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            if let t = target { i.target = t }
            menu.addItem(i)
        }
        func submenu(_ title: String, _ fill: (NSMenu) -> Void) {
            let item = NSMenuItem(); let m = NSMenu(title: title); fill(m); item.submenu = m; main.addItem(item)
        }
        submenu("App") { m in
            add(m, "About \(appTitle)", #selector(NSApplication.orderFrontStandardAboutPanel(_:)))
            m.addItem(.separator())
            add(m, "Hide \(appTitle)", #selector(NSApplication.hide(_:)), "h")
            add(m, "Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option])
            add(m, "Show All", #selector(NSApplication.unhideAllApplications(_:)))
            m.addItem(.separator())
            add(m, "Quit \(appTitle)", #selector(NSApplication.terminate(_:)), "q")
        }
        submenu("File") { m in
            add(m, "Export a Copy…", #selector(menuExport), "e", [.command, .shift], target: self)
            add(m, "Export Story Bible or Script…", #selector(menuBible), "e", [.command, .option], target: self)
            add(m, "Compile to Manuscript (Reading Order)…", #selector(menuCompileRead), "", [], target: self)
            add(m, "Compile to Manuscript (Chronological Order)…", #selector(menuCompileChrono), "", [], target: self)
            add(m, "Import a Copy…", #selector(menuImport), "i", [.command, .shift], target: self)
            m.addItem(.separator())
            add(m, "Show data.json in Finder", #selector(showInFinder), "o", [.command, .shift], target: self)
            add(m, "Choose Data Folder…", #selector(menuChooseFolder), "", [], target: self)
            add(m, "Reload from Disk", #selector(menuReload), "r", target: self)
            m.addItem(.separator())
            add(m, "Close Window", #selector(NSWindow.performClose(_:)), "w")
        }
        submenu("Edit") { m in
            add(m, "Undo", #selector(menuUndo), "z", target: self)
            add(m, "Redo", #selector(menuRedo), "z", [.command, .shift], target: self)
            m.addItem(.separator())
            add(m, "Cut", #selector(NSText.cut(_:)), "x")
            add(m, "Copy", #selector(NSText.copy(_:)), "c")
            add(m, "Paste  (⌘V hides / shows the selected character when you are not typing)", #selector(menuPasteOrHide), "v", target: self)
            add(m, "Select All", #selector(NSText.selectAll(_:)), "a")
            m.addItem(.separator())
            add(m, "Find in Story…", #selector(menuSearch), "f", target: self)
        }
        submenu("View") { m in
            add(m, "Toggle Edit Mode", #selector(menuEdit), "e", target: self)
            add(m, "Timeline Chart / Table View", #selector(menuTable), "t", target: self)
            add(m, "Scene Board", #selector(menuBoard), "j", target: self)
            add(m, "Writing Desk", #selector(menuWriting), "w", [.command, .option], target: self)
            m.addItem(.separator())
            add(m, "Focus Chart", #selector(menuFocus), "\\", target: self)
            focusItem = m.items.last
            m.addItem(.separator())
            add(m, "Appearance: Match System", #selector(menuThemeSystem), "", [], target: self)
            add(m, "Appearance: Light", #selector(menuThemeLight), "", [], target: self)
            add(m, "Appearance: Dark", #selector(menuThemeDark), "", [], target: self)
            m.addItem(.separator())
            add(m, "Selected Character: Black Out / Restore Colour", #selector(menuBlackout), "b", target: self)
            add(m, "Selected Character: Hide / Show (also ⌘V)", #selector(menuHide), "", [], target: self)
            m.addItem(.separator())
            add(m, "Zoom Chart In", #selector(zoomIn), "+", target: self)
            add(m, "Zoom Chart Out", #selector(zoomOut), "-", target: self)
            add(m, "Fit Chart to Window", #selector(zoomReset), "0", target: self)
            m.addItem(.separator())
            add(m, "Bigger Text", #selector(textZoomIn), "+", [.command, .option], target: self)
            add(m, "Smaller Text", #selector(textZoomOut), "-", [.command, .option], target: self)
            add(m, "Normal Text Size", #selector(textZoomReset), "0", [.command, .option], target: self)
            m.addItem(.separator())
            add(m, "Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control])
        }
        submenu("Window") { m in
            add(m, "Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")
            add(m, "Zoom", #selector(NSWindow.performZoom(_:)))
        }
        NSApp.mainMenu = main
        NSApp.windowsMenu = main.items.last?.submenu
    }
}

// MARK: - start
let options = parseOptions()
let application = NSApplication.shared
application.setActivationPolicy(options.ephemeral ? .accessory : .regular)
let controller = AppController(opts: options)
application.delegate = controller
if options.ephemeral { DispatchQueue.main.asyncAfter(deadline: .now() + 60) { print("TIMEOUT: the check did not finish in 60 s"); exit(2) } }
application.run()
