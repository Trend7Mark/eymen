import SwiftUI
import LocalAuthentication
import WebKit

@main
struct EymenApp: App {
    var body: some Scene { WindowGroup { SetupView() } }
}

struct MainView: View {
    @StateObject private var portal: Portal
    init(home: URL) { _portal = StateObject(wrappedValue: Portal(home: home)) }
    @Environment(\.scenePhase) private var phase
    @AppStorage("deviceLock") private var protected = false
    @State private var unlocked = false
    @State private var summary = false
    @State private var checking = false
    private var locked: Bool { protected && !unlocked }

    var body: some View {
        ZStack {
            VStack(spacing: 0) {
                HStack {
                    Button { authenticate() } label: {
                        Image(systemName: protected ? "lock.fill" : "lock.open")
                            .frame(width: 44, height: 44)
                    }
                    .accessibilityLabel(protected ? "Cihaz kilidini kapat" : "Cihaz kilidini aç")
                    Text("Eymen Takip").font(.headline)
                    Spacer()
                    Button { summary = true } label: {
                        Label("Özet", systemImage: "chart.bar.fill").font(.subheadline.bold())
                    }.disabled(portal.loading || portal.failed)
                }.padding(.tr, 16).background(.thinMaterial)
                if portal.loading { ProgressView().progressViewStyle(.linear) }
                Browser(portal: portal)
                    .overlay {
                        if portal.failed {
                            ContentUnavailableView {
                                Label("Bağlantı kurulamadı", systemImage: "wifi.slash")
                            } description: {
                                Text("İnternet bağlantınızı kontrol edin.")
                            } actions: { Button("Tekrar dene") { portal.start() } }
                            .background(Color(uiColor: .systemBackground))
                        }
                    }
            }.disabled(locked || checking).accessibilityHidden(locked)
            if locked || phase != .active {
                Color(uiColor: .systemBackground).ignoresSafeArea()
                VStack(spacing: 18) {
                    Image(systemName: "lock.shield.fill").font(.system(size: 54)).foregroundStyle(.blue)
                    Text("Eymen Takip").font(.title2.bold())
                    if locked { Button("Kilidi aç") { authenticate() }.buttonStyle(.borderedProminent).disabled(checking) }
                }
            }
        }
        .sheet(isPresented: $summary) { SummaryView(portal: portal) }
        .onChange(of: phase) { _, state in
            if state == .background { unlocked = false; summary = false }
        }
        .alert("Eymen Takip", isPresented: Binding(get: { portal.notice != nil }, set: { if !$0 { portal.notice = nil } })) {
            Button("Tamam") { portal.notice = nil }
        } message: { Text(portal.notice ?? "") }
    }

    func authenticate() {
        guard !checking else { return }
        let opening = locked
        let reason = opening ? "Eymen Takip’i açın" : (protected ? "Uygulama kilidini devre dışı bırakın" : "Uygulama kilidini etkinleştirin")
        checking = true
        Task { @MainActor in
            defer { checking = false }
            do {
                if try await LAContext().evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason), phase != .background {
                    if !opening { protected.toggle() }
                    unlocked = true
                }
            } catch { portal.notice = "Kimlik doğrulanamadı. Cihaz parolası ayarlarınızı kontrol edin." }
        }
    }
}

struct Snapshot: Decodable {
    struct Payment: Decodable { let month: String; let total, paid: Double }
    struct Document: Decodable { let name, endDate: String }
    let payments: [Payment]
    let items: [Document]
}

struct SummaryView: View {
    let portal: Portal
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var phase
    @State private var data: Snapshot?
    @State private var problem: String?

    var body: some View {
        NavigationStack {
            List {
                if let data {
                    Section("Belge bitiş tarihleri") {
                        if data.items.isEmpty { Text("Kayıtlı belge yok.") }
                        ForEach(data.items.indices, id: \.self) { index in
                            let item = data.items[index]
                            let date = item.endDate.split(separator: "-").reversed().joined(separator: ".")
                            LabeledContent(item.name, value: date)
                        }
                    }
                    Section("Kayıtlı aylık ödemeler") {
                        if data.payments.isEmpty { Text("Ödeme kaydı yok.") }
                        ForEach(data.payments, id: \.month) { payment in
                            VStack(alignment: .leading, spacing: 6) {
                                Text(payment.month.split(separator: "-").reversed().joined(separator: " / ")).font(.headline)
                                LabeledContent("Toplam", value: payment.total, format: .currency(code: "TRY"))
                                LabeledContent("Ödenen", value: payment.paid, format: .currency(code: "TRY"))
                                LabeledContent("Kalan", value: max(0, payment.total - payment.paid), format: .currency(code: "TRY")).bold()
                            }.padding(.vertical, 4)
                        }
                    }
                } else if let problem {
                    Text(problem)
                    Button("Tekrar dene") { Task { await load() } }
                } else { ProgressView("Özet alınıyor…") }
            }
            .navigationTitle("Özet")
            .toolbar { Button("Kapat") { dismiss() } }
            .refreshable { await load() }
            .task { await load() }
        }
        .environment(\.locale, Locale(identifier: "tr_TR"))
        .overlay { if phase != .active { Color(uiColor: .systemBackground).ignoresSafeArea() } }
    }

    @MainActor func load() async {
        data = nil
        problem = nil
        do {
            guard portal.trusted(portal.web.url),
                  let json = try await portal.web.callAsyncJavaScript(portal.script("Summary"), arguments: [:], in: nil, contentWorld: .defaultClient) as? String else {
                throw URLError(.badServerResponse)
            }
            if json == "login" { problem = "Özeti görmek için ana ekrandan veli girişi yapın."; return }
            data = try JSONDecoder().decode(Snapshot.self, from: Data(json.utf8))
        } catch { problem = "Özet alınamadı. Bağlantınızı kontrol edin." }
    }
}

struct SetupView: View {
    @AppStorage("serviceURL") private var saved = ""
    @State private var input = ""
    @State private var invalid = false
    @State private var confirm = false

    private func address(_ value: String) -> URL? {
        let trimmed = value.trimmingCharacters(in: .whitespacesAndNewlines)
        guard var parts = URLComponents(string: trimmed),
              parts.scheme?.lowercased() == "https", let host = parts.host, !host.isEmpty,
              parts.user == nil, parts.password == nil, parts.query == nil, parts.fragment == nil,
              (parts.port ?? 443) == 443 else { return nil }
        parts.scheme = "https"
        if !parts.path.hasSuffix("/") { parts.path += "/" }
        return parts.url?.standardized
    }

    var body: some View {
        if let home = address(saved) {
            MainView(home: home)
        } else {
            NavigationStack {
                Form {
                    Section("İlk bağlantı") {
                        Text("Eymen Takip için kullandığınız güvenilir site adresini klasör yolu ile birlikte girin. Bu adres cihazda saklanır.")
                        TextField("https://example.org/takip/", text: $input)
                            .keyboardType(.URL).textInputAutocapitalization(.never).autocorrectionDisabled()
                        if invalid { Text("Sorgu veya parola içermeyen bir HTTPS adresi girin.").foregroundStyle(.red) }
                        Button("Devam et") {
                            invalid = address(input) == nil
                            confirm = !invalid
                        }
                    }
                }
                .navigationTitle("Eymen Takip")
                .alert("Site adresini doğrulayın", isPresented: $confirm) {
                    Button("Düzenle", role: .cancel) {}
                    Button("Bağlan") { if let url = address(input) { saved = url.absoluteString } }
                } message: {
                    Text("Giriş bilgilerinizi yalnızca kendi sitenizde kullanın.\n" + (address(input)?.absoluteString ?? ""))
                }
            }
        }
    }
}
