# Q-STAMPS / V | 4D evidence room

This is a new presentation layer and a read-only public diagnostic, not a new protocol, wallet, node, transaction or replacement of HALVETH V. This release candidate does not itself perform publication. The two historical receipts, canonical policy, certificate, bundle, prepared payload, verification report and exact V.zip remain byte-identical to the supplied stage. README.md remains the original method note. `history/index-original.html.txt` and `history/SHA256SUMS-original.txt` preserve the previous page and manifest; the old manifest references the original filenames (index.html was moved to history/index-original.html.txt), not the redesigned page. The new distribution manifest is SHA256SUMS.txt.

## Console only / quick start

Extract the release ZIP. In Git Bash or Linux Bash:

```bash
cd "$HOME/Downloads/Q-STAMPS-4D/q-0000"
sha256sum -c SHA256SUMS.txt
python -I -B -S verify-public.py
```

Python 3 and OpenSSL 3.5+ with SLH-DSA in the default provider are required. On Linux use `python3` if `python` is unavailable. The public diagnostic reads the existing public files, uses temporary files for verification, makes no network requests and requires no secrets. It rechecks fixed policy/bundle hashes, three real SLH signatures, nine negative signature probes, the 444-byte second remark and its event hash, public-model mathematics, and cross-file consistency. It does NOT validate the chain, reconstruct the original archive, attest key identities, or grant authorization. The policy/bundle pins in the diagnostic must also be authenticated outside the distribution. Do not equate SHA256SUMS.txt with an authenticated signature of this new presentation layer.

Preview the static page: open `index.html` locally, or run `python -m http.server 8765 --bind 127.0.0.1` from this directory and view http://127.0.0.1:8765/. The browser is a viewer, not a wallet or live node. No external JavaScript, analytics, embedded network requests or signing functions. Only explicit outbound links leave the page. The model demo runs entirely locally in the browser. The historical timeline is a replay, not live status.

## Evidence boundaries

- Fresh diagnostic: `audit.json` records actual results from Linux x86_64, OpenSSL 3.5.5. `verify-public.py` separately reconstructs the disclosed finite-state local rules with labelled tuples; this is not reproduction of the private ZIP or an independent security audit. It compares the local claims signed by runner and reviewer. The runner's private global report hash and its 49,152 global roundtrips are still historical signed claims, not reproduced here.
- The 60/60 historical V tests (Linux) are from V/test.log. They were not rerun without Q-0000.research.zip. V.sh check and compare were rerun: three source pins and a provider smoke test passed. The smoke test is not a second cryptographic implementation. Windows/ARM64 verification is reported in the supplied workflow, not performed in this review environment.
- The Pi receipt is an operator report. Windows later matched both checkpoint hashes, transaction hashes and encoded payloads; its event decoding was not repeated. The original signed extrinsic bytes, original remark bytes, block headers, raw event storage and finality/consensus evidence are not in the supplied files. The historical second remark can be reconstructed exactly, but this alone cannot prove its actual chain inclusion. Both public Explorer links were tried on 08.12.2026; neither was accessible in this review. A failed web fetch is not evidence that the chain failed.
- The operator registry warned about two unrecognized signed extensions. A successful codec/dispatch event report is not an independent audit of those extensions. The exact ML-DSA parameter set and historical runtime metadata are not independently verified. Quantus documents ML-DSA transaction signing; see source links on the page.
- All three roles belong to one operator. Possible earlier credential disclosure is recorded in the supplied README. Do not reuse pilot keys or potentially exposed credentials in production. Review custody, rotate affected credentials and establish independent identities and trust pins before any production claim. The publicly supplied keys and signatures are verification material, not private keys. Public wallet and transaction metadata are linkable. Review publication rights and privacy before pushing; no new license is granted.
- A hash commitment is not encryption, proof of authorship, legal timestamp certification, scientific novelty or a proof that a statement is true. Full research reproducibility requires access to the exact original archive. An offline verifier cannot establish block finality. The 4D room is a visualization convention (content, verification, infrastructure, time), not a physical 4D computer or proof of quantum hardware.

## Before publishing

Do not re-run the old stage command over this folder if it regenerates the former index. Use this folder as the reviewed publication payload, not the private project roots. Review all files and use a separate worktree/clone. No private research ZIP, wallet seed, SSH key, encrypted private key or credential belongs in the site. No transaction or new signature is needed for publishing the existing evidence. The new manifest covers presentation files, not a new blockchain anchor. The historical policy and bundle retain their original on-chain commitment references. Use the separate release procedure delivered with this candidate. The earlier publish script was not supplied and should not regenerate this presentation. The frozen public payload must pass byte-level readback on both publication destinations. No old private repository is modified.

## Release editorial correction

The principal status panel now distinguishes actual operator-reported Mainnet finality, the Windows cross-check and freshly executed offline diagnostics. Explorer availability is documented separately in the verification scope; it is not a consensus requirement. Production authorization is not an experiment outcome. The original receipt, policy, certificate, bundle, V archive, README and historical presentation are unchanged. Public keys, wallet address and transaction links are intentionally linkable verification data. No new license is granted; V is supplied for inspection under any existing applicable rights, not described as OSI open source. The raw original operator conversation is excluded.
