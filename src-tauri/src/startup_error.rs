//! User-facing text for the "cannot listen on the app port" startup failure.

use std::io::ErrorKind;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BindErrorKind {
    InUse,
    AccessDenied,
    Other,
}

/// Classifies a bind error by io kind or Windows socket error code (10048 / 10013).
pub fn classify_bind_error(err: &(dyn std::error::Error + 'static)) -> BindErrorKind {
    let Some(io) = err.downcast_ref::<std::io::Error>() else {
        return BindErrorKind::Other;
    };
    match (io.kind(), io.raw_os_error()) {
        (ErrorKind::AddrInUse, _) | (_, Some(10048)) => BindErrorKind::InUse,
        (ErrorKind::PermissionDenied, _) | (_, Some(10013)) => BindErrorKind::AccessDenied,
        _ => BindErrorKind::Other,
    }
}

/// Builds the Turkish message shown in the error box and written to the log.
pub fn bind_error_message(addr: &str, err: &str, kind: BindErrorKind, log_path: Option<&str>) -> String {
    let port = addr.rsplit(':').next().unwrap_or(addr);
    let mut msg = format!("Tono açılamadı: {addr} adresi kullanılamıyor.\n\n");
    match kind {
        BindErrorKind::InUse => {
            msg.push_str("Bu adresi şu anda başka bir program kullanıyor. Çoğunlukla açık kalmış bir geliştirme sunucusudur (ör. \"npm run dev\", \"vite\").\n\n");
            msg.push_str("Ne yapabilirsiniz:\n");
            msg.push_str("1. Açık geliştirme sunucularını ve terminal pencerelerini kapatın, sonra Tono'yu yeniden açın.\n");
            msg.push_str("2. Portu kullanan programı bulmak için PowerShell'de şunu çalıştırın:\n");
            msg.push_str(&format!(
                "   Get-Process -Id (Get-NetTCPConnection -LocalPort {port} -State Listen).OwningProcess\n"
            ));
            msg.push_str("   Çıkan programı kapatın (Görev Yöneticisi veya Stop-Process -Id <numara>).\n");
            msg.push_str("3. Olmazsa bilgisayarı yeniden başlatın.");
        }
        BindErrorKind::AccessDenied => {
            msg.push_str("Windows bu portu ayırmış ya da erişimi engelliyor (Hyper-V, WSL veya Docker bazen port aralıklarını ayırır).\n\n");
            msg.push_str("Ne yapabilirsiniz:\n");
            msg.push_str("1. Ayrılmış port aralıklarını görmek için yönetici PowerShell'de: netsh interface ipv4 show excludedportrange protocol=tcp\n");
            msg.push_str("2. Bilgisayarı yeniden başlatın; ayrılmış aralıklar çoğu zaman değişir.\n");
            msg.push_str("3. Sorun sürerse Hyper-V / WSL / Docker'ı geçici olarak durdurup tekrar deneyin.");
        }
        BindErrorKind::Other => {
            msg.push_str("Ağ adresi açılırken beklenmeyen bir hata oluştu.\n\n");
            msg.push_str("Ne yapabilirsiniz:\n");
            msg.push_str("1. Bilgisayarı yeniden başlatıp Tono'yu tekrar açın.\n");
            msg.push_str("2. Güvenlik duvarı veya antivirüs Tono'yu engelliyorsa izin verin.");
        }
    }
    msg.push_str("\n\n");
    if let Some(p) = log_path {
        msg.push_str(&format!("Ayrıntılar şu dosyaya yazıldı: {p}\n"));
    }
    msg.push_str(&format!("Teknik ayrıntı: {err}"));
    msg
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Error;

    fn msg(kind: BindErrorKind) -> String {
        bind_error_message("127.0.0.1:5173", "boom", kind, Some("C:\\x\\tono.log"))
    }

    #[test]
    fn in_use_message() {
        let m = msg(BindErrorKind::InUse);
        assert!(m.starts_with("Tono açılamadı: 127.0.0.1:5173 adresi kullanılamıyor.\n\n"));
        assert!(m.contains("başka bir program kullanıyor"));
        assert!(m.contains("-LocalPort 5173 -State Listen"));
        assert!(m.contains("3. Olmazsa bilgisayarı yeniden başlatın."));
        assert!(!m.contains("excludedportrange"));
    }

    #[test]
    fn access_denied_message() {
        let m = msg(BindErrorKind::AccessDenied);
        assert!(m.contains("Windows bu portu ayırmış"));
        assert!(m.contains("excludedportrange protocol=tcp"));
        assert!(m.contains("3. Sorun sürerse Hyper-V"));
        assert!(!m.contains("Get-NetTCPConnection"));
    }

    #[test]
    fn other_message() {
        let m = msg(BindErrorKind::Other);
        assert!(m.contains("beklenmeyen bir hata oluştu"));
        assert!(m.contains("2. Güvenlik duvarı veya antivirüs"));
        assert!(!m.contains("Get-NetTCPConnection"));
        assert!(!m.contains("excludedportrange"));
    }

    #[test]
    fn port_is_dynamic() {
        let m = bind_error_message("127.0.0.1:6000", "x", BindErrorKind::InUse, None);
        assert!(m.contains("-LocalPort 6000 "));
        assert!(!m.contains("5173"));
    }

    #[test]
    fn log_line_only_when_path_given() {
        let without = bind_error_message("127.0.0.1:5173", "x", BindErrorKind::Other, None);
        assert!(!without.contains("Ayrıntılar"));
        let with = msg(BindErrorKind::Other);
        assert!(with.contains("Ayrıntılar şu dosyaya yazıldı: C:\\x\\tono.log\n"));
    }

    #[test]
    fn technical_detail_contains_err() {
        let m = bind_error_message("127.0.0.1:5173", "os error 10048", BindErrorKind::InUse, None);
        assert!(m.ends_with("Teknik ayrıntı: os error 10048"));
    }

    #[test]
    fn classifies_errors() {
        assert_eq!(classify_bind_error(&Error::from(ErrorKind::AddrInUse)), BindErrorKind::InUse);
        assert_eq!(classify_bind_error(&Error::from_raw_os_error(10048)), BindErrorKind::InUse);
        assert_eq!(classify_bind_error(&Error::from(ErrorKind::PermissionDenied)), BindErrorKind::AccessDenied);
        assert_eq!(classify_bind_error(&Error::from_raw_os_error(10013)), BindErrorKind::AccessDenied);
        assert_eq!(classify_bind_error(&Error::from(ErrorKind::NotFound)), BindErrorKind::Other);
        let other = std::fmt::Error;
        assert_eq!(classify_bind_error(&other), BindErrorKind::Other);
    }
}
