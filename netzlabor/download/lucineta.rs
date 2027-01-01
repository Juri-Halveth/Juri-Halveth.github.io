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
// One unit = 0.5 percentage points of the total available GPU time.
// This is a budget, not an instruction to a GPU driver.
#[derive(Clone, Copy, PartialEq, Debug)]
struct Budget {
    q: u32,
    g: u32,
    free: u32,
}
fn split(mode: usize, total: u32, qmax: u32, gmax: u32) -> Budget {
    assert!(mode <= 2 && total <= 100 && qmax <= 100 && gmax <= 100);
    let half = total.min(2 * qmax).min(2 * gmax);
    let (q, g) = match mode {
        0 => (2 * total.min(qmax), 0),
        1 => (0, 2 * total.min(gmax)),
        _ => (half, half),
    };
    Budget {
        q,
        g,
        free: 200 - q - g,
    }
}
fn pct(x: u32) -> String {
    format!("{}.{}", x / 2, (x % 2) * 5)
}
fn seconds(x: u32, n: u64) -> String {
    let ms = 5 * u64::from(x) * n;
    format!("{}.{:03}", ms / 1000, ms % 1000)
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
fn usage() -> ! {
    eprintln!("lucineta system | plan qbq|gnr|both TOTAL SECONDS [QBQ_MAX GNR_MAX] | csv | compare upstream manifest installed running (use ? for unknown)\nLimits 0..100, time 1..86400 seconds");
    std::process::exit(2)
}
fn percent(s: &str) -> u32 {
    s.parse::<u32>()
        .ok()
        .filter(|x| *x <= 100)
        .unwrap_or_else(|| usage())
}
fn main() {
    let args: Vec<_> = env::args().skip(1).collect();
    match args.first().map(String::as_str) {
        Some("system") if args.len() == 1 => system(),
        Some("compare") if args.len() == 5 => println!("{}", status(&args[1..])),
        Some("plan") if args.len() == 4 || args.len() == 6 => {
            let m = match args[1].as_str() {
                "qbq" => 0,
                "gnr" => 1,
                "both" => 2,
                _ => usage(),
            };
            let total = percent(&args[2]);
            let n = args[3]
                .parse::<u64>()
                .ok()
                .filter(|x| (1..=86400).contains(x))
                .unwrap_or_else(|| usage());
            let (qm, gm) = if args.len() == 6 {
                (percent(&args[4]), percent(&args[5]))
            } else {
                (100, 100)
            };
            let b = split(m, total, qm, gm);
            println!(
                "budget model | total max {total}% | QBQ max {qm}% | GNR max {gm}% | window {n} s"
            );
            for (label, x) in [("QBQ", b.q), ("GNR", b.g), ("idle", b.free)] {
                println!("{label} {}% | {} s", pct(x), seconds(x, n))
            }
        }
        Some("csv") if args.len() == 1 => {
            println!("total_max_pct,qbq_max_pct,gnr_max_pct,qbq_pct,gnr_pct,idle_pct");
            for i in 0..=300 {
                let (total, qm, gm) = match i {
                    0..=100 => (i, 100, 100),
                    101..=200 => (100, i - 101, 100),
                    _ => (100, 100, i - 201),
                };
                let b = split(2, total, qm, gm);
                println!(
                    "{total},{qm},{gm},{},{},{}",
                    pct(b.q),
                    pct(b.g),
                    pct(b.free)
                );
            }
        }
        _ => usage(),
    }
}
#[test]
fn all_limits() {
    for t in 0..=100 {
        for q in 0..=100 {
            for g in 0..=100 {
                for m in 0..=2 {
                    let b = split(m, t, q, g);
                    assert_eq!(b.q + b.g + b.free, 200);
                    assert!(b.q + b.g <= t * 2 && b.q <= q * 2 && b.g <= g * 2);
                    match m {
                        0 => assert_eq!((b.q, b.g), (2 * q.min(t), 0)),
                        1 => assert_eq!((b.q, b.g), (0, 2 * g.min(t))),
                        _ => {
                            assert_eq!(b.q, b.g);
                            assert!(b.q == 2 * q || b.g == 2 * g || b.q + b.g == 2 * t)
                        }
                    }
                }
            }
        }
    }
}
#[test]
fn corners() {
    assert_eq!(
        split(2, 100, 100, 100),
        Budget {
            q: 100,
            g: 100,
            free: 0
        }
    );
    assert_eq!(
        split(2, 99, 100, 100),
        Budget {
            q: 99,
            g: 99,
            free: 2
        }
    );
    assert_eq!(
        split(2, 100, 0, 100),
        Budget {
            q: 0,
            g: 0,
            free: 200
        }
    );
    assert_eq!(
        split(2, 80, 12, 100),
        Budget {
            q: 24,
            g: 24,
            free: 152
        }
    );
    assert_eq!(seconds(1, 1), "0.005");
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
