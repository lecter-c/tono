fn main() {
    println!("cargo:rerun-if-changed=../public/tono.ico");
    println!("cargo:rerun-if-changed=../dist/index.html");
    #[cfg(windows)]
    {
        let mut res = winres::WindowsResource::new();
        res.set_icon("../public/tono.ico");
        res.set("ProductName", "Tono");
        res.set("FileDescription", "Tono — Spatial Audio Deck");
        res.set("OriginalFilename", "Tono.exe");
        res.set("LegalCopyright", "Tono Open Source");
        if let Err(err) = res.compile() {
            println!("cargo:warning=Could not embed Windows icon resource: {err}");
        }
    }
}
