// LUCINETA Netzlabor | Rust 2021 | no dependencies, no network
use std::{env, fs, path::Path};
fn read(file: impl AsRef<Path>) -> String {
    fs::read_to_string(file)
        .unwrap_or_default()
        .trim()
        .to_owned()
}
fn system() {
    println!(
        "SYSTEM | {} {} | {} available threads",
        env::consts::OS,
        env::consts::ARCH,
        std::thread::available_parallelism()
            .map(|n| n.get().to_string())
            .unwrap_or("unknown".into())
    );
    if !cfg!(target_os = "linux") {
        println!("Driver inventory requires Linux.");
        return;
    }
    let release = read("/etc/os-release");
    println!(
        "{} | kernel {}",
        release
            .lines()
            .find(|x| x.starts_with("PRETTY_NAME="))
            .unwrap_or("distribution unknown"),
        read("/proc/sys/kernel/osrelease")
    );
    let mut count = 0;
    for device in fs::read_dir("/sys/class/drm")
        .into_iter()
        .flatten()
        .flatten()
    {
        let name = device.file_name().to_string_lossy().to_string();
        if !name
            .strip_prefix("card")
            .is_some_and(|s| s.parse::<u32>().is_ok())
        {
            continue;
        }
        count += 1;
        let dir = device.path().join("device");
        let driver = fs::read_link(dir.join("driver"))
            .ok()
            .and_then(|d| d.file_name().map(|s| s.to_string_lossy().into_owned()))
            .unwrap_or("unknown".into());
        println!(
            "{name}: {} {} | {driver}",
            read(dir.join("vendor")),
            read(dir.join("device"))
        );
    }
    if count == 0 {
        println!("GPU unknown: no readable DRM card (possible VM / WSL).")
    }
    let icds = fs::read_dir("/etc/OpenCL/vendors").map(|d| {
        d.flatten()
            .filter(|e| e.path().extension().is_some_and(|x| x == "icd"))
            .count()
    });
    println!(
        "OpenCL ICD files: {} (not a compute test)",
        icds.map_or_else(|_| "unknown".into(), |n| n.to_string())
    );
    for pkg in ["dpkg-query", "rpm", "pacman", "apk"] {
        if ["/usr/bin", "/sbin", "/usr/sbin"]
            .iter()
            .any(|d| Path::new(d).join(pkg).is_file())
        {
            println!("Package tool: {pkg}")
        }
    }
}
fn slot(m: usize, i: usize, t: u64, cap: u32) -> bool {
    // Both halves of a pair use the same fractional-second allocation.
    let phase = (t / if m == 2 { 40 } else { 20 } % 5) as u32;
    let cap = cap.min(90);
    let seconds = cap / 5 + u32::from((phase * 2) % 5 < cap % 5);
    if m == 0 {
        return i == 0 && active(seconds * 5, t);
    }
    (m == i || m == 2 && t / 20 % 2 == i as u64) && t % 20 < seconds as u64
}
fn active(p: u32, s: u64) -> bool {
    // Nested slots keep the cap even when the target changes within a cycle.
    const RANK: [u32; 20] = [
        0, 12, 6, 16, 8, 2, 13, 4, 17, 10, 1, 14, 7, 18, 9, 3, 15, 5, 19, 11,
    ];
    RANK[(s % 20) as usize] < p.min(90) / 5
}
fn totals(m: usize, cap: u32, n: u64) -> [u64; 3] {
    let mut a = [0; 3];
    for t in 0..n {
        let x = slot(m, 0, t, cap);
        let y = slot(m, 1, t, cap);
        assert!(!(x && y));
        a[if x {
            0
        } else if y {
            1
        } else {
            2
        }] += 1;
    }
    a
}
fn status(v: &[String]) -> &'static str {
    if v.iter().any(|s| s == "?" || s.is_empty()) {
        "UNKNOWN"
    } else if v.windows(2).all(|a| a[0] == a[1]) {
        "LABELS_MATCH_ONLY"
    } else {
        "DIFFERENT_LABELS"
    }
}
fn main() {
    let args: Vec<_> = env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("system") if args.len() == 1 => system(),
        Some("compare") if args.len() == 5 => println!("{}", status(&args[1..])),
        Some("plan") if args.len() == 4 => {
            let m = match args[1].as_str() {
                "qbq" => 0,
                "gnr" => 1,
                "both" => 2,
                _ => usage(),
            };
            let cap = args[2]
                .parse::<u32>()
                .ok()
                .filter(|x| *x <= 100)
                .unwrap_or_else(|| usage());
            let n = args[3]
                .parse::<u64>()
                .ok()
                .filter(|x| (1..=86400).contains(x))
                .unwrap_or_else(|| usage());
            let [q, g, p] = totals(m, cap, n);
            println!(
                "model only | budget={} % | QBQ={q} s | GNR={g} s | idle={p} s",
                cap.min(90)
            );
        }
        Some("csv") if args.len() == 1 => {
            println!("dial,qbq_s,gnr_s,idle_s");
            for v in 0..=100 {
                let [q, g, p] = totals(2, v, 200);
                println!("{v},{q},{g},{p}")
            }
        }
        _ => usage(),
    }
}
fn usage() -> ! {
    eprintln!("lucineta system | plan qbq|gnr|both 0..100 1..86400 | csv | compare upstream manifest installed running (use ? for unknown)");
    std::process::exit(2)
}
#[test]
fn all_budgets() {
    for v in 0..=100 {
        let n = v.min(90) as u64;
        for m in 0..=2 {
            let x = totals(m, v, 200);
            assert_eq!([x[0], x[1]], [[2 * n, 0], [0, 2 * n], [n, n]][m]);
            assert_eq!(x.iter().sum::<u64>(), 200)
        }
    }
}
#[test]
fn prefix_bias() {
    assert_eq!(totals(2, 7, 20), [2, 0, 18]);
    assert_eq!(totals(2, 7, 200), [7, 7, 186])
}
#[test]
fn versions() {
    for (s, r) in [
        ("1 1 1 ?", "UNKNOWN"),
        ("1 1 1 1", "LABELS_MATCH_ONLY"),
        ("2 2 2 1", "DIFFERENT_LABELS"),
    ] {
        assert_eq!(
            status(&s.split_whitespace().map(str::to_string).collect::<Vec<_>>()),
            r
        )
    }
}
