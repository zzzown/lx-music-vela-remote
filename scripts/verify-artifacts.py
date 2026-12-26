"""Verify Xiaomi Band 11 RPK and coexisting LX Music Band APK artifacts."""

from __future__ import annotations

import json
import re
import struct
import subprocess
import sys
import zipfile
from pathlib import Path

from cryptography import x509
from cryptography.hazmat.primitives import hashes

ROOT = Path(__file__).resolve().parent.parent
RPK_PATH = ROOT / "dist" / "cn.toside.music.mobile.band.rpk"
APK_PATH = ROOT / "dist" / "lx-music-band-v1.9.4-arm64-v8a.apk"
EXPECTED_PKG = "cn.toside.music.mobile.band"
REQUIRED_PAGES = ["pages/player", "pages/lists", "pages/tracks", "pages/status"]

BUILD_TOOLS = Path(r"D:\Dev\android-sdk\build-tools\35.0.0")
AAPT2 = BUILD_TOOLS / "aapt2.exe"
APKSIGNER = BUILD_TOOLS / "apksigner.bat"


def extract_rpk_cert_sha256(cert_blob: bytes) -> tuple[str, str]:
    pos = 0
    while True:
        idx = cert_blob.find(b"\x30\x82", pos)
        if idx == -1 or idx + 4 > len(cert_blob):
            break
        der_len = struct.unpack(">H", cert_blob[idx + 2 : idx + 4])[0] + 4
        if idx + der_len <= len(cert_blob):
            try:
                cert = x509.load_der_x509_certificate(cert_blob[idx : idx + der_len])
                return cert.subject.rfc4514_string(), cert.fingerprint(hashes.SHA256()).hex().upper()
            except Exception:
                pass
        pos = idx + 1
    raise ValueError("No valid DER X.509 certificate found in META-INF/CERT")


def verify_rpk(path: Path) -> str:
    if not path.is_file():
        raise FileNotFoundError(f"Missing RPK: {path}")
    with zipfile.ZipFile(path) as z:
        names = set(z.namelist())
        manifest = json.loads(z.read("manifest.json").decode("utf-8"))
        pkg = manifest.get("package")
        if pkg != EXPECTED_PKG:
            raise AssertionError(f"RPK package mismatch: got {pkg!r}, expected {EXPECTED_PKG!r}")

        # Check app script non-empty
        app_scripts = [n for n in ("app.js", "app.jsc") if n in names]
        if not app_scripts:
            raise AssertionError("RPK missing app.js / app.jsc")
        for s in app_scripts:
            sz = len(z.read(s))
            if sz <= 200:
                raise AssertionError(f"RPK script too small ({sz}B): {s}")
            print(f"[RPK] script OK: {s} ({sz} bytes)")

        # Check every required page script non-empty
        for page in REQUIRED_PAGES:
            base = page.split("/")[-1]
            candidates = [f"{page}/{base}.js", f"{page}/{base}.jsc", f"{page}/index.js", f"{page}/index.jsc"]
            found = [c for c in candidates if c in names]
            if not found:
                raise AssertionError(f"RPK missing script for {page} (checked {candidates})")
            for s in found:
                sz = len(z.read(s))
                if sz <= 200:
                    raise AssertionError(f"RPK page script too small ({sz}B): {s}")
                print(f"[RPK] page OK: {s} ({sz} bytes)")

        if "META-INF/CERT" not in names:
            raise AssertionError("RPK missing META-INF/CERT (unsigned?)")
        subject, sha256 = extract_rpk_cert_sha256(z.read("META-INF/CERT"))
        print(f"[RPK] package={pkg} size={path.stat().st_size}B")
        print(f"[RPK] cert subject={subject}")
        print(f"[RPK] cert sha256 ={sha256}")
        return sha256


def verify_apk(path: Path) -> str:
    if not path.is_file():
        raise FileNotFoundError(f"Missing APK: {path}")
    if not AAPT2.is_file():
        raise FileNotFoundError(f"Missing aapt2: {AAPT2}")
    if not APKSIGNER.is_file():
        raise FileNotFoundError(f"Missing apksigner: {APKSIGNER}")

    badging = subprocess.run(
        [str(AAPT2), "dump", "badging", str(path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        check=True,
    )
    m_pkg = re.search(r"package:\s+name='([^']+)'", badging.stdout)
    if not m_pkg:
        raise AssertionError("Could not parse package name from aapt2 badging output")
    pkg = m_pkg.group(1)
    if pkg != EXPECTED_PKG:
        raise AssertionError(f"APK package mismatch: got {pkg!r}, expected {EXPECTED_PKG!r}")

    env = None
    sig = subprocess.run(
        ["cmd", "/c", str(APKSIGNER), "verify", "--print-certs", str(path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=env,
    )
    if sig.returncode != 0:
        raise AssertionError(f"apksigner verify failed:\n{sig.stdout}\n{sig.stderr}")

    m_sha = re.search(r"Signer #1 certificate SHA-256 digest:\s*([0-9a-fA-F]+)", sig.stdout)
    if not m_sha:
        raise AssertionError(f"Could not parse SHA-256 digest from apksigner:\n{sig.stdout}")
    sha256 = m_sha.group(1).upper()
    print(f"[APK] package={pkg} size={path.stat().st_size}B")
    print(f"[APK] cert sha256 ={sha256}")
    return sha256


def main() -> int:
    print("=== Verifying Artifacts ===")
    rpk_sha = verify_rpk(RPK_PATH)
    apk_sha = verify_apk(APK_PATH)
    if rpk_sha != apk_sha:
        print(f"FAIL: Certificate SHA-256 mismatch!\n  RPK: {rpk_sha}\n  APK: {apk_sha}", file=sys.stderr)
        return 1
    print("=== PASS: Package names and SHA-256 signing certificates match 100% ===")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
