// Scriptorium: a small native macOS app around the story page. (Nothing here is specific to one story: the name of the
// story is data in data.json, the name of the product comes from the app's own Info.plist.)
// The window is a WKWebView (Safari's engine) showing the page; the page talks to this file through one message
// handler, and this file writes data.json (with rolling backups) into the stories folder. No server, no network.
import Cocoa
import WebKit
import UniformTypeIdentifiers
import CryptoKit

let appTitle = (Bundle.main.object(forInfoDictionaryKey: "CFBundleName") as? String) ?? "Scriptorium"

// MARK: - command line (the test options are only used by the build checks)
struct Options {
    var testScript: String? = nil       // one or more scripts, comma separated: the next one runs after the page changes
    var dataDir: String? = nil          // open this story folder directly (checks)
    var extraLibraries: [String] = []   // checks: more library folders, besides --library
    var library: String? = nil          // use this folder as the library of stories (checks)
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
        case "--extra-library": if !a.isEmpty { o.extraLibraries.append(a.removeFirst()) }
        case "--library": if !a.isEmpty { o.library = a.removeFirst() }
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
    let blob = json.replacingOccurrences(of: "<", with: "\\u003c")   // every "<": a text like <!--<script> can never end the data block early (as the website does)
    return template.replacingOccurrences(of: "__TOKEN__", with: token).replacingOccurrences(of: "__SERVER__", with: "null").replacingOccurrences(of: "__DATA__", with: blob)
}
// rules: begin (build.py writes this block from storage-rules.json: change the rules there, not here)
enum Rules {
    static let pieceDirs = ["index", "chart", "entries", "bodies", "snaps"]
    static let oldPieceDirs = ["details", "bodies", "snaps", "entries", "index", "chart"]
    static let piecePath = #"^(data\.json|index/(chapters|cast|places|belongings|storylines|links)\.json|chart/[A-Za-z0-9_-]{1,20}\.json|(entries|bodies|snaps)/[A-Za-z0-9][A-Za-z0-9%._-]{0,200}\.json)$"#
    static let versionName = #"^[0-9]{8}-[0-9]{6}(-[0-9]+|-[0-9a-f]{16}-(0|[0-9a-f]{16}(\+[0-9a-f]{16}){0,4}))?\.json$"#
    static let loggedVersion = #"^([0-9]{8}-[0-9]{6})-([0-9a-f]{16})-(0|[0-9a-f]{16}(?:\+[0-9a-f]{16}){0,4})\.json$"#
    static let fingerprint = #"^[0-9a-f]{16}$"#
    static let conflictedCopy = #"^(.+?)(?: \((?:[0-9]+|[^()]*conflict[^()]*)\)| [0-9]+)\.json$"#
    static let suggestionSetName = #"^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$"#
    static let imageName = #"^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$"#
    static let presenceId = #"^[A-Za-z0-9]{6,40}$"#
    static let storyFolder = #"^[^./\\:\x00-\x1f][^/\\:\x00-\x1f]{0,119}$"#
    static let lockFile = ".saving", lockMs = 20000.0
    static let removedMark = "{\"_removed\":true}"
    static let suggestionsFolder = "agent-suggestions", presenceFolder = ".presence", presenceStaleSeconds = 3600.0
    static let versionsKept = 30, backupsKept = 60, maxFileSize = 12000000, maxSaveSize = 60000000
}
// rules: end
/// The time as backups and versions are named: "yyyyMMdd-HHmmss" (local time).
func timeName(_ d: Date = Date()) -> String {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyyMMdd-HHmmss"
    return f.string(from: d)
}
/// The time as versions are named: the same, in UTC (writers in other time zones share a story's versions, and the newest must sort last for all of them).
func utcTimeName(_ d: Date = Date()) -> String {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.timeZone = TimeZone(identifier: "UTC"); f.dateFormat = "yyyyMMdd-HHmmss"
    return f.string(from: d)
}
/// The first of name(nil), name(2), name(3)… that nothing is using yet.
func uniqueURL(_ name: (Int?) -> URL) -> URL {
    var u = name(nil), n = 2
    while FileManager.default.fileExists(atPath: u.path) { u = name(n); n += 1 }
    return u
}
/// Only the newest `keep` items in a folder whose names pass `pick` stay (their names sort by time); the older ones are removed.
func keepNewest(_ dir: URL, _ keep: Int, _ pick: (String) -> Bool) {
    let all = ((try? FileManager.default.contentsOfDirectory(atPath: dir.path)) ?? []).filter(pick).sorted()
    if all.count > keep { for old in all.prefix(all.count - keep) { try? FileManager.default.removeItem(at: dir.appendingPathComponent(old)) } }
}
func clock() -> String {
    let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "HH:mm:ss"
    return f.string(from: Date())
}
func friendly(_ error: Error) -> String {
    let e = error as NSError
    let denied = (e.domain == NSCocoaErrorDomain && (e.code == 513 || e.code == 257)) || (e.domain == NSPOSIXErrorDomain && (e.code == 1 || e.code == 13))
    if denied {
        return "macOS is blocking this app from the stories folder. Allow “\(appTitle)” in System Settings, Privacy & Security, Files & Folders (or Full Disk Access), then try again."
    }
    return e.localizedDescription
}

// MARK: - the data folder
enum StoreError: LocalizedError {
    case missing(String), tooLarge, notATimeline, noBackup, busy(String), linked
    var errorDescription: String? {
        switch self {
        case .missing(let p): return "There is no data.json at \(p)."
        case .tooLarge: return "The story is larger than 60 MB, which looks wrong."
        case .noBackup: return "The story as it is now could not be kept as a backup first, so nothing was changed."
        case .notATimeline: return "That is not a story file."
        case .busy(let by): return "\(by.isEmpty ? "Someone" : by) is saving this story right now. Try again in a moment."
        case .linked: return "That backup is, or holds, a shortcut (symbolic link), which could point anywhere on this Mac, so it is not restored. Nothing was changed."
        }
    }
}

final class Store {
    var dir: URL
    private let fm = FileManager.default
    init(dir: URL) { self.dir = dir }
    var dataURL: URL { dir.appendingPathComponent("data.json") }
    var backupsURL: URL { dir.appendingPathComponent("backups", isDirectory: true) }
    static func hasData(_ dir: URL) -> Bool { FileManager.default.fileExists(atPath: dir.appendingPathComponent("data.json").path) }
    /// A story folder given on the command line (checks): the folder itself, or its user-data child.
    static func locate(_ base: URL) -> URL? {
        let inner = base.appendingPathComponent("user-data", isDirectory: true)
        if hasData(inner) { return inner }
        return hasData(base) ? base : nil
    }

    var detailsURL: URL { dir.appendingPathComponent("details", isDirectory: true) }
    private func pieceFiles(_ sub: String) -> [[String: Any]] {
        let d = dir.appendingPathComponent(sub, isDirectory: true)
        return ((try? fm.contentsOfDirectory(atPath: d.path)) ?? []).filter { $0.hasSuffix(".json") && !$0.hasPrefix(".") }.compactMap { f in
            Store.readNoLink(d.appendingPathComponent(f)).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }
        }
    }
    /// Layout 3: the index holds each entry's description; its text comes back from bodies/ and its scenes' snapshots from snaps/. Cached counts are dropped.
    private func joinBodies(_ o: inout [String: Any]) {
        var det = (o["details"] as? [String: Any]) ?? [:]
        for b in pieceFiles("bodies") {
            guard let k = b["key"] as? String else { continue }
            var e = (det[k] as? [String: Any]) ?? [:]
            if let t = b["text"] as? [String: Any], !t.isEmpty { e["text"] = t }
            if let nb = b["notes"] as? [String: Any], var notes = e["notes"] as? [[String: Any]] {
                for i in notes.indices { if let id = notes[i]["id"] as? String, let x = nb[id] as? [String: Any] { notes[i]["text"] = x["text"]; if let c = x["comments"] { notes[i]["comments"] = c } } }
                e["notes"] = notes
            }
            if let sb = b["scenes"] as? [String: Any], var sc = e["scenes"] as? [String: Any] {
                for (tid, mv) in sb { guard let m = mv as? [String: Any], var list = sc[tid] as? [[String: Any]] else { continue }
                    for i in list.indices { if let id = list[i]["id"] as? String, let t = m[id] { list[i]["text"] = t } }
                    sc[tid] = list }
                e["scenes"] = sc
            }
            det[k] = e
        }
        for sn in pieceFiles("snaps") {
            guard let k = sn["key"] as? String, var e = det[k] as? [String: Any], let sb = sn["scenes"] as? [String: Any], var sc = e["scenes"] as? [String: Any] else { continue }
            for (tid, mv) in sb { guard let m = mv as? [String: Any], var list = sc[tid] as? [[String: Any]] else { continue }
                for i in list.indices { if let id = list[i]["id"] as? String, let x = m[id] { list[i]["snaps"] = x } }
                sc[tid] = list }
            e["scenes"] = sc; det[k] = e
        }
        for (k, ev) in det {
            guard var e = ev as? [String: Any] else { continue }
            if e["text"] == nil { e["text"] = [String: Any]() }
            if var notes = e["notes"] as? [[String: Any]] { for i in notes.indices where !(notes[i]["text"] is String) { notes[i]["text"] = "" }; e["notes"] = notes }
            if var sc = e["scenes"] as? [String: Any] {
                for (tid, lv) in sc { guard var list = lv as? [[String: Any]] else { continue }
                    for i in list.indices { list[i]["words"] = nil; list[i]["preview"] = nil; if !(list[i]["text"] is String) { list[i]["text"] = "" } }
                    sc[tid] = list }
                e["scenes"] = sc
            }
            det[k] = e
        }
        o["details"] = det
    }

    /// The whole story as one JSON text, the shape the page is handed. A story kept in pieces (data.json is an index, one small file per detail entry in details/) is put together;
    /// a story in the old single data.json is returned as it is.
    func read() throws -> String {
        guard fm.fileExists(atPath: dataURL.path) else { throw StoreError.missing(dataURL.path) }
        guard let raw = Store.readNoLink(dataURL), let text = String(data: raw, encoding: .utf8) else { throw StoreError.missing(dataURL.path) }   // (never through a shortcut: review 2026-12-09 #21)
        guard var o = (try? JSONSerialization.jsonObject(with: Data(text.utf8))) as? [String: Any] else { return text }
        let layout = (o["meta"] as? [String: Any])?["layout"] as? Int
        if layout == 4 {   // the page puts it together from its files, and keeps their stamps to check before writing
            // the text (bodies/) and snapshots (snaps/) are not sent: the page reads each when it is needed; their stamps say they are there
            var stamps = [String: Any](), fps = [String: Any](); let all = allPieces(); for (p, t) in all { stamps[p] = stamp(p) as Any? ?? NSNull(); fps[p] = Store.fingerprint(Data(t.utf8)) }
            let files = all.filter { !$0.key.hasPrefix("bodies/") && !$0.key.hasPrefix("snaps/") }
            return String(data: try JSONSerialization.data(withJSONObject: ["__pieces": 4, "files": files, "stamps": stamps, "fps": fps, "lazy": true]), encoding: .utf8) ?? text
        }
        if layout == 3 { joinBodies(&o); return String(data: try JSONSerialization.data(withJSONObject: o), encoding: .utf8) ?? text }
        guard layout == 2 else { return text }   // the old single file: as it is
        var details = [String: Any]()   // layout 2 (one file per entry in details/), still read so it can be converted
        for f in ((try? fm.contentsOfDirectory(atPath: detailsURL.path)) ?? []) where f.hasSuffix(".json") && !f.hasPrefix(".") {
            if let d = Store.readNoLink(detailsURL.appendingPathComponent(f)), let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], let k = j["key"] as? String, let e = j["entry"] { details[k] = e }
        }
        o["details"] = details
        return String(data: try JSONSerialization.data(withJSONObject: o), encoding: .utf8) ?? text
    }

    /// The whole story as the single-file text a backup is kept in (no `layout` mark, so a restored backup is read as a whole story, never as an index).
    func wholeStoryText() -> String? {
        guard layout() != 4, let t = try? read(), var o = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [String: Any] else { return nil }
        var meta = (o["meta"] as? [String: Any]) ?? [:]; meta["layout"] = nil; o["meta"] = meta
        return (try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])).flatMap { String(data: $0, encoding: .utf8) }
    }

    /// The folders a story kept in pieces uses (layout 4), and the older layout's (details/).
    static let pieceDirs = Rules.pieceDirs, oldPieceDirs = Rules.oldPieceDirs
    static func safeName(_ n: String) -> String { let c = n.components(separatedBy: CharacterSet(charactersIn: "/\\:")).joined(separator: "-"); return c.hasPrefix(".") ? "_" + c : c }   // a file name that stays in its folder
    static func validPath(_ p: String) -> Bool {
        p.range(of: Rules.piecePath, options: .regularExpression) != nil
    }
    /// A file's stamp: last-modified time in milliseconds and size ("ms:size"), compared before it is written so that a change someone else saved is never overwritten unseen.
    func stamp(_ rel: String) -> String? {
        var st = stat()
        guard stat(dir.appendingPathComponent(rel).path, &st) == 0 else { return nil }
        return "\(Int64(st.st_mtimespec.tv_sec) * 1000 + Int64(st.st_mtimespec.tv_nsec) / 1_000_000):\(st.st_size)"
    }
    func layout() -> Int? {
        guard let d = Store.readNoLink(dataURL), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return nil }
        return (o["meta"] as? [String: Any])?["layout"] as? Int
    }
    /// Every file of a story kept in pieces: data.json and the JSON files in its piece folders, as { path: text }.
    func allPieces() -> [String: String] { pieceBytes().compactMapValues { String(data: $0, encoding: .utf8) } }   // (a file that is not UTF-8 text is left out)
    /// The earlier versions of some pieces, newest first: [{ path, name, by, at }].
    func versions(_ paths: [String]) -> [[String: Any]] {
        var out = [[String: Any]]()
        for p in paths where Store.validPath(p) && versionsReadable(p) {
            let vdir = versionDir(p)
            let logged = Dictionary(loggedVersions(p).map { ($0.name, $0.fp) }, uniquingKeysWith: { a, _ in a })
            for f in ((try? fm.contentsOfDirectory(atPath: vdir.path)) ?? []) where f.range(of: Store.versionRE, options: .regularExpression) != nil && logged[f] != Store.tombFP {
                let o = Store.readNoLink(vdir.appendingPathComponent(f)).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:]
                out.append(["path": p, "name": f, "by": (o["_by"] as? String) ?? "", "at": (o["_at"] as? String) ?? "", "fp": logged[f] as Any? ?? NSNull()])
            }
        }
        return out.sorted { (($0["at"] as? String) ?? "", ($0["name"] as? String) ?? "") > (($1["at"] as? String) ?? "", ($1["name"] as? String) ?? "") }
    }
    func version(_ p: String, _ name: String) -> String? {
        guard Store.validPath(p), name.range(of: Store.versionRE, options: .regularExpression) != nil, versionsReadable(p) else { return nil }
        return Store.readNoLink(versionDir(p).appendingPathComponent(name)).flatMap { String(data: $0, encoding: .utf8) }
    }
    /// A file's earlier versions are read only if no folder on the way to them is a shortcut (review 2026-12-09 mac/web #23: one planted in versions/ was read
    /// when the story opened, as a lost save, and shown).
    func versionsReadable(_ rel: String) -> Bool {
        var u = dir.appendingPathComponent("versions", isDirectory: true)
        if Store.isLink(u) { return false }
        for part in String(rel.dropLast(5)).split(separator: "/") { u = u.appendingPathComponent(String(part), isDirectory: true); if Store.isLink(u) { return false } }
        return true
    }

    /// Fingerprints, every saved version kept, and turns for saving: see the local server (scriptorium.src.py) for the same rules, which all three versions share.
    static let versionRE = Rules.versionName
    static let loggedRE = try! NSRegularExpression(pattern: Rules.loggedVersion)
    static let copyRE = try! NSRegularExpression(pattern: Rules.conflictedCopy, options: [.caseInsensitive])
    static let lockName = Rules.lockFile, lockMs = Rules.lockMs
    static let tomb = Data(Rules.removedMark.utf8)
    /// A file's fingerprint: the first 16 hex digits of the SHA-256 of its exact bytes.
    static func fingerprint(_ d: Data) -> String { SHA256.hash(data: d).prefix(8).map { String(format: "%02x", $0) }.joined() }
    static let tombFP = fingerprint(tomb)
    static func isFP(_ s: String) -> Bool { s.range(of: Rules.fingerprint, options: .regularExpression) != nil }
    func bytes(_ rel: String) -> Data? { Store.readNoLink(dir.appendingPathComponent(rel)) }   // (never through a shortcut: review 2026-12-09 #21)
    /// The versions a file says it was built on: its _parent and the lost saves it merged in (_merged).
    static func parents(_ d: Data) -> [String] {
        guard let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return [] }
        var out = [String]()
        if let p = o["_parent"] as? String, isFP(p) { out.append(p) }
        for x in (o["_merged"] as? [Any]) ?? [] { if let q = x as? String, isFP(q), !out.contains(q) { out.append(q) } }
        return Array(out.prefix(5))
    }
    func versionDir(_ rel: String) -> URL { dir.appendingPathComponent("versions", isDirectory: true).appendingPathComponent(String(rel.dropLast(5)), isDirectory: true) }
    func loggedVersions(_ rel: String) -> [(name: String, fp: String, parents: [String])] {
        ((try? fm.contentsOfDirectory(atPath: versionDir(rel).path)) ?? []).compactMap { n in
            guard let m = Store.loggedRE.firstMatch(in: n, range: NSRange(n.startIndex..., in: n)), let r2 = Range(m.range(at: 2), in: n), let r3 = Range(m.range(at: 3), in: n) else { return nil }
            let ps = String(n[r3]); return (n, String(n[r2]), ps == "0" ? [] : ps.components(separatedBy: "+"))
        }
    }
    /// Keeps a saved version as versions/<path>/<time>-<fingerprint>-<parents>.json (newest 30): every saved version, the one in use too.
    func logVersion(_ rel: String, _ data: Data, _ fp: String, _ parents: [String]) {
        let vdir = versionDir(rel); try? fm.createDirectory(at: vdir, withIntermediateDirectories: true)
        let u = vdir.appendingPathComponent("\(utcTimeName())-\(fp)-\(parents.isEmpty ? "0" : parents.prefix(5).joined(separator: "+")).json")
        if !fm.fileExists(atPath: u.path) { try? data.write(to: u, options: .atomic) }
        keepNewest(vdir, Rules.versionsKept) { $0.hasSuffix(".json") }
    }
    /// Before a file is replaced or removed: the version on disk is kept if it never was. Answers its fingerprint.
    @discardableResult func keepUnlogged(_ rel: String, _ data: Data? = nil) -> String? {
        guard let d = data ?? bytes(rel) else { return nil }
        let fp = Store.fingerprint(d)
        if !loggedVersions(rel).contains(where: { $0.fp == fp }) { logVersion(rel, d, fp, Store.parents(d)) }
        return fp
    }
    /// Every file of a story kept in pieces, as its exact bytes: { path: data }.
    func pieceBytes() -> [String: Data] {
        var out = [String: Data]()
        if let d = bytes("data.json") { out["data.json"] = d }
        for sub in Store.pieceDirs {   // (a syncing service's "x 2.json" is not a story file; a shortcut is never read through)
            for f in ((try? fm.contentsOfDirectory(atPath: dir.appendingPathComponent(sub).path)) ?? []) where Store.validPath("\(sub)/\(f)") && !Store.isLink(dir.appendingPathComponent(sub).appendingPathComponent(f)) { if let d = bytes("\(sub)/\(f)") { out["\(sub)/\(f)"] = d } }
        }
        return out
    }
    /// After a restore put a backup's files in place: each one is kept as a new version built on the file it replaced (and a file the backup does not have, as
    /// removed), as a save would. Otherwise the versions it replaced look like saves nobody merged, and the next opening would bring them back.
    func recordRestore(before: [String: Data]) {
        let after = pieceBytes()
        for (rel, d) in after {
            let fp = Store.fingerprint(d), old = before[rel].map { keepUnlogged(rel, $0) ?? Store.fingerprint($0) }
            if old == fp { continue }
            logVersion(rel, d, fp, old.map { [$0] } ?? [])
        }
        for (rel, d) in before where after[rel] == nil {
            guard let fp = keepUnlogged(rel, d) else { continue }
            logVersion(rel, Store.tomb, Store.tombFP, [fp])
        }
    }
    /// Saves of this file that no later save was built on and that are not in the version in use: [{ path, name, base }].
    func lostSaves(_ rel: String, _ current: Data? = nil) -> [[String: Any]] {
        let entries = loggedVersions(rel)
        guard !entries.isEmpty, let d = current ?? bytes(rel) else { return [] }
        var byFP = [String: [(name: String, fp: String, parents: [String])]](), hasChild = Set<String>()
        for e in entries { byFP[e.fp, default: []].append(e); hasChild.formUnion(e.parents) }
        var seen = Set<String>(), todo = [Store.fingerprint(d)] + Store.parents(d)
        while let f = todo.popLast() { if seen.insert(f).inserted { for e in byFP[f] ?? [] { todo += e.parents } } }
        var out = [[String: Any]]()
        for (fp, es) in byFP where !seen.contains(fp) && !hasChild.contains(fp) && fp != Store.tombFP {
            guard let e = es.sorted(by: { $0.name < $1.name }).last else { continue }
            let base = e.parents.compactMap { q in byFP[q]?.sorted(by: { $0.name < $1.name }).last?.name }.first
            out.append(["path": rel, "name": e.name, "base": base as Any? ?? NSNull()])
        }
        return out
    }
    /// The story file a syncing service's conflicted copy is a copy of ("x 2.json", "x (… conflicted copy …).json", "x (1).json"), or nil.
    static func copyOf(_ c: String) -> String? {
        let parts = c.components(separatedBy: "/"); guard parts.count <= 2, let n = parts.last else { return nil }
        let d = parts.count == 2 ? parts[0] : ""
        guard d.isEmpty || pieceDirs.contains(d), !validPath(c), let m = copyRE.firstMatch(in: n, range: NSRange(n.startIndex..., in: n)), let r = Range(m.range(at: 1), in: n) else { return nil }
        let rel = (d.isEmpty ? "" : d + "/") + n[r] + ".json"
        return validPath(rel) ? rel : nil
    }
    func syncCopies() -> [[String: Any]] {
        var out = [[String: Any]]()
        for d in [""] + Store.pieceDirs {
            let dd = d.isEmpty ? dir : dir.appendingPathComponent(d, isDirectory: true)
            for n in ((try? fm.contentsOfDirectory(atPath: dd.path)) ?? []).sorted() {
                let c = (d.isEmpty ? "" : d + "/") + n
                guard let rel = Store.copyOf(c), let data = bytes(c) else { continue }
                let par = Store.parents(data).first
                var base = par.flatMap { q in loggedVersions(rel).filter { $0.fp == q }.map { $0.name }.sorted().last }
                if let q = par, let cur = bytes(rel), Store.fingerprint(cur) == q { base = "@current" }   // built on the version in use: that is what it changed
                out.append(["path": rel, "copy": c, "base": base as Any? ?? NSNull()])
            }
        }
        return out
    }
    var lockURL: URL { dir.appendingPathComponent(Store.lockName) }
    func readLock(_ u: URL? = nil) -> [String: Any]? {   // nil: there is none; [:]: it cannot be read (being made this instant, or damaged)
        let u = u ?? lockURL
        guard fm.fileExists(atPath: u.path) else { return nil }
        guard let d = try? Data(contentsOf: u), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return [:] }
        return o
    }
    /// Saves take turns: the lock file .saving is made only if it is not there (one step of the file system, so only one save can), says who is saving and until
    /// when, and lapses unless the save keeps going. Answers (token, nil), or (nil, { by, until }) while someone else saves.
    func takeLock(_ by: String) -> (String?, [String: Any]?) {
        for _ in 0..<4 {
            let now = Date().timeIntervalSince1970 * 1000
            let fd = Darwin.open(lockURL.path, O_CREAT | O_EXCL | O_WRONLY, 0o644)
            if fd >= 0 {
                let token = UUID().uuidString, f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd'T'HH:mm:ss"
                let d = (try? JSONSerialization.data(withJSONObject: ["token": token, "by": String(by.prefix(80)), "until": now + Store.lockMs, "at": f.string(from: Date())])) ?? Data()
                _ = d.withUnsafeBytes { Darwin.write(fd, $0.baseAddress, d.count) }
                Darwin.close(fd)
                return (token, nil)
            }
            guard let cur = readLock() else { continue }
            if let until = (cur["until"] as? NSNumber)?.doubleValue {
                if until > now { return (nil, ["by": (cur["by"] as? String) ?? "", "until": until]) }
            } else {
                let mod = ((try? fm.attributesOfItem(atPath: lockURL.path))?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0
                if now - mod * 1000 < Store.lockMs { return (nil, ["by": "", "until": now + 1000]) }
            }
            let aside = dir.appendingPathComponent("\(Store.lockName).stale-\(UUID().uuidString.prefix(8))")   // lapsed: moved aside (only one save can move it), then made again
            if Darwin.rename(lockURL.path, aside.path) == 0 {
                if (readLock(aside)?["token"] as? String) != (cur["token"] as? String) { _ = Darwin.rename(aside.path, lockURL.path) } else { try? fm.removeItem(at: aside) }
            }
        }
        return (nil, ["by": "", "until": Date().timeIntervalSince1970 * 1000 + 1000])
    }
    /// Is this save still the one holding the lock? If so it is kept a while longer.
    func holdLock(_ token: String) -> Bool {
        guard var cur = readLock(), (cur["token"] as? String) == token else { return false }
        cur["until"] = Date().timeIntervalSince1970 * 1000 + Store.lockMs
        if let d = try? JSONSerialization.data(withJSONObject: cur) { try? d.write(to: lockURL, options: .atomic) }
        return true
    }
    /// Who has this story open: one small file per open window in .presence/, refreshed every minute or so; files an hour old are cleared away.
    /// me: {id, name, editing, saved} of the window asking; its own file is written (or, leave, removed). Answers everyone's files.
    /// What AI agents suggest for this story lives in <stories folder>/agent-suggestions/<this story's folder>/<set>/ (a data.json: a whole story, or the story's own
    /// small files), never in the story. Each story sees only its own sets.
    var suggestURL: URL { dir.deletingLastPathComponent().appendingPathComponent(Rules.suggestionsFolder, isDirectory: true).appendingPathComponent(dir.lastPathComponent, isDirectory: true) }
    static func suggestNameOK(_ n: String) -> Bool { n.range(of: Rules.suggestionSetName, options: .regularExpression) != nil }
    func suggestionSets() -> [[String: Any]] {
        var out = [[String: Any]]()
        if Store.isLink(suggestURL) || Store.isLink(suggestURL.deletingLastPathComponent()) { return out }   // (review 2026-12-09 mac/web #23)
        for n in ((try? fm.contentsOfDirectory(atPath: suggestURL.path)) ?? []).sorted() where Store.suggestNameOK(n) && !Store.isLink(suggestURL.appendingPathComponent(n)) {   // (never through a shortcut: review 2026-12-09 #21)
            let dj = suggestURL.appendingPathComponent(n).appendingPathComponent("data.json")
            guard let d = Store.readNoLink(dj) else { continue }
            let title = String(((((try? JSONSerialization.jsonObject(with: d)) as? [String: Any])?["meta"] as? [String: Any])?["title"] as? String ?? "").prefix(120))
            var about = ""
            if let a = Store.readNoLink(suggestURL.appendingPathComponent(n).appendingPathComponent("about.json")), let o = (try? JSONSerialization.jsonObject(with: a)) as? [String: Any], let sm = o["summary"] as? String { about = String(sm.prefix(2000)) }
            let mod = ((try? fm.attributesOfItem(atPath: dj.path))?[.modificationDate] as? Date) ?? Date()
            out.append(["name": n, "title": title, "about": about, "at": Int(mod.timeIntervalSince1970 * 1000)])
        }
        return out
    }
    func suggestionFiles(_ name: String) -> [String: String]? {
        guard Store.suggestNameOK(name) else { return nil }
        let base = suggestURL.appendingPathComponent(name, isDirectory: true)
        guard !Store.isLink(suggestURL), !Store.isLink(suggestURL.deletingLastPathComponent()), !Store.isLink(base), fm.fileExists(atPath: base.appendingPathComponent("data.json").path) else { return nil }   // (review 2026-12-09 #21; the folders above it too: mac/web #23)
        var rels = ["data.json", "about.json"], files = [String: String](), total = 0
        for sub in Store.pieceDirs { rels += ((try? fm.contentsOfDirectory(atPath: base.appendingPathComponent(sub).path)) ?? []).sorted().filter { $0.hasSuffix(".json") }.map { "\(sub)/\($0)" } }
        for rel in rels {
            guard let d = Store.readNoLink(base.appendingPathComponent(rel)) else { continue }
            total += d.count; if total > Rules.maxSaveSize { return ["__tooLarge": ""] }   // refused whole, never handed back cut short (review 2026-12-09 mac/web #40)
            files[rel] = String(decoding: d, as: UTF8.self)
        }
        return files
    }
    var presenceId: String?   // this window's own file in .presence/, taken away when the story is closed
    func leavePresence() { if let i = presenceId { try? fm.removeItem(at: dir.appendingPathComponent(Rules.presenceFolder + "/" + i + ".json")); presenceId = nil } }
    static func isLink(_ u: URL) -> Bool { (try? u.resourceValues(forKeys: [.isSymbolicLinkKey]))?.isSymbolicLink == true }
    /// A file or folder that is a shortcut, or a folder holding one anywhere inside (review 2026-12-09 mac/web #3: a backup planted as a shortcut made Restore
    /// move another folder's story into this one).
    static func holdsLink(_ u: URL) -> Bool {
        if isLink(u) { return true }
        guard let en = FileManager.default.enumerator(at: u, includingPropertiesForKeys: [.isSymbolicLinkKey]) else { return false }
        for case let f as URL in en where isLink(f) { return true }
        return false
    }
    /// A story's file, read only if neither it nor its folder is a shortcut (review 2026-12-09 #21: a shortcut planted in bodies/ was read and shown).
    static func readNoLink(_ u: URL) -> Data? {
        if isLink(u) || isLink(u.deletingLastPathComponent()) { return nil }
        return try? Data(contentsOf: u)
    }
    static let linkRefused = "This story's folder holds a shortcut (symbolic link): %@. Scriptorium does not read or write through one, because it could point anywhere on this computer. Remove it, then try again."
    /// Shortcuts (symbolic links) among the story's own files and folders (as the local server's story_links). One could point anywhere on this computer, so
    /// nothing is read, copied, written or removed through one: a save, a copy and presence refuse while there is one.
    func links() -> [String] {
        var out = [String]()
        for t in ["data.json", "card.json", Rules.lockFile, Rules.presenceFolder, "images", "versions", "backups"] + Store.pieceDirs + Store.oldPieceDirs.filter({ !Store.pieceDirs.contains($0) }) {
            let u = dir.appendingPathComponent(t)
            if Store.isLink(u) { out.append(t); continue }
            if t == "backups" { continue }   // (each backup is checked when it is listed or restored, never written through: review 2026-12-09 mac/web #25)
            if t == "versions" {   // versions/<area>/<file>/: only its folders can be written through (each version file is new, and read with no shortcut followed)
                for a in ((try? fm.contentsOfDirectory(atPath: u.path)) ?? []) {
                    let au = u.appendingPathComponent(a); if Store.isLink(au) { out.append("versions/" + a); continue }
                    for f in ((try? fm.contentsOfDirectory(atPath: au.path)) ?? []) where Store.isLink(au.appendingPathComponent(f)) { out.append("versions/\(a)/\(f)") }
                }
                continue
            }
            guard let en = fm.enumerator(at: u, includingPropertiesForKeys: [.isSymbolicLinkKey]) else { continue }
            for case let f as URL in en where Store.isLink(f) { out.append(t + "/" + f.path.dropFirst(u.path.count + 1)) }
        }
        return out
    }
    func presence(_ me: [String: Any]?, leave: Bool) -> [[String: Any]] {
        let pd = dir.appendingPathComponent(Rules.presenceFolder, isDirectory: true), now = Date()
        if Store.isLink(pd) { return [] }   // a shortcut in place of the presence folder: nothing is written or cleared through it
        var mid: String? = nil
        if let i = me?["id"] as? String, i.range(of: Rules.presenceId, options: .regularExpression) != nil { mid = i }
        if let i = mid, leave { try? fm.removeItem(at: pd.appendingPathComponent(i + ".json")); presenceId = nil; return [] }
        if let i = mid { presenceId = i }
        if let i = mid, let me = me {
            let ed = ((me["editing"] as? [Any]) ?? []).compactMap { $0 as? String }.prefix(40).map { String($0.prefix(200)) }
            let o: [String: Any] = ["id": i, "name": String(((me["name"] as? String) ?? "").prefix(80)), "editing": Array(ed), "open": String(((me["open"] as? String) ?? "").prefix(200)), "saved": (me["saved"] as? String).map { String($0.prefix(25)) } as Any? ?? NSNull(), "t": Int(now.timeIntervalSince1970 * 1000)]
            try? fm.createDirectory(at: pd, withIntermediateDirectories: true)
            if let d = try? JSONSerialization.data(withJSONObject: o) { try? d.write(to: pd.appendingPathComponent(i + ".json"), options: .atomic) }
        }
        var out = [[String: Any]]()
        for n in ((try? fm.contentsOfDirectory(atPath: pd.path)) ?? []).sorted() where n.hasSuffix(".json") {
            let u = pd.appendingPathComponent(n)
            if Store.isLink(u) { continue }
            let mod = ((try? fm.attributesOfItem(atPath: u.path))?[.modificationDate] as? Date) ?? now
            if now.timeIntervalSince(mod) > Rules.presenceStaleSeconds { try? fm.removeItem(at: u); continue }
            if let d = try? Data(contentsOf: u), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], o["t"] is NSNumber { out.append(o) }
        }
        return out
    }
    func dropLock(_ token: String) { if let cur = readLock(), (cur["token"] as? String) == token { try? fm.removeItem(at: lockURL) } }

    /// A copy of the story as it is on disk now (data.json and every piece folder) in backups/data-<time><tag>/, for a story kept in pieces. Made by the host, so no
    /// whole story has to travel from the page.
    @discardableResult func snapshotBackup(_ tag: String = "") -> URL? {
        guard layout() == 4 else { return nil }
        let t = timeName(), u = uniqueURL { n in self.backupsURL.appendingPathComponent("data-\(t)\(tag)" + (n.map { "-\($0)" } ?? ""), isDirectory: true) }
        do {
            try fm.createDirectory(at: u, withIntermediateDirectories: true)
            try fm.copyItem(at: dataURL, to: u.appendingPathComponent("data.json"))
            for sub in Store.pieceDirs where fm.fileExists(atPath: dir.appendingPathComponent(sub).path) { try fm.copyItem(at: dir.appendingPathComponent(sub, isDirectory: true), to: u.appendingPathComponent(sub, isDirectory: true)) }
        } catch { try? fm.removeItem(at: u); return nil }
        trimBackups(folders: true)
        return u
    }

    /// One small request from the page while it saves (each file goes on its own, so no single request is large):
    /// begin { paths, bases, fresh, migrate, backup } checks every file's stamp first (a file someone else changed since it was read comes back in `conflicts`, and nothing
    /// is written), then clears an older layout (fresh), keeps the story as it was (migrate: whole, before-split; backup: a folder copy, once a visit);
    /// read { path } gives a file's text and stamp (to merge it); write { path, text, base } and remove { path, base } check that file's stamp again, keep the file being
    /// replaced as an earlier version, and answer the new stamp; end { card } updates the stories screen's card.
    func call(_ op: String, _ b: [String: Any]) -> [String: Any] {
        func hasBase() -> Bool { b.keys.contains("base") }
        let token = b["lock"] as? String
        if (op == "write" || op == "remove"), let t = token, !holdLock(t) { return ["ok": false, "lockLost": true] }   // the save took so long that its turn lapsed: it starts again
        switch op {
        case "begin":
            guard b["paths"] == nil || b["paths"] is [String], b["bases"] == nil || b["bases"] is [String: Any] else { return ["ok": false, "error": "That is not a story file."] }   // (as the local server checks)
            let paths = (b["paths"] as? [String]) ?? [], bases = (b["bases"] as? [String: Any]) ?? [:], fresh = (b["fresh"] as? Bool) ?? false
            guard paths.allSatisfy({ Store.validPath($0) }) else { return ["ok": false, "error": "That is not a story file."] }
            if let l = links().first { return ["ok": false, "error": String(format: Store.linkRefused, l)] }
            let (lock, busy) = takeLock((b["writer"] as? String) ?? "")
            guard let mine = lock else { return ["ok": false, "busy": busy ?? [:]] }
            if fresh && (layout() == 4 || (layout() == nil && ["index", "entries", "chart"].contains { fm.fileExists(atPath: dir.appendingPathComponent($0).path) })) {   // (data.json unreadable for a moment while the story is split: still refused, review 2026-12-09 mac/web #22)   // review 2026-12-09 #1: "fresh" (this page's first save into pieces), but another window or writer has split the story since:
                var conflicts = [String: Any]()   // clearing the pieces would lose their save, so every file on disk goes back to be merged
                for p in allPieces().keys { conflicts[p] = stamp(p) as Any? ?? NSNull() }
                dropLock(mine); return ["ok": false, "conflicts": conflicts]
            }
            if !fresh {
                var conflicts = [String: Any]()
                for p in paths where stamp(p) != bases[p] as? String { conflicts[p] = stamp(p) as Any? ?? NSNull() }
                if !conflicts.isEmpty { dropLock(mine); return ["ok": false, "conflicts": conflicts] }
            }
            do {
                if (b["migrate"] as? Bool) == true || fresh, let old = wholeStoryText() {   // review 2026-12-09 #3: every first save into pieces keeps the story as it was, whole
                    try fm.createDirectory(at: backupsURL, withIntermediateDirectories: true)
                    let t = timeName(), keep = uniqueURL { n in self.backupsURL.appendingPathComponent("data-\(t)-before-split" + (n.map { "-\($0)" } ?? "") + ".json") }   // (never two in one second over each other: review 2026-12-09 mac/web #26)
                    try Data(old.utf8).write(to: keep, options: .atomic)
                    trimBackups(folders: false)
                }
                let backed = (b["backup"] as? Bool) == true && snapshotBackup() != nil
                if fresh { clearOldPieces() }   // an older layout: nothing of it may stay
                return ["ok": true, "backedUp": backed, "lock": mine]
            } catch { dropLock(mine); return ["ok": false, "error": friendly(error)] }
        case "read":
            guard let p = b["path"] as? String, Store.validPath(p) else { return ["ok": false, "error": "No such file."] }
            let d = bytes(p)
            if let data = d, String(data: data, encoding: .utf8) == nil { return ["ok": false, "error": "The file \(p) is not readable text."] }   // never taken for "no such file"
            return ["ok": true, "text": d.flatMap { String(data: $0, encoding: .utf8) } as Any? ?? NSNull(), "stamp": stamp(p) as Any? ?? NSNull(), "fp": d.map { Store.fingerprint($0) } as Any? ?? NSNull()]
        case "write":
            guard let p = b["path"] as? String, Store.validPath(p), let t = b["text"] as? String, t.utf8.count <= Rules.maxFileSize,
                  let o = (try? JSONSerialization.jsonObject(with: Data(t.utf8))) as? [String: Any], p != "data.json" || ((o["version"] as? Int) ?? 0) >= 3 else { return ["ok": false, "error": "That is not a story file."] }
            let fresh = (b["fresh"] as? Bool) ?? false
            if !fresh && hasBase() && stamp(p) != b["base"] as? String { return ["ok": false, "conflict": true] }
            let cur = bytes(p)
            if !fresh && b.keys.contains("parent") && cur.map({ Store.fingerprint($0) }) != b["parent"] as? String { return ["ok": false, "conflict": true] }   // its words changed since it was read
            do {
                try fm.createDirectory(at: dir.appendingPathComponent(p).deletingLastPathComponent(), withIntermediateDirectories: true)
                if !fresh, let c = cur { keepUnlogged(p, c) }
                let data = Data(t.utf8)
                try data.write(to: dir.appendingPathComponent(p), options: .atomic)
                let fp = Store.fingerprint(data)
                let declared: String? = b.keys.contains("parent") ? b["parent"] as? String : cur.map { Store.fingerprint($0) }   // a write that does not say what it was built on was built on what it replaced
                logVersion(p, data, fp, ([declared] + ((b["merged"] as? [Any]) ?? []).map { $0 as? String }).compactMap { $0 }.filter { Store.isFP($0) })
                return ["ok": true, "stamp": stamp(p) as Any? ?? NSNull(), "fp": fp, "lost": lostSaves(p, data)]
            } catch { return ["ok": false, "error": friendly(error)] }
        case "remove":
            guard let p = b["path"] as? String, Store.validPath(p) else { return ["ok": false, "error": "No such file."] }
            if hasBase() && stamp(p) != b["base"] as? String { return ["ok": false, "conflict": true] }
            let cur = bytes(p)
            if let want = b["parent"] as? String, cur.map({ Store.fingerprint($0) }) != want { return ["ok": false, "conflict": true] }
            if let c = cur, let fp = keepUnlogged(p, c) { logVersion(p, Store.tomb, Store.tombFP, [fp]) }
            try? fm.removeItem(at: dir.appendingPathComponent(p))
            if fm.fileExists(atPath: dir.appendingPathComponent(p).path) { return ["ok": false, "error": "The file \(p) could not be removed."] }   // never "gone" while it is still there
            return ["ok": true]
        case "end":
            if let t = token { dropLock(t) }
            if let c = b["card"] as? [String: Any], let t = c["title"] as? String, let n = c["chapters"] as? Int { updateCard(title: t, chapters: n) }
            Store.dropOldCopies(dir)
            let t: String = clock()
            return ["ok": true, "time": t]
        case "unlock":
            if let t = token { dropLock(t) }
            return ["ok": true]
        case "stamps":
            var st = [String: Any]()
            for p in ((b["paths"] as? [String]) ?? []) where Store.validPath(p) { st[p] = stamp(p) as Any? ?? NSNull() }
            return ["ok": true, "stamps": st]
        case "checks":   // saves that were lost (two at the same moment) and syncing services' conflicted copies, to merge back in
            var lost = [[String: Any]]()
            for p in allPieces().keys.sorted() { lost += lostSaves(p) }
            return ["ok": true, "lost": lost, "copies": syncCopies()]
        case "suggestions":   // what AI agents suggested, in agent-suggestions/ beside the stories
            return ["ok": true, "sets": suggestionSets(), "folder": dir.lastPathComponent]
        case "suggestion":
            guard let n = b["name"] as? String, let files = suggestionFiles(n) else { return ["ok": false, "error": "There is no such set of suggestions."] }
            if files["__tooLarge"] != nil { return ["ok": false, "error": "That set of suggestions is larger than 60 MB, which looks wrong, so it was not read."] }
            return ["ok": true, "files": files]
        case "presence", "leave":   // who else has the story open (each window says so every minute or so), and leaving it
            let people = presence(b["me"] as? [String: Any], leave: op == "leave")
            return ["ok": true, "now": Int(Date().timeIntervalSince1970 * 1000), "people": people]
        case "readCopy", "dropCopy":
            guard let c = b["copy"] as? String, let rel = Store.copyOf(c) else { return ["ok": false, "error": "No such file."] }
            if op == "dropCopy", let l = links().first { return ["ok": false, "error": String(format: Store.linkRefused, l)] }   // (nothing written through a shortcut: review 2026-12-09 #4)
            let d = bytes(c)
            if op == "readCopy" {
                if let data = d, String(data: data, encoding: .utf8) == nil { return ["ok": false, "error": "That copy is not readable text."] }
                return ["ok": true, "text": d.flatMap { String(data: $0, encoding: .utf8) } as Any? ?? NSNull(), "path": rel]
            }
            if let data = d { keepUnlogged(rel, data); try? fm.removeItem(at: dir.appendingPathComponent(c)) }   // kept with the file's versions before it goes
            if fm.fileExists(atPath: dir.appendingPathComponent(c).path) { return ["ok": false, "error": "That copy could not be removed."] }
            return ["ok": true]
        default: return ["ok": false, "error": "Unknown request."]
        }
    }

    private var cardKey: (title: String, chapters: Int)?, cardKeyFor = "", cardSaved: Double?
    /// The card is rewritten only when a save changes the title or the number of chapters (the first save of a visit reads the card once to know what it holds).
    func updateCard(_ obj: [String: Any]) { updateCard(title: Card.title(obj), chapters: (obj["moments"] as? [Any])?.count ?? 0) }
    func updateCard(title t0: String, chapters: Int) {
        let t1 = t0.trimmingCharacters(in: .whitespaces), title = t1.isEmpty ? "Untitled story" : t1
        if cardKeyFor != dir.path { cardKeyFor = dir.path; cardKey = Card.read(dir); cardSaved = Card.saved(dir) }
        let fresh = Date().timeIntervalSince1970 * 1000 - (cardSaved ?? Card.saved(dir) ?? 0) < 60000   // (the card also keeps when the story was last saved, to the minute: review 2026-12-09 mac/web #39)
        if let k = cardKey, k.title == title, k.chapters == chapters, fresh { return }
        Card.write(dir, title: title, chapters: chapters); cardKey = (title, chapters); cardSaved = Date().timeIntervalSince1970 * 1000
    }

    /// The newest 60 of one kind of backup: folder copies (made when a save begins) or whole-story files (sent with a save). Each kind is trimmed on its own, so one never pushes out the other.
    func trimBackups(folders: Bool) {
        keepNewest(backupsURL, Rules.backupsKept) { $0.hasPrefix("data-2") && $0.hasSuffix(".json") != folders }
    }
    /// An older layout's folders (and a story kept in pieces' own), all cleared: before a fresh save or a restore writes the story again.
    func clearOldPieces() { for sub in Store.oldPieceDirs { try? fm.removeItem(at: dir.appendingPathComponent(sub, isDirectory: true)) } }
    /// The read-only copies older versions wrote automatically beside the story (story.html, timeline.html): no longer made, and removed when seen.
    static func dropOldCopies(_ dir: URL) { for old in ["story.html", "timeline.html"] { try? FileManager.default.removeItem(at: dir.appendingPathComponent(old)) } }
}

// MARK: - the library: every story is a folder of its own (data.json, backups/, images/) inside user-data/
struct StoryInfo { var folder: String; var title: String; var chapters: Int; var modified: Date; var ref = ""; var rootId = ""; var rootName = "" }

/// The small card.json in a story's folder: just what the stories screen shows (title, number of chapters) plus its own version and the folder it belongs to
/// (so a copied folder does not carry a card that names another). The screen reads only cards; the story itself is opened only when a card is missing or unusable.
enum Card {
    static func title(_ o: [String: Any]) -> String {
        let t = (((o["meta"] as? [String: Any])?["title"] as? String) ?? "").trimmingCharacters(in: .whitespaces)
        return t.isEmpty ? "Untitled story" : t
    }
    /// When the card says the story was last saved (ms since 1970), or nil (an older card): review 2026-12-09 mac/web #39.
    static func saved(_ dir: URL) -> Double? {
        guard let d = Store.readNoLink(dir.appendingPathComponent("card.json")), let c = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return nil }
        return (c["saved"] as? NSNumber)?.doubleValue
    }
    static func read(_ dir: URL) -> (title: String, chapters: Int)? {
        guard let d = Store.readNoLink(dir.appendingPathComponent("card.json")), let c = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any],
              (c["v"] as? Int) == 1, (c["folder"] as? String) == dir.lastPathComponent, let t = c["title"] as? String, let n = c["chapters"] as? Int else { return nil }
        return (t, n)
    }
    static func write(_ dir: URL, title: String, chapters: Int) {
        let c: [String: Any] = ["v": 1, "folder": dir.lastPathComponent, "title": title, "chapters": chapters, "saved": Int(Date().timeIntervalSince1970 * 1000)]   // saved: when (review 2026-12-09 mac/web #39)
        if let d = try? JSONSerialization.data(withJSONObject: c, options: [.sortedKeys]) { try? (d + Data("\n".utf8)).write(to: dir.appendingPathComponent("card.json"), options: .atomic) }
    }
}

final class Library {
    let root: URL
    private let fm = FileManager.default
    init(root: URL) { self.root = root }
    /// Why the last rename, duplicate or delete did nothing (someone saving, a shortcut in the folder), for the stories screen to say.
    var lastError: String?

    /// Runs a change to a whole story (rename, duplicate, delete) while holding the story's save turn, as a save does (review 2026-12-09 #5): while someone
    /// is saving it, nothing is done and lastError says who.
    private func withTurn<T>(_ folder: String, _ fail: T, _ body: (Store) -> T) -> T {
        let st = Store(dir: url(folder))
        let (lock, busy) = st.takeLock("the stories screen")
        guard let mine = lock else {
            let by = (busy?["by"] as? String) ?? ""
            lastError = StoreError.busy(by).errorDescription
            return fail
        }
        defer { st.dropLock(mine) }
        return body(st)
    }

    static func slug(_ s: String) -> String {
        let lowered = s.lowercased().folding(options: .diacriticInsensitive, locale: nil)
        let dashed = lowered.replacingOccurrences(of: "[^a-z0-9]+", with: "-", options: .regularExpression)
        return String(dashed.trimmingCharacters(in: CharacterSet(charactersIn: "-")).prefix(40)).trimmingCharacters(in: CharacterSet(charactersIn: "-"))
    }
    func url(_ folder: String) -> URL { root.appendingPathComponent(folder, isDirectory: true) }
    func isStory(_ folder: String) -> Bool { folder.range(of: Rules.storyFolder, options: .regularExpression) != nil && !folder.contains("/") && folder != "." && folder != ".." && !Store.isLink(url(folder)) && Store.hasData(url(folder)) }   // (a story folder that is a shortcut is not a story: review 2026-12-09 #21)
    func uniqueFolder(_ title: String) -> String {
        let s = Library.slug(title), base0 = s.isEmpty ? "story" : s, base = [Rules.suggestionsFolder, "deleted-stories"].contains(base0) ? base0 + "-story" : base0   // never the suggestions folder's name (review 2026-12-09 mac/web #38)
        var name = base, n = 2
        while fm.fileExists(atPath: url(name).path) { name = "\(base)-\(n)"; n += 1 }
        return name
    }
    static func emptyJSON(title: String) -> Data {
        let meta: [String: Any] = ["nextId": 1, "saved": "", "id": "", "rev": "", "source": "", "title": title]
        let d: [String: Any] = ["version": 4, "meta": meta, "groups": [Any](), "places": [Any](), "entities": [Any](), "weapons": [Any](), "moments": [Any](), "keys": [Any](), "wkeys": [Any](), "filters": [Any]()]
        return (try? JSONSerialization.data(withJSONObject: d, options: [.sortedKeys])) ?? Data()
    }
    func readObject(_ folder: String) -> [String: Any]? {
        guard let d = Store.readNoLink(url(folder).appendingPathComponent("data.json")) else { return nil }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
    }
    func title(of folder: String) -> String {
        let t = ((readObject(folder)?["meta"] as? [String: Any])?["title"] as? String)?.trimmingCharacters(in: .whitespaces) ?? ""
        return t.isEmpty ? "Untitled story" : t
    }
    /// How many scenes and (roughly) words a story's data holds.
    static func counts(_ o: [String: Any]) -> (scenes: Int, words: Int) {
        var scenes = 0, words = 0
        let re = try? NSRegularExpression(pattern: "\u{27E6}[^\u{27E7}]*\u{27E7}")
        for (_, v) in (o["details"] as? [String: Any]) ?? [:] {
            for (_, list) in ((v as? [String: Any])?["scenes"] as? [String: Any]) ?? [:] {
                for sc in (list as? [[String: Any]]) ?? [] {
                    scenes += 1
                    let text = (sc["text"] as? String) ?? ""
                    let clean = re?.stringByReplacingMatches(in: text, range: NSRange(text.startIndex..., in: text), withTemplate: "") ?? text
                    words += clean.split(whereSeparator: { $0.isWhitespace }).count
                }
            }
        }
        return (scenes, words)
    }
    /// What a story's card on the stories screen shows: read from the small card.json (the story is not opened). A missing or unusable card (a new story, one copied in by hand,
    /// an older version's) is made from the story once. After that the card changes only when a save changes the title or the number of chapters.
    func info(_ folder: String) -> StoryInfo {
        let dir = url(folder)
        let mod = (try? dir.appendingPathComponent("data.json").resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date.distantPast
        if let c = Card.read(dir) {   // the last save's time, as the card keeps it (a save of a story in pieces rarely writes data.json: review 2026-12-09 mac/web #39)
            let s = Card.saved(dir).map { Date(timeIntervalSince1970: $0 / 1000) }
            return StoryInfo(folder: folder, title: c.title, chapters: c.chapters, modified: max(mod, s ?? .distantPast))
        }
        let o = readObject(folder) ?? [:]
        var chapters = (o["moments"] as? [Any])?.count ?? 0
        if ((o["meta"] as? [String: Any])?["layout"] as? Int) == 4, let d = Store.readNoLink(dir.appendingPathComponent("index/chapters.json")), let c = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] { chapters = (c["moments"] as? [Any])?.count ?? 0 }
        let title = Card.title(o)
        if !o.isEmpty { Card.write(dir, title: title, chapters: chapters) }
        return StoryInfo(folder: folder, title: title, chapters: chapters, modified: mod)
    }
    func list() -> [StoryInfo] {
        let names = ((try? fm.contentsOfDirectory(atPath: root.path)) ?? []).filter { !$0.hasPrefix(".") && isStory($0) }
        return names.map { info($0) }.sorted { $0.modified > $1.modified }
    }
    /// A new story: empty, or filled from the bundled example story (demo: its JSON) with the given name.
    func create(title: String, demo: Data? = nil) -> String? {
        let folder = uniqueFolder(title)
        do {
            try fm.createDirectory(at: url(folder), withIntermediateDirectories: false)
            var data = Library.emptyJSON(title: title)
            if let demo = demo, var o = (try? JSONSerialization.jsonObject(with: demo)) as? [String: Any] {
                var meta = (o["meta"] as? [String: Any]) ?? [:]; meta["title"] = title; meta["id"] = ""; meta["rev"] = ""; meta["saved"] = ""; meta["source"] = ""; o["meta"] = meta
                if let d = try? JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]) { data = d }
            }
            try data.write(to: url(folder).appendingPathComponent("data.json"), options: .atomic)
            if let o = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] { Card.write(url(folder), title: Card.title(o), chapters: (o["moments"] as? [Any])?.count ?? 0) }
            return folder
        } catch { return nil }
    }
    func duplicate(_ folder: String) -> String? {
        lastError = nil
        guard isStory(folder) else { return nil }
        return withTurn(folder, nil) { _ in duplicateNow(folder) }   // (never copied while a save is half done: review 2026-12-09 #5)
    }
    private func duplicateNow(_ folder: String) -> String? {
        if let l = Store(dir: url(folder)).links().first { lastError = String(format: Store.linkRefused, l); return nil }   // (never copied through a shortcut, and it says so: review 2026-12-09 mac/web #41)
        guard var o = readObject(folder) else { return nil }
        let title = self.title(of: folder) + " copy", copy = uniqueFolder(title)
        var meta = (o["meta"] as? [String: Any]) ?? [:]; meta["title"] = title; meta["id"] = ""; meta["rev"] = ""; o["meta"] = meta
        do {
            try fm.createDirectory(at: url(copy), withIntermediateDirectories: false)
            try JSONSerialization.data(withJSONObject: o, options: [.sortedKeys]).write(to: url(copy).appendingPathComponent("data.json"), options: .atomic)
            Card.write(url(copy), title: Card.title(o), chapters: Card.read(url(folder))?.chapters ?? (o["moments"] as? [Any])?.count ?? 0)   // (a story kept in pieces has its chapters on its card, not in data.json)
            let imgs = url(folder).appendingPathComponent("images", isDirectory: true)
            if fm.fileExists(atPath: imgs.path) { try fm.copyItem(at: imgs, to: url(copy).appendingPathComponent("images", isDirectory: true)) }
            for sub in Store.oldPieceDirs {   // the pieces of a story kept in pieces
                let src = url(folder).appendingPathComponent(sub, isDirectory: true)
                if fm.fileExists(atPath: src.path) { try fm.copyItem(at: src, to: url(copy).appendingPathComponent(sub, isDirectory: true)) }
            }
            return copy
        } catch { return nil }
    }
    func rename(_ folder: String, to title: String) -> Bool {
        lastError = nil
        guard isStory(folder) else { return false }
        if let l = Store(dir: url(folder)).links().first { lastError = String(format: Store.linkRefused, l); return false }   // (nothing written through a shortcut: review 2026-12-09 #4)
        return withTurn(folder, false) { st in renameNow(folder, to: title, st) }   // (never between a co-writer's reading and writing: review 2026-12-09 #5)
    }
    private func renameNow(_ folder: String, to title: String, _ st: Store) -> Bool {
        guard let was = st.bytes("data.json"), var o = (try? JSONSerialization.jsonObject(with: was)) as? [String: Any] else { return false }   // read once: the new title is built on exactly these bytes
        let t = title.trimmingCharacters(in: .whitespacesAndNewlines).prefix(120); if t.isEmpty { return false }
        var meta = (o["meta"] as? [String: Any]) ?? [:]; meta["title"] = String(t); o["meta"] = meta
        let data = url(folder).appendingPathComponent("data.json"), backups = url(folder).appendingPathComponent("backups", isDirectory: true)
        do {
            try fm.createDirectory(at: backups, withIntermediateDirectories: true)
            let oldFP = st.keepUnlogged("data.json", was)   // the title's earlier version, kept (and the new one is built on it, as a save's is); older layouts also keep a whole backup:
            if let f = oldFP { o["_parent"] = f }
            if let whole = Store(dir: url(folder)).wholeStoryText() {
                let tn = timeName(), keep = uniqueURL { n in backups.appendingPathComponent("data-\(tn)-before-rename" + (n.map { "-\($0)" } ?? "") + ".json") }
                try? Data(whole.utf8).write(to: keep, options: .atomic); st.trimBackups(folders: false)   // (the newest 60 whole-story files: review 2026-12-09 mac/web #26)
            }   // the whole story, in one file
            let newData = try JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])
            try newData.write(to: data, options: .atomic)
            if let f = oldFP { st.logVersion("data.json", newData, Store.fingerprint(newData), [f]) }
            Card.write(url(folder), title: Card.title(o), chapters: Card.read(url(folder))?.chapters ?? (o["moments"] as? [Any])?.count ?? 0)   // the title changed, so the card does
            return true
        } catch { return false }
    }
    func trash(_ folder: String, permanently: Bool = false) -> Bool {
        lastError = nil
        guard isStory(folder) else { return false }
        let st = Store(dir: url(folder))
        let (lock, busy) = st.takeLock("the stories screen")   // (never while someone is saving it: review 2026-12-09 #5)
        guard lock != nil else { lastError = StoreError.busy((busy?["by"] as? String) ?? "").errorDescription; return false }
        try? fm.removeItem(at: st.lockURL)   // (its turn goes with it: a story put back from the Trash is never locked)
        if permanently { return (try? fm.removeItem(at: url(folder))) != nil }   // checks only: test stories do not belong in your Trash
        return (try? fm.trashItem(at: url(folder), resultingItemURL: nil)) != nil
    }
    /// One story kept directly in the library folder (the layout before there were several): move it into a folder of its own. Returns that folder's name.
    func migrateLegacy() -> String? {
        guard Store.hasData(root) else { return nil }
        let title = ((((try? Data(contentsOf: root.appendingPathComponent("data.json"))).flatMap { try? JSONSerialization.jsonObject(with: $0) }) as? [String: Any])?["meta"] as? [String: Any])?["title"] as? String ?? ""
        let folder = uniqueFolder(title.isEmpty ? "story" : title)
        do {
            try fm.createDirectory(at: url(folder), withIntermediateDirectories: false)
            for name in ["data.json", "backups", "images"] {
                let src = root.appendingPathComponent(name)
                if fm.fileExists(atPath: src.path) { try fm.moveItem(at: src, to: url(folder).appendingPathComponent(name)) }
            }
            Store.dropOldCopies(root)   // the old automatic read-only copy is not carried over
            return folder
        } catch { return nil }
    }
}

// MARK: - several library folders at once
/// The folders the author keeps stories in. The first one is "the" library (id ""): its stories are referred to by their plain folder name, as
/// before there were several. A story in any other is "<id>/<folder>". The page names folders by id too ("main" stands for "").
struct RootSpec { var id: String; var path: String }

final class Libraries {
    var roots: [RootSpec]
    private var cache: [String: Library] = [:]
    init(_ roots: [RootSpec]) { self.roots = roots }
    static func split(_ ref: String) -> (id: String, folder: String) {
        if let i = ref.firstIndex(of: "/") { return (String(ref[..<i]), String(ref[ref.index(after: i)...])) }
        return ("", ref)
    }
    static func jsId(_ id: String) -> String { id.isEmpty ? "main" : id }
    static func fromJs(_ id: String) -> String { id == "main" ? "" : id }
    func ref(_ id: String, _ folder: String) -> String { id.isEmpty ? folder : "\(id)/\(folder)" }
    func lib(_ id: String) -> Library? {
        guard let r = roots.first(where: { $0.id == id }) else { return nil }
        if let l = cache[id], l.root.path == r.path { return l }
        let l = Library(root: URL(fileURLWithPath: r.path, isDirectory: true)); cache[id] = l; return l
    }
    var first: Library { lib(roots[0].id)! }
    func resolve(_ ref: String) -> (lib: Library, id: String, folder: String)? {
        let p = Libraries.split(ref)
        guard let l = lib(p.id), l.isStory(p.folder) else { return nil }
        return (l, p.id, p.folder)
    }
    /// A short name for each folder, told apart when two are called the same.
    func names() -> [String: String] {
        var seen: [String: Int] = [:], out: [String: String] = [:]
        for r in roots {
            let n = URL(fileURLWithPath: r.path).lastPathComponent; seen[n, default: 0] += 1
            out[r.id] = seen[n]! > 1 ? "\(n) (\(seen[n]!))" : n
        }
        return out
    }
    func exists(_ r: RootSpec) -> Bool { var d: ObjCBool = false; return FileManager.default.fileExists(atPath: r.path, isDirectory: &d) && d.boolValue }
    func list() -> [StoryInfo] {
        let nm = names(); var all: [StoryInfo] = []
        for r in roots where exists(r) {
            guard let l = lib(r.id) else { continue }
            for var i in l.list() { i.ref = ref(r.id, i.folder); i.rootId = r.id; i.rootName = nm[r.id] ?? ""; all.append(i) }
        }
        return all.sorted { $0.modified > $1.modified }
    }
    func contains(path: String) -> Bool { roots.contains { URL(fileURLWithPath: $0.path).standardizedFileURL == URL(fileURLWithPath: path).standardizedFileURL } }
    func json() -> String {
        let a = roots.map { ["id": $0.id, "path": $0.path] }
        return (try? JSONSerialization.data(withJSONObject: a)).flatMap { String(data: $0, encoding: .utf8) } ?? "[]"
    }
    static func parse(_ s: String) -> [RootSpec] {
        guard let a = (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? [[String: String]] else { return [] }
        return a.compactMap { d in d["path"].map { RootSpec(id: d["id"] ?? "", path: $0) } }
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
        guard name.range(of: Rules.imageName, options: .regularExpression) != nil else { task.didFailWithError(URLError(.badURL)); return }
        let file = base.appendingPathComponent("images", isDirectory: true).appendingPathComponent(name)
        guard let data = Store.readNoLink(file) else { task.didFailWithError(URLError(.fileDoesNotExist)); return }   // (never through a shortcut: review 2026-12-09 #21)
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

final class AppController: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    var leaveOK = false   // the person already chose (Save or Don't Save) while closing the window: quitting does not ask again
    let opts: Options
    var window: NSWindow!
    var web: WKWebView!
    var store: Store?
    var libs: Libraries!
    var currentRef: String?       // the open story's reference (nil when a single story folder was opened directly by a check)
    var openFoldersNext = false   // show the folders dialog when the stories screen next appears
    var template = ""
    var homeTemplate = ""
    enum Screen { case home, story }
    var screen: Screen = .home
    var waitingToQuit = false
    var saveWait = 0   // which wait for a save is the current one (a timer left from an earlier wait does nothing)
    var afterSave: (() -> Void)?     // something to do once the open story's last change is written (restoring a version)
    var scriptIndex = 0
    var navigated = false        // checks: the page was replaced (a story was opened, or the library shown)
    var focusItem: NSMenuItem?   // View ▸ Focus Chart: ticked while the panels are hidden
    var autosaveItems: [NSMenuItem] = []   // File ▸ Autosave ▸ Off / Every 2, 5, 10 Minutes: the choice is ticked (one choice for every story, kept between launches)
    static func autosaveMinutes() -> Int {   // the choice kept between launches (an older on/off choice is 5 minutes)
        let d = UserDefaults.standard
        if d.object(forKey: "autosaveMinutes") != nil { let n = d.integer(forKey: "autosaveMinutes"); return [0, 2, 5, 10].contains(n) ? n : 0 }
        return d.bool(forKey: "autosave") ? 5 : 0
    }
    func showAutosave(_ n: Int) { for i in autosaveItems { i.state = i.tag == n ? .on : .off } }
    var testStarted = false

    init(opts: Options) { self.opts = opts }

    // ----- launch
    func applicationDidFinishLaunching(_ n: Notification) {
        guard let url = Bundle.main.url(forResource: "template", withExtension: "html"), let t = try? String(contentsOf: url, encoding: .utf8),
              let hurl = Bundle.main.url(forResource: "home", withExtension: "html"), let ht = try? String(contentsOf: hurl, encoding: .utf8) else {
            fatal("The app is missing one of its pages (template.html, home.html). Rebuild it with mac-app/src/build.py."); return
        }
        template = t; homeTemplate = ht
        if let d = opts.dataDir {   // checks: open one story folder directly
            let u = URL(fileURLWithPath: d, isDirectory: true), s = Store.locate(u) ?? u
            store = Store(dir: s); libs = Libraries([RootSpec(id: "", path: s.deletingLastPathComponent().path)]); screen = .story
        } else {
            guard let roots = loadRoots() else { NSApp.terminate(nil); return }
            libs = Libraries(roots)
            if libs.roots[0].id.isEmpty, let moved = libs.first.migrateLegacy(), !opts.ephemeral, let old = UserDefaults.standard.string(forKey: "prefs"), UserDefaults.standard.string(forKey: "prefs:\(moved)") == nil {
                UserDefaults.standard.set(old, forKey: "prefs:\(moved)"); UserDefaults.standard.set(moved, forKey: "lastStory")   // the settings of the one story there was
            }
            screen = .home
        }
        if !opts.testMode { buildMenu() }
        buildWindow()
        if screen == .home { loadHome() } else { loadPage() }
        if !opts.ephemeral { NSApp.activate(ignoringOtherApps: true) }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    /// Closing the window (⌘W or its close button) with unsaved changes asks Save / Don't Save / Cancel first.
    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if opts.testMode || leaveOK || web == nil || screen != .story { return true }
        web.evaluateJavaScript("window.__tlDirty ? window.__tlDirty() : false") { [weak self] r, _ in
            guard let self = self else { return }
            let close = { self.leaveOK = true; self.window.performClose(nil) }
            if (r as? Bool) != true { self.whenSaveIdle(close); return }
            switch self.askToSave() {
            case .alertFirstButtonReturn: self.saveThen(close)
            case .alertSecondButtonReturn: self.whenSaveIdle(close)
            default: break
            }
        }
        return false
    }
    func applicationWillTerminate(_ notification: Notification) { store?.leavePresence(); if opts.smoke { print("quit: clean") } }

    func fatal(_ message: String) {
        if opts.testMode { print("FATAL: \(message)"); exit(3) }
        let a = NSAlert(); a.alertStyle = .critical; a.messageText = appTitle; a.informativeText = message; a.runModal(); NSApp.terminate(nil)
    }

    /// Where the stories are. Everything is found relative to the app, so a copied folder is a separate library:
    ///   1. a folder you picked yourself with "Choose Stories Folder…", but only for this very copy of the app;
    ///   2. otherwise the user-data folder next to the app (created if it is missing; you are asked to pick a folder if that is not writable).
    func resolveLibraryRoot() -> URL? {
        let fm = FileManager.default
        if let l = opts.library { let u = URL(fileURLWithPath: l, isDirectory: true); try? fm.createDirectory(at: u, withIntermediateDirectories: true); return u }
        let defaults = UserDefaults.standard
        var isDir: ObjCBool = false
        if !opts.ephemeral, defaults.string(forKey: "dataDirApp") == Bundle.main.bundlePath, let saved = defaults.string(forKey: "dataDir"), fm.fileExists(atPath: saved, isDirectory: &isDir), isDir.boolValue { return URL(fileURLWithPath: saved, isDirectory: true) }
        let root = Bundle.main.bundleURL.deletingLastPathComponent().appendingPathComponent("user-data", isDirectory: true)
        if (try? fm.createDirectory(at: root, withIntermediateDirectories: true)) != nil { return root }
        return chooseFolder()
    }

    /// Every folder that holds stories: the ones saved by "Add or Remove Stories Folder…" (for this copy of the app), else just the first one found as above.
    func loadRoots() -> [RootSpec]? {
        if let l = opts.library {
            let u = URL(fileURLWithPath: l, isDirectory: true); try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
            return [RootSpec(id: "", path: u.path)] + opts.extraLibraries.enumerated().map { RootSpec(id: "x\($0.offset + 1)", path: $0.element) }
        }
        let d = UserDefaults.standard
        if !opts.ephemeral, d.string(forKey: "libraryRootsApp") == Bundle.main.bundlePath, let j = d.string(forKey: "libraryRoots") {
            let saved = Libraries.parse(j); if !saved.isEmpty { return saved }
        }
        guard let u = resolveLibraryRoot() else { return nil }
        return [RootSpec(id: "", path: u.path)]
    }
    func saveRoots() {
        guard !opts.ephemeral else { return }
        UserDefaults.standard.set(libs.json(), forKey: "libraryRoots"); UserDefaults.standard.set(Bundle.main.bundlePath, forKey: "libraryRootsApp")
    }
    func pickFolder() -> URL? {   // a folder to add: nothing is remembered until it is added
        let p = NSOpenPanel()
        p.canChooseFiles = false; p.canChooseDirectories = true; p.allowsMultipleSelection = false; p.canCreateDirectories = true
        p.message = "Choose a folder that holds your stories (each story is a folder inside it). An empty folder is fine."
        p.prompt = "Add this folder"
        return p.runModal() == .OK ? p.url : nil
    }

    func chooseFolder() -> URL? {
        let p = NSOpenPanel()
        p.canChooseFiles = false; p.canChooseDirectories = true; p.allowsMultipleSelection = false; p.canCreateDirectories = true
        p.message = "Choose the folder that holds your stories (each story is a folder inside it)."
        p.prompt = "Use this folder"
        guard p.runModal() == .OK, let u = p.url else { return nil }
        if !opts.ephemeral { UserDefaults.standard.set(u.path, forKey: "dataDir"); UserDefaults.standard.set(Bundle.main.bundlePath, forKey: "dataDirApp") }
        return u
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
        if #available(macOS 13.3, *) { web.isInspectable = opts.testMode || ProcessInfo.processInfo.environment["SCRIPTORIUM_INSPECT"] == "1" }   // Safari's Web Inspector only for checks, or when asked for (SCRIPTORIUM_INSPECT=1)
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
            window.delegate = self   // closing the window with unsaved changes asks first
            window.contentView = web
            if !opts.smoke {
                if !window.setFrameUsingName("TimelineWindow") { window.center() }
                window.setFrameAutosaveName("TimelineWindow")
            }
            window.makeKeyAndOrderFront(nil)
        }
    }

    func loadPage() {
        guard let store = store else { loadHome(); return }
        navigated = true
        do {
            let json = try store.read()
            guard (try? JSONSerialization.jsonObject(with: Data(json.utf8))) != nil else { throw StoreError.notATimeline }
            let uc = web.configuration.userContentController
            uc.removeAllUserScripts()
            var prefs = "{}"
            if !opts.ephemeral, let s = UserDefaults.standard.string(forKey: "prefs:\(currentRef ?? store.dir.lastPathComponent)"), let o = try? JSONSerialization.jsonObject(with: Data(s.utf8)) as? [String: Any],
               let d = try? JSONSerialization.data(withJSONObject: o), let str = String(data: d, encoding: .utf8) { prefs = str }
            uc.addUserScript(WKUserScript(source: "window.__TL_PREFS = \(prefs);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
            if opts.testMode { uc.addUserScript(WKUserScript(source: "window.__TL_TEST = true;", injectionTime: .atDocumentStart, forMainFrameOnly: true)) }   // (the page's test hooks exist only then)
            uc.addUserScript(WKUserScript(source: "window.__TL_AUTOSAVE = \(opts.ephemeral ? 0 : Self.autosaveMinutes());", injectionTime: .atDocumentStart, forMainFrameOnly: true))   // File ▸ Autosave, chosen once for every story (minutes; 0 = off)
            uc.addUserScript(WKUserScript(source: "window.__TL_WRITER = \(jsLit(opts.testMode ? "Tester" : NSFullUserName()));", injectionTime: .atDocumentStart, forMainFrameOnly: true))   // saved with each change, so people sharing a story see who changed what
            screen = .story
            web.loadHTMLString(render(template: template, json: json), baseURL: nil)
        } catch {
            fatal("The story could not be opened.\n\n\(error.localizedDescription)\n\nFolder: \(store.dir.path)")
        }
    }

    /// The first screen: every story as a card, to open or to start a new one.
    func loadHome() {
        navigated = true; screen = .home; store?.leavePresence(); store = nil; currentRef = nil
        let stories = libs.list(), nm = libs.names(), many = libs.roots.count > 1
        var theme = ""
        if let last = UserDefaults.standard.string(forKey: "lastStory"), let s = UserDefaults.standard.string(forKey: "prefs:\(last)"),
           let o = (try? JSONSerialization.jsonObject(with: Data(s.utf8))) as? [String: Any], let th = o["theme"] as? String { theme = th }
        let folders: [[String: Any]] = libs.roots.map { ["id": Libraries.jsId($0.id), "name": nm[$0.id] ?? "", "path": $0.path, "perm": libs.exists($0) ? "granted" : "missing", "kind": "folder"] }
        let payload: [String: Any] = ["name": appTitle, "root": many ? (nm.values.sorted().joined(separator: ", ")) : libs.first.root.path, "theme": theme, "folders": folders, "openFolders": openFoldersNext,
            "stories": stories.map { ["folder": $0.ref, "root": Libraries.jsId($0.rootId), "rootName": $0.rootName, "title": $0.title, "chapters": $0.chapters, "modified": $0.modified.timeIntervalSince1970 * 1000] as [String: Any] }]
        openFoldersNext = false
        let json = (try? JSONSerialization.data(withJSONObject: payload)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
        let uc = web.configuration.userContentController
        uc.removeAllUserScripts()
        uc.addUserScript(WKUserScript(source: "window.__LIB = \(json);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        window.title = appTitle; focusItem?.state = .off
        web.loadHTMLString(homeTemplate, baseURL: nil)
    }

    func openStory(_ ref: String) {
        guard let r = libs.resolve(ref) else { return }
        store?.leavePresence(); store = Store(dir: r.lib.url(r.folder)); currentRef = ref
        if !opts.ephemeral { UserDefaults.standard.set(ref, forKey: "lastStory") }
        loadPage()
    }

    /// Writes the open story's unsaved changes (the person chose Save) and runs `then` once they are on disk (at once when there is nothing unsaved).
    func saveThen(_ then: @escaping () -> Void) {
        guard screen == .story, web != nil else { then(); return }
        if afterSave != nil { NSSound.beep(); return }   // already waiting on a save to leave: the first request stands
        afterSave = then   // waiting before the page is asked, so however its answers arrive, none is missed
        flushPage()
    }
    /// Asks the page to save what is not saved yet, for what waits on it (afterSave, or waitingToQuit; set first). Nothing unsaved: it goes on at once.
    /// A save started: the wait is armed, and the page says how the save ended ("call" end, or "saveEnded" when it did not go through).
    func flushPage() {
        web.evaluateJavaScript("window.__tlFlush ? window.__tlFlush() : 'clean'") { [weak self] result, _ in
            guard let self = self, self.waitingToQuit || self.afterSave != nil else { return }   // (already answered: a failure was asked about)
            if (result as? String) == "flushed" { self.armSaveWait() } else { self.endSaveWait(go: true) }
        }
    }

    /// While the app waits for the page's save (quitting, closing, going back to the stories, reloading, restoring): every 20 seconds it asks whether to keep
    /// waiting. It never goes on by itself, so changes that are not written yet are never lost without a word.
    func armSaveWait() {
        saveWait += 1; let n = saveWait
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) { [weak self] in
            guard let self = self, n == self.saveWait, self.waitingToQuit || self.afterSave != nil else { return }
            if self.opts.testMode { self.endSaveWait(go: true); return }   // checks run with no one to ask
            let quitting = self.waitingToQuit
            let a = NSAlert(); a.alertStyle = .warning; a.messageText = "Your story is still being saved."
            a.informativeText = "Saving is taking longer than usual (a slow or busy folder, or someone else saving the same story). If you \(quitting ? "quit" : "leave") now, changes that are not written yet are lost."
            a.addButton(withTitle: "Keep Waiting"); a.addButton(withTitle: quitting ? "Quit Anyway" : "Leave Anyway")
            let r = a.runModal()
            guard n == self.saveWait, self.waitingToQuit || self.afterSave != nil else { return }   // the save ended while the question was open
            if r == .alertSecondButtonReturn { self.endSaveWait(go: true) } else { self.armSaveWait() }
        }
    }
    /// The wait for a save is over: go on (quit, or run what was waiting) or stay.
    func endSaveWait(go: Bool) {
        saveWait += 1
        if waitingToQuit { waitingToQuit = false; NSApp.reply(toApplicationShouldTerminate: go) }
        if let cb = afterSave { afterSave = nil; if go { cb() } }
    }
    /// The page's save did not go through (an error, a change by someone else to merge first, someone else still saving): ask before anything unsaved is left behind.
    func saveDidFail(_ msg: String, merging: Bool) {
        guard waitingToQuit || afterSave != nil else { return }
        if opts.testMode { web.evaluateJavaScript("window.__tlSaveFailHeard = true; window.__tlSaveFailCount = (window.__tlSaveFailCount || 0) + 1", completionHandler: nil); endSaveWait(go: false); return }   // (checks look for this: no one is there to ask)
        let quitting = waitingToQuit, waiting = afterSave, why = msg.hasSuffix(".") ? String(msg.dropLast()) : msg
        waitingToQuit = false; afterSave = nil; saveWait += 1   // answered now: the same failure reported twice (its message and the page's answer) asks once
        let a = NSAlert(); a.alertStyle = .warning
        a.messageText = merging ? "Someone else changed the same part of the story." : "Your changes could not be saved."
        a.informativeText = (why.prefix(1).uppercased() + why.dropFirst()) + ".\n\nIf you \(quitting ? "quit" : "leave") anyway, your unsaved changes are lost."
        a.addButton(withTitle: quitting ? "Cancel" : "Stay"); a.addButton(withTitle: quitting ? "Quit Anyway" : "Leave Without Saving")
        let go = a.runModal() == .alertSecondButtonReturn
        if quitting { NSApp.reply(toApplicationShouldTerminate: go) }
        if go, let cb = waiting { cb() }
    }

    /// Nothing is saved on its own: before the open story is left (back to the stories, reload, restoring a version) a person with unsaved changes is asked
    /// whether to save them, throw them away, or stay. `go` runs when they may leave; `cancel` when they chose to stay.
    /// Goes on once no save is writing files (review 2026-12-09 mac/web #4: "Don't Save", or nothing left to save, while an autosave was half way through its
    /// files cut it in half). Checks every tenth of a second, for 30 seconds at most.
    func whenSaveIdle(_ go: @escaping () -> Void, tries: Int = 0) {
        guard screen == .story, web != nil else { go(); return }
        web.evaluateJavaScript("window.__tlSaving ? window.__tlSaving() : false") { [weak self] r, _ in
            guard let self = self else { return }
            if (r as? Bool) == true && tries < 300 { DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.whenSaveIdle(go, tries: tries + 1) }; return }
            go()
        }
    }
    var testAnswer: String?   // checks only: the answer to the next "save the changes?" question ("dontSave")
    func whenSettled(_ go: @escaping () -> Void, cancel: @escaping () -> Void = {}) {
        guard screen == .story, web != nil else { go(); return }
        web.evaluateJavaScript("window.__tlDirty ? window.__tlDirty() : false") { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true { self.whenSaveIdle(go); return }
            if self.opts.testMode { if self.testAnswer == "dontSave" { self.testAnswer = nil; self.whenSaveIdle(go); return }; self.saveThen(go); return }   // checks run with no one to ask: leaving saves (unless a check answers "Don't Save")
            switch self.askToSave() {
            case .alertFirstButtonReturn: self.saveThen(go)
            case .alertSecondButtonReturn: self.whenSaveIdle(go)
            default: cancel()
            }
        }
    }
    func askToSave() -> NSApplication.ModalResponse {
        let t = window.title.components(separatedBy: " · ").first ?? ""
        let a = NSAlert(); a.alertStyle = .warning
        a.messageText = t.isEmpty ? "Save the changes to this story?" : "Save the changes to “\(t)”?"
        a.informativeText = "Your story has changes that have not been saved. If you don't save them, they are lost."
        a.addButton(withTitle: "Save"); a.addButton(withTitle: "Don't Save"); a.addButton(withTitle: "Cancel")
        return a.runModal()
    }

    // ----- restoring an earlier version of the open story (File menu only)
    struct BackupInfo { var url: URL; var date: Date; var chapters: Int; var characters: Int; var words: Int }
    func listBackups(_ store: Store) -> [BackupInfo] {
        let names = ((try? FileManager.default.contentsOfDirectory(atPath: store.backupsURL.path)) ?? []).filter { $0.hasPrefix("data-") }
        var out: [BackupInfo] = []
        for n in names {
            let u = store.backupsURL.appendingPathComponent(n)
            if Store.holdsLink(u) { continue }   // a backup that is (or holds) a shortcut is never offered (review 2026-12-09 mac/web #3)
            var isDir: ObjCBool = false
            if FileManager.default.fileExists(atPath: u.path, isDirectory: &isDir), isDir.boolValue {   // a folder copy of a story kept in pieces
                func j(_ rel: String) -> [String: Any] { Store.readNoLink(u.appendingPathComponent(rel)).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:] }
                guard FileManager.default.fileExists(atPath: u.appendingPathComponent("data.json").path) else { continue }
                var words = 0
                for f in ((try? FileManager.default.contentsOfDirectory(atPath: u.appendingPathComponent("entries").path)) ?? []) where f.hasSuffix(".json") {
                    for (_, l) in (j("entries/\(f)")["scenes"] as? [String: Any]) ?? [:] { for sc in (l as? [[String: Any]]) ?? [] { words += (sc["words"] as? Int) ?? 0 } }
                }
                let date = (try? u.appendingPathComponent("data.json").resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date.distantPast
                out.append(BackupInfo(url: u, date: date, chapters: (j("index/chapters.json")["moments"] as? [Any])?.count ?? 0, characters: (j("index/cast.json")["entities"] as? [Any])?.count ?? 0, words: words))
                continue
            }
            guard n.hasSuffix(".json") else { continue }
            guard let d = Store.readNoLink(u), let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any], ((o["version"] as? Int) ?? 0) >= 3,
                  let moments = o["moments"] as? [Any], let ents = o["entities"] as? [Any], o["places"] is [Any], o["weapons"] is [Any] else { continue }   // old formats the app cannot open are left out
            let date = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate ?? Date.distantPast
            out.append(BackupInfo(url: u, date: date, chapters: moments.count, characters: ents.count, words: Library.counts(o).words))
        }
        return out.sorted { $0.date > $1.date }
    }
    @objc func menuRestore() {
        guard screen == .story, let store = store else { return }
        let list = listBackups(store)
        if list.isEmpty {
            let a = NSAlert(); a.messageText = "There are no earlier versions yet."; a.informativeText = "The app keeps a copy of the story when the first save of each visit begins (the newest 60), and before a restore."; a.runModal(); return
        }
        let name = ((try? JSONSerialization.jsonObject(with: Data(contentsOf: store.dataURL))) as? [String: Any]).flatMap { ($0["meta"] as? [String: Any])?["title"] as? String } ?? ""
        let a = NSAlert(); a.messageText = "Restore a previous version of “\(name.isEmpty ? "this story" : name)”"
        a.informativeText = "Pick a version. The one you have now is kept in the backups first, so you can come back to it from here."
        let f = DateFormatter(); f.dateStyle = .medium; f.timeStyle = .medium
        let pop = NSPopUpButton(frame: NSRect(x: 0, y: 0, width: 470, height: 26), pullsDown: false)
        for b in list { pop.addItem(withTitle: "\(f.string(from: b.date))  ·  \(b.chapters) chapters, \(b.characters) characters, \(b.words) words") }
        a.accessoryView = pop; a.addButton(withTitle: "Restore"); a.addButton(withTitle: "Cancel")
        guard a.runModal() == .alertFirstButtonReturn, pop.indexOfSelectedItem >= 0 else { return }
        restore(list[pop.indexOfSelectedItem].url)
    }
    /// Puts a backup in place of data.json (the current version is kept first as ...-before-restore.json) and reloads the story.
    func restore(_ backup: URL) {
        whenSettled { [weak self] in
            self?.restoreNow(backup)
        }
    }
    func restoreNow(_ backup: URL) {
        do {
            guard let store = self.store, backup.deletingLastPathComponent().standardizedFileURL == store.backupsURL.standardizedFileURL else { return }   // only the story's own backups
            let fm = FileManager.default
            do {
                // the save turn is taken for the whole restore, so no save (another window, a browser, a co-writer) lands half way through it
                let (lock, busy) = store.takeLock("Restore")
                guard let token = lock else { throw StoreError.busy((busy?["by"] as? String) ?? "") }
                defer { store.dropLock(token) }
                if Store.holdsLink(backup) || Store.isLink(store.backupsURL) { throw StoreError.linked }   // never through a shortcut: it could point at any story on this Mac (review 2026-12-09 mac/web #3)
                try fm.createDirectory(at: store.backupsURL, withIntermediateDirectories: true)
                if store.layout() == 4 { guard store.snapshotBackup("-before-restore") != nil else { throw StoreError.noBackup } }   // what is there now is kept first (and if it cannot be, nothing is replaced): a folder copy (kept in pieces) or one whole-story file (older layouts)
                else if let now = store.wholeStoryText(), !now.isEmpty {
                    let t = timeName(), keep = uniqueURL { n in store.backupsURL.appendingPathComponent("data-\(t)-before-restore" + (n.map { "-\($0)" } ?? "") + ".json") }
                    try Data(now.utf8).write(to: keep, options: .atomic); store.trimBackups(folders: false)
                }
                var isDir: ObjCBool = false
                if fm.fileExists(atPath: backup.path, isDirectory: &isDir), isDir.boolValue {   // a folder copy: its files take the place of the story's
                    // all or nothing: the backup is first copied beside the story (a failure there changes nothing), then moved into place (renames, inside one folder)
                    let stage = store.dir.appendingPathComponent(".restoring", isDirectory: true)
                    try? fm.removeItem(at: stage)
                    do { try fm.copyItem(at: backup, to: stage) } catch { try? fm.removeItem(at: stage); throw error }
                    if Store.holdsLink(stage) { try? fm.removeItem(at: stage); throw StoreError.linked }   // (one made between the check and the copy)
                    guard fm.fileExists(atPath: stage.appendingPathComponent("data.json").path) else { try? fm.removeItem(at: stage); throw StoreError.notATimeline }
                    let before = store.pieceBytes()
                    // the story's own files are moved aside (renames), the backup's moved in, and only then is what was aside removed: if any step fails, everything
                    // that came in goes and what was aside is put back, so the story is never half one and half the other (review 2026-12-09 mac/web #24)
                    let aside = store.dir.appendingPathComponent(".restoring-old", isDirectory: true)
                    try? fm.removeItem(at: aside); try fm.createDirectory(at: aside, withIntermediateDirectories: false)
                    var went: [String] = [], came: [String] = []
                    do {
                        for n in ["data.json"] + Array(Set(Store.oldPieceDirs + Store.pieceDirs)).sorted() where fm.fileExists(atPath: store.dir.appendingPathComponent(n).path) {
                            try fm.moveItem(at: store.dir.appendingPathComponent(n), to: aside.appendingPathComponent(n)); went.append(n)
                        }
                        for item in ((try? fm.contentsOfDirectory(atPath: stage.path)) ?? []) {
                            try fm.moveItem(at: stage.appendingPathComponent(item), to: store.dir.appendingPathComponent(item)); came.append(item)
                        }
                    } catch {
                        for n in came { try? fm.removeItem(at: store.dir.appendingPathComponent(n)) }
                        for n in went { try? fm.moveItem(at: aside.appendingPathComponent(n), to: store.dir.appendingPathComponent(n)) }
                        try? fm.removeItem(at: aside); try? fm.removeItem(at: stage)
                        throw error
                    }
                    try? fm.removeItem(at: aside); try? fm.removeItem(at: stage)
                    store.recordRestore(before: before)
                    let title = Card.title((try? Data(contentsOf: store.dataURL)).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:])
                    let chapters = ((try? Data(contentsOf: store.dir.appendingPathComponent("index/chapters.json"))).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }?["moments"] as? [Any])?.count ?? 0
                    store.updateCard(title: title, chapters: chapters)
                    self.loadPage(); return
                }
                // a backup that is a whole story in one file: it becomes data.json (the old layout) and the pieces are cleared; the next save writes the pieces again
                guard var o = (try? JSONSerialization.jsonObject(with: Data(contentsOf: backup))) as? [String: Any] else { throw StoreError.notATimeline }
                var meta = (o["meta"] as? [String: Any]) ?? [:]; meta["layout"] = nil; o["meta"] = meta
                let restored = try JSONSerialization.data(withJSONObject: o, options: [.sortedKeys])
                let before = store.pieceBytes()
                try restored.write(to: store.dataURL, options: .atomic)
                store.clearOldPieces()
                store.recordRestore(before: before)   // (the versions it replaced are not taken for lost saves at the next opening)
                store.updateCard(o)   // the restored version may have another title or number of chapters
                self.loadPage()
            } catch {
                if !self.opts.testMode { let a = NSAlert(); a.alertStyle = .warning; a.messageText = "That version could not be restored."; a.informativeText = friendly(error); a.runModal() }
            }
        }
    }

    /// Menu items that only make sense inside a story are greyed out on the stories screen.
    func validateMenuItem(_ item: NSMenuItem) -> Bool {
        guard screen == .home, let a = item.action else { return true }
        let storyOnly: [Selector] = [#selector(menuSave), #selector(menuReview), #selector(menuAutosave(_:)), #selector(menuSuggestions), #selector(menuExport), #selector(menuExportView), #selector(menuBible), #selector(menuWriting), #selector(menuCompileRead), #selector(menuCompileChrono), #selector(menuBoard), #selector(menuSearch), #selector(menuImport), #selector(menuEdit), #selector(menuTable), #selector(menuRename), #selector(menuRestore), #selector(menuUndo), #selector(menuRedo), #selector(menuFocus), #selector(menuBlackout), #selector(menuHide), #selector(zoomIn), #selector(zoomOut), #selector(zoomReset)]
        return !storyOnly.contains(a)
    }

    /// Back to the stories (asking first when the open story has unsaved changes).
    func goHome() {
        guard screen == .story, web != nil else { return }
        whenSettled { [weak self] in self?.loadHome() }
    }

    /// A change on the stories screen that did nothing: says so, and why (someone saving it, a shortcut in its folder). The checks read it as a NOTE line.
    func homeProblem(_ what: String, _ why: String?) {
        if opts.testMode {   // checks: written to the file the runner names (never a passed check: review 2026-12-09 mac/web #42); a test that expects it reads and removes it
            if let f = ProcessInfo.processInfo.environment["SCRIPTORIUM_PROBLEMS"], let d = (what + " " + (why ?? "") + "\n").data(using: .utf8) {
                if let h = FileHandle(forWritingAtPath: f) { h.seekToEndOfFile(); h.write(d); h.closeFile() } else { try? d.write(to: URL(fileURLWithPath: f)) }
            }
            return
        }
        let a = NSAlert(); a.alertStyle = .warning; a.messageText = what; if let w = why { a.informativeText = w }; a.runModal()
    }
    func homeMessage(_ type: String, _ body: [String: Any]) {
        let folder = (body["folder"] as? String) ?? ""
        switch type {
        case "open": openStory(folder)
        case "new":
            let title = ((body["title"] as? String) ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let demo = (body["demo"] as? Bool) == true ? Bundle.main.url(forResource: "demo-story", withExtension: "json").flatMap { try? Data(contentsOf: $0) } : nil
            let want = Libraries.fromJs((body["root"] as? String) ?? "main"), rid = libs.roots.contains(where: { $0.id == want }) ? want : libs.roots[0].id, target = libs.lib(rid) ?? libs.first
            if let f = target.create(title: title.isEmpty ? "Untitled story" : String(title.prefix(120)), demo: demo) { openStory(libs.ref(rid, f)) }
            else { let a = NSAlert(); a.alertStyle = .warning; a.messageText = "The story could not be created."; a.informativeText = "Check that the folder \(target.root.path) can be written to."; if !opts.testMode { a.runModal() }; loadHome() }
        case "rename":
            if let r = libs.resolve(folder), !r.lib.rename(r.folder, to: (body["title"] as? String) ?? "") { homeProblem("The story could not be renamed.", r.lib.lastError) }
            loadHome()
        case "duplicate":
            if let r = libs.resolve(folder), r.lib.duplicate(r.folder) == nil { homeProblem("The story could not be copied.", r.lib.lastError) }
            loadHome()
        case "delete":
            guard let r = libs.resolve(folder) else { return }
            let name = r.lib.title(of: r.folder)
            var go = true
            if !opts.testMode {
                let a = NSAlert(); a.alertStyle = .warning; a.messageText = "Move “\(name)” to the Trash?"
                a.informativeText = "The story, its backups and its pictures go to the Trash. You can put them back from there."
                a.addButton(withTitle: "Move to Trash"); a.addButton(withTitle: "Cancel"); go = a.runModal() == .alertFirstButtonReturn
            }
            if go && !r.lib.trash(r.folder, permanently: opts.testMode) { homeProblem("The story could not be moved to the Trash.", r.lib.lastError) }
            loadHome()
        case "reveal": NSWorkspace.shared.open(libs.first.root)
        case "chooseLibrary": menuChooseFolder()
        case "addFolder":   // a checks script can name the folder; otherwise the author picks one
            guard let u = (opts.testMode ? (body["path"] as? String).map({ URL(fileURLWithPath: $0, isDirectory: true) }) : nil) ?? pickFolder() else { return }   // only a checks script may name the folder; the page itself never picks one
            if Store.hasData(u) {
                if !opts.testMode { let a = NSAlert(); a.alertStyle = .warning; a.messageText = "That folder is one story."; a.informativeText = "Choose the folder that contains your story folders instead (for example this app\u{2019}s user-data folder), or an empty folder."; a.runModal() }
            } else if !libs.contains(path: u.path) {
                try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
                var id = ""; repeat { id = String((0..<8).map { _ in "0123456789abcdef".randomElement()! }) } while libs.roots.contains { $0.id == id }
                libs.roots.append(RootSpec(id: id, path: u.path)); saveRoots()
            }
            openFoldersNext = true; loadHome()
        case "removeFolder":   // only forgets it: nothing inside the folder is touched
            let id = Libraries.fromJs((body["id"] as? String) ?? "")
            guard libs.roots.count > 1, let r = libs.roots.first(where: { $0.id == id }) else { openFoldersNext = true; loadHome(); return }
            var go = true
            if !opts.testMode {
                let a = NSAlert(); a.alertStyle = .warning; a.messageText = "Stop using \u{201C}\(libs.names()[id] ?? r.path)\u{201D}?"
                a.informativeText = "Its stories disappear from this list. Nothing inside the folder is deleted, and you can add it again any time."
                a.addButton(withTitle: "Stop Using It"); a.addButton(withTitle: "Cancel"); go = a.runModal() == .alertFirstButtonReturn
            }
            if go { libs.roots.removeAll { $0.id == id }; saveRoots() }
            openFoldersNext = true; loadHome()
        case "revealFolder":
            let id = Libraries.fromJs((body["id"] as? String) ?? "")
            if let r = libs.roots.first(where: { $0.id == id }) { NSWorkspace.shared.open(URL(fileURLWithPath: r.path)) }
        default: break
        }
    }

    // ----- messages from the page
    /// Saves what the page made (an export) where the author picks, in a Save panel that starts in `folder`. In test mode there is no panel: it goes to test-export-<name> in the story's folder.
    func saveWithPanel(_ text: String, name: String, types: [UTType], in folder: FileManager.SearchPathDirectory, failure: String) {
        if opts.testMode {
            if let store = store { try? Data(text.utf8).write(to: store.dir.appendingPathComponent("test-export-" + Store.safeName(name))) }
            return
        }
        let p = NSSavePanel()
        p.allowedContentTypes = types; p.nameFieldStringValue = name; p.canCreateDirectories = true
        p.directoryURL = FileManager.default.urls(for: folder, in: .userDomainMask).first
        p.beginSheetModal(for: window) { r in
            guard r == .OK, let u = p.url else { return }
            do { try Data(text.utf8).write(to: u, options: .atomic) } catch {
                let a = NSAlert(); a.alertStyle = .warning; a.messageText = failure; a.informativeText = friendly(error); a.runModal()
            }
        }
    }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let body = m.body as? [String: Any], let type = body["type"] as? String else { return }
        if ["open", "new", "rename", "duplicate", "delete", "reveal", "chooseLibrary", "addFolder", "removeFolder", "revealFolder"].contains(type) { if screen == .home { homeMessage(type, body) }; return }
        switch type {
        case "home": goHome()
        case "testNote":   // checks only: a script reports what it found before it leaves the page
            if opts.testMode, let text = body["text"] as? String { print("NOTE " + text) }
        case "call":   // one small request while the page saves, file by file
            guard let store = store, let token = body["token"] as? String, let op = body["op"] as? String, screen == .story else { return }
            let res = store.call(op, body)
            let js = (try? JSONSerialization.data(withJSONObject: res)).flatMap { String(data: $0, encoding: .utf8) } ?? "{}"
            web.evaluateJavaScript("window.__tlReply && window.__tlReply(\(jsLit(token)), \(js))")
            if op == "end", (res["ok"] as? Bool) == true, waitingToQuit || afterSave != nil {   // the save is complete: what was waiting on it goes ahead, once nothing is left unsaved
                flushPage()   // (changed again while saving: that is saved too)
            }
        case "saveEnded":   // the page's save stopped without going through
            if (body["ok"] as? Bool) != true { saveDidFail((body["msg"] as? String) ?? "", merging: (body["merging"] as? Bool) == true) }
        case "versions":   // the earlier versions of some pieces, for the History dialog
            guard let store = store, let token = body["token"] as? String, let paths = body["paths"] as? [String] else { return }
            let list = (try? JSONSerialization.data(withJSONObject: store.versions(paths))).flatMap { String(data: $0, encoding: .utf8) } ?? "[]"
            web.evaluateJavaScript("window.__tlVersions && window.__tlVersions(\(jsLit(token)), \(list))")
        case "version":
            guard let store = store, let token = body["token"] as? String, let p = body["path"] as? String, let name = body["name"] as? String else { return }
            web.evaluateJavaScript("window.__tlVersion && window.__tlVersion(\(jsLit(token)), \(store.version(p, name).map { jsLit($0) } ?? "null"))")
        case "answerNext":   // checks only: how the next "save the changes?" question is answered
            if opts.testMode { testAnswer = body["answer"] as? String }
        case "restoreTest":   // checks only
            guard opts.testMode, let store = store, let f = body["file"] as? String, f.range(of: "^data-[A-Za-z0-9._-]+$", options: .regularExpression) != nil else { return }   // a whole-story file or a folder copy
            restore(store.backupsURL.appendingPathComponent(f))
        case "image":
            guard let store = store, let token = body["token"] as? String, let b64 = body["data"] as? String, let ext0 = body["ext"] as? String else { return }
            let ext = ext0.lowercased() == "jpeg" ? "jpg" : ext0.lowercased()
            func reply(_ ok: Bool, _ v: String) { web.evaluateJavaScript("window.__tlImage && window.__tlImage(\(jsLit(token)), \(ok ? "true" : "false"), \(jsLit(v)))") }
            guard ["png", "jpg", "gif", "webp"].contains(ext), b64.utf8.count <= 14_000_000, let data = Data(base64Encoded: b64) else { reply(false, "That picture could not be read."); return }
            if let l = store.links().first { reply(false, String(format: Store.linkRefused, l)); return }   // (nothing written through a shortcut: review 2026-12-09 #4)
            do {
                let imgs = store.dir.appendingPathComponent("images", isDirectory: true)
                try FileManager.default.createDirectory(at: imgs, withIntermediateDirectories: true)
                let name = "img-\(Int(Date().timeIntervalSince1970 * 1000))-\(String(Int.random(in: 4096...65535), radix: 16)).\(ext)"
                try data.write(to: imgs.appendingPathComponent(name), options: .atomic)
                reply(true, name)
            } catch { reply(false, friendly(error)) }
        case "export":
            guard let json = body["json"] as? String, let name = body["name"] as? String else { return }
            saveWithPanel(json, name: name, types: [.json], in: .downloadsDirectory, failure: "The copy could not be saved.")
        case "state":
            if let f = body["focus"] as? Bool { focusItem?.state = f ? .on : .off }
            if let n = body["autosave"] as? Int, [0, 2, 5, 10].contains(n) { showAutosave(n); if !opts.ephemeral { UserDefaults.standard.set(n, forKey: "autosaveMinutes") } }
            if screen == .story, let t = body["title"] as? String { window.title = t.isEmpty ? appTitle : "\(t) · \(appTitle)" }   // the name of the story is data; the window shows it
        case "exportView":   // a viewable application copy: the page with the story inside, read-only, saved wherever you choose
            guard let json = body["json"] as? String, let name = body["name"] as? String, json.utf8.count <= 40_000_000 else { return }
            let html = render(template: template, json: json)
            saveWithPanel(html, name: name, types: [.html], in: .documentDirectory, failure: "The viewable copy could not be saved.")
        case "exportText":   // the story bible / script: a Markdown or web-page file, saved wherever you choose
            guard let text = body["text"] as? String, let name = body["name"] as? String, let ext = body["ext"] as? String, ["md", "html"].contains(ext), text.utf8.count <= 40_000_000 else { return }
            saveWithPanel(text, name: name, types: [UTType(filenameExtension: ext) ?? .plainText], in: .documentDirectory, failure: "The file could not be saved.")
        case "prefs":
            if !opts.ephemeral, screen == .story, let f = currentRef ?? store?.dir.lastPathComponent, let j = body["json"] as? String { UserDefaults.standard.set(j, forKey: "prefs:\(f)") }
        case "snapshot":
            guard opts.testMode, let prefix = opts.snapshotPrefix, let name = body["name"] as? String else { return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { self.snapshot(to: "\(prefix)-\(name).png") { _ in self.web.evaluateJavaScript("window.__snapDone && window.__snapDone()") } }
        default: break
        }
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
            let check = screen == .home ? "document.querySelectorAll('.card:not(.new)').length + ' stories, app bridge: ' + (!!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tl))"
                                        : "document.querySelectorAll('svg .col').length + ' columns, app bridge: ' + (!!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.tl))"
            web.evaluateJavaScript(check) { r, _ in
                let menus = (NSApp.mainMenu?.items ?? []).map { item -> String in
                    let n = item.submenu?.items.filter { !$0.isSeparatorItem }.count ?? 0
                    return "\(item.submenu?.title ?? "?") (\(n))"
                }
                print("window: \"\(self.window.title)\" \(Int(self.window.frame.width))x\(Int(self.window.frame.height))")
                print("screen: \(self.screen == .home ? "stories" : "story")")
                print("page: \(r as? String ?? "?")")
                print("menus: \(menus.joined(separator: ", "))")
                print("data folder: \(self.store?.dir.path ?? self.libs.first.root.path)")
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { NSApp.terminate(nil) }
            }
            return
        }
        runNextTestScript()
    }

    /// Checks: --test-script a.js,b.js runs a.js on the first page and b.js on the next one (after a story was opened or the library shown).
    func runNextTestScript() {
        guard opts.testMode, let list = opts.testScript?.split(separator: ",").map(String.init), scriptIndex < list.count else { return }
        let path = list[scriptIndex]; scriptIndex += 1; navigated = false
        guard let src = try? String(contentsOfFile: path, encoding: .utf8) else { print("FATAL: cannot read the test script \(path)"); exit(3) }
        let more = scriptIndex < list.count
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
            self.web.callAsyncJavaScript(src, arguments: [:], in: nil, in: .page) { result in
                switch result {
                case .success(let v):
                    if JSONSerialization.isValidJSONObject(v), let d = try? JSONSerialization.data(withJSONObject: v, options: [.prettyPrinted, .sortedKeys]) { print(String(data: d, encoding: .utf8) ?? "") }
                    else { print(String(describing: result)) }
                    if more { return }                         // the next script runs when the next page (a story opened, the library shown) is ready
                    if let prefix = self.opts.snapshotPrefix { self.snapshot(to: "\(prefix)-final.png") { _ in exit(0) } } else { exit(0) }
                case .failure(let e):
                    if self.navigated || more {                  // the page was replaced under the script (it opened a story or went home)
                        if more { return }                         // carry on with the next script when that page is ready
                        if let prefix = self.opts.snapshotPrefix { self.snapshot(to: "\(prefix)-final.png") { _ in exit(0) } } else { exit(0) }
                        return
                    }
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

    // ----- quitting: with unsaved changes, ask first (nothing is saved on its own)
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if opts.testMode || web == nil || screen == .home || leaveOK { return .terminateNow }
        web.evaluateJavaScript("window.__tlDirty ? window.__tlDirty() : false") { [weak self] result, _ in
            guard let self = self else { return }
            if (result as? Bool) != true { self.whenSaveIdle { NSApp.reply(toApplicationShouldTerminate: true) }; return }
            switch self.askToSave() {
            case .alertFirstButtonReturn:
                self.waitingToQuit = true
                self.flushPage()
            case .alertSecondButtonReturn: self.whenSaveIdle { NSApp.reply(toApplicationShouldTerminate: true) }
            default: NSApp.reply(toApplicationShouldTerminate: false)
            }
        }
        return .terminateLater
    }

    // ----- menu commands
    func call(_ cmd: String) { web.evaluateJavaScript("window.__tlMenu && window.__tlMenu(\(jsLit(cmd)))") }
    @objc func menuSave() { call("save") }
    @objc func menuReview() { call("review") }
    @objc func menuAutosave(_ sender: NSMenuItem) { call("autosave:\(sender.tag)") }
    @objc func menuSuggestions() { call("suggestions") }
    @objc func menuExport() { call("export") }
    @objc func menuExportView() { call("exportview") }
    @objc func menuBible() { call("bible") }
    @objc func menuWriting() { call("writing") }
    @objc func menuCompileRead() { call("compile:read") }
    @objc func menuCompileChrono() { call("compile:chrono") }
    @objc func menuBoard() { call("board") }
    @objc func menuSearch() { call("search") }
    @objc func menuImport() { call("import") }
    @objc func menuEdit() { call("edit") }
    @objc func menuTable() { call("table") }
    @objc func showInFinder() { if screen == .story, let s = store { NSWorkspace.shared.activateFileViewerSelecting([s.dataURL]) } else { NSWorkspace.shared.open(libs.first.root) } }
    @objc func menuHome() { goHome() }
    @objc func menuRename() { call("rename") }
    @objc func menuChooseFolder() {   // the stories screen, with its "Add/remove folder" dialog open
        openFoldersNext = true
        if screen == .story { goHome() } else { loadHome() }
    }
    @objc func menuReload() {
        if screen == .home { loadHome(); return }
        whenSettled { [weak self] in self?.loadPage() }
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
        func group(_ menu: NSMenu, _ title: String, _ fill: (NSMenu) -> Void) {   // a submenu inside a menu (File ▸ Export ▸ …)
            let item = NSMenuItem(title: title, action: nil, keyEquivalent: ""); let m = NSMenu(title: title); fill(m); item.submenu = m; menu.addItem(item)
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
            add(m, "Save", #selector(menuSave), "s", [.command], target: self)
            add(m, "Review Unsaved Changes…", #selector(menuReview), "s", [.command, .option], target: self)
            group(m, "Autosave") { a in
                for (t, n) in [("Off", 0), ("Every 2 Minutes", 2), ("Every 5 Minutes", 5), ("Every 10 Minutes", 10)] {
                    add(a, t, #selector(menuAutosave(_:)), "", [], target: self); a.items.last?.tag = n
                }
                autosaveItems = a.items; showAutosave(Self.autosaveMinutes())
            }
            add(m, "Rename Story…", #selector(menuRename), "r", [.command, .option], target: self)
            add(m, "Restore a Previous Version…", #selector(menuRestore), "", [], target: self)
            m.addItem(.separator())
            group(m, "Export") { e in
                add(e, "Export a Copy…", #selector(menuExport), "e", [.command, .shift], target: self)
                add(e, "Export a Viewable Application Copy…", #selector(menuExportView), "", [], target: self)
                add(e, "Export Story Bible or Script…", #selector(menuBible), "e", [.command, .option], target: self)
            }
            group(m, "Import") { i in
                add(i, "Import a Copy…", #selector(menuImport), "i", [.command, .shift], target: self)
                add(i, "Import Agent Suggestions…", #selector(menuSuggestions), "", [], target: self)
            }
            group(m, "Compile") { c in
                add(c, "Compile to Manuscript (Reading Order)…", #selector(menuCompileRead), "", [], target: self)
                add(c, "Compile to Manuscript (Chronological Order)…", #selector(menuCompileChrono), "", [], target: self)
            }
            m.addItem(.separator())
            add(m, "Show Story in Finder", #selector(showInFinder), "o", [.command, .option], target: self)
            add(m, "Add or Remove Stories Folder…", #selector(menuChooseFolder), "", [], target: self)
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
            group(m, "Appearance") { a in
                add(a, "Match System", #selector(menuThemeSystem), "", [], target: self)
                add(a, "Light", #selector(menuThemeLight), "", [], target: self)
                add(a, "Dark", #selector(menuThemeDark), "", [], target: self)
            }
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
