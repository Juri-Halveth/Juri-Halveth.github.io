# Q-STAMPS / V — Q-0000 research pilot

**Status: finalized pilot commitments reported by the operator's own Quantus nodes; not a production authorization.** 7–8 December 2026.

## Demonstration

Q-STAMPS anchors the fingerprint of a private research archive on Quantus Mainnet. HALVETH V separately signs and verifies a narrowly scoped mathematical research report using SLH-DSA-SHA2-256s (NIST FIPS 205). The first commitment is the SHA-256 of the archive; the second binds the canonical policy/certificate bundle, the policy pin and the first transaction. The original archive is not included here.

| Record | Block | Transaction | Fee (QTC) |
|---|---:|---|---:|
| Q-0000 | 545728 | [0xbe4edac1a607693a600cc1f13697fcc7b13eeb0a648acacc39ae6e501f9e097f](https://explorer.quantus.com/transactions/0xbe4edac1a607693a600cc1f13697fcc7b13eeb0a648acacc39ae6e501f9e097f) | 0.000885516928 |
| Q-0000-SLH | 549805 | [0xcf75ee92db726139c5c5f3541761488b6e12d555b33bb700fd77ebea2e0c0909](https://explorer.quantus.com/transactions/0xcf75ee92db726139c5c5f3541761488b6e12d555b33bb700fd77ebea2e0c0909) | 0.000916751029 |

Total network fees recorded in operator event logs: **0.001802267957 QTC** (not total operating costs).

The Pi observer recorded `ExtrinsicSuccess` and a matching `Remarked` event for both transactions. The Windows node separately returned the matching finalized checkpoint hashes, extrinsic hashes and encoded remark payloads. Both nodes are operated by the same person. An independently operated public explorer has not been verified by this publication workflow.

## Evidence

- [Original receipt](original.receipt.json) and [SLH anchor receipt](anchor.receipt.json)
- [Policy](policy.json), [certificate](certificate.json), [canonical bundle](bundle.json)
- [Prepared payload](anchor.prepared.json), [verification report](verification.json)
- [Exact V source snapshot](V.zip) and [distribution manifest](SHA256SUMS.txt)

Archive SHA-256: `52a1cd4b92f8fd90a682a1af5d280674b3deca57b50cc6f64d5bc702916aebce`  
Archive SHA3-512: `e1dfe1e3b42dc2ecba4aa76055adfc5d379183dbd3edbb052d25e42810244c6a7255c88a12b81f3b122b986d12230ab06748aae3cc2aac3425b516e5c3a6626c`  
Policy SHA-512: `c6a96ddd141a1c2679786d64366052bd79a1080bb618d1133fd6b07ee8addf0ac80449b9eb4ac210fa9a4b6f3da25d7af208d385fb3870e46cf12e0e72690e6a`  
Canonical policy + certificate bundle SHA-512: `7254a1d6ca6f43cd04e7fae48f175c0afd21d8cea57b278a3abb4e3e43af4b5e29d00e9c0bb50d1238d53329a0f4f307fb782032d04e93a4e09c4bc872b49749`  
New Remarked event hash (BLAKE2b-256): `0x9056ab67ac24bca226826f89b78f5b88b696c8ff8142d5234d5475ed6250a440`

## Reproduce / inspect

Download the files above into one directory. With Git Bash or Linux Bash, Python 3 and OpenSSL 3.5+ supporting SLH-DSA:

```bash
sha256sum -c SHA256SUMS.txt
sha512sum policy.json bundle.json
python -m zipfile -e V.zip review
```

Compare the policy and bundle digests with the pins above, and the bundle pin with the actual on-chain remark. Review source code before executing it. Full mathematical reproduction and signature verification with the unchanged V launcher require the original, exactly pinned `Q-0000.research.zip`. It is deliberately not distributed by this page. If the owner shares it, run from the evidence directory (replace the archive path):

```bash
PYTHON=python3 bash review/V/V.sh cli verify \
  "$PWD/policy.json" \
  c6a96ddd141a1c2679786d64366052bd79a1080bb618d1133fd6b07ee8addf0ac80449b9eb4ac210fa9a4b6f3da25d7af208d385fb3870e46cf12e0e72690e6a \
  /absolute/path/Q-0000.research.zip \
  "$PWD/certificate.json"
```

On Windows select the existing V Python interpreter instead of `python3` if needed. No private signing keys are required for verification. The expected result is `LOCAL_REPRODUCED_NOT_AUTHORIZED`, with `offline_signatures_verified: true`. `chain_verified` remains false inside the offline verifier. The V ZIP is an unchanged historical source candidate, whose internal README describes its earlier pre-installation state; this page records the later executed local pilot. The prepared JSON is likewise a historical pre-submission template, not the current transaction status.

### Verify the public signatures without the research archive

The following diagnostic checks the pinned public policy/bundle and the three original signatures using OpenSSL. It does **not** replay the mathematics, establish an identity, authorize a release, or query the chain. Run from the downloaded evidence directory:

```bash
python -I -B -S - <<'PY_PUBLIC'
import hashlib,json,subprocess,tempfile
from pathlib import Path

def need(ok,msg):
    if not ok: raise SystemExit('FAIL: '+msg)
def canonical(x):
    return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode('ascii')
def digest(x): return hashlib.sha512(canonical(x)).hexdigest()
p=json.loads(Path('policy.json').read_bytes())
c=json.loads(Path('certificate.json').read_bytes())
need(digest(p)=='c6a96ddd141a1c2679786d64366052bd79a1080bb618d1133fd6b07ee8addf0ac80449b9eb4ac210fa9a4b6f3da25d7af208d385fb3870e46cf12e0e72690e6a','policy pin')
need(digest({'policy':p,'certificate':c})=='7254a1d6ca6f43cd04e7fae48f175c0afd21d8cea57b278a3abb4e3e43af4b5e29d00e9c0bb50d1238d53329a0f4f307fb782032d04e93a4e09c4bc872b49749','bundle pin')
alg='SLH-DSA-SHA2-256s'; roles=('runner','reviewer','issuer')
need(p['signature_suite']==[alg] and set(p['keys'])==set(c)==set(roles),'suite / roles')
need(len({p['keys'][r][alg] for r in roles})==3,'distinct public keys')
with tempfile.TemporaryDirectory() as td:
    t=Path(td)
    for r in roles:
        a=c[r]; s=a['statement']
        need(s['role']==r and s['policy_sha512']==digest(p),'role / policy binding')
        need(set(a['signatures'])=={alg},'signature suite')
        key=bytes.fromhex(p['keys'][r][alg]); sig=bytes.fromhex(a['signatures'][alg])
        need(len(key)==82 and key.startswith(bytes.fromhex('3050300b0609608648016503040318034100')) and len(sig)==29792,'DER / signature length')
        (t/'public.der').write_bytes(key); (t/'sig').write_bytes(sig)
        (t/'message').write_bytes(b'LUCINETA/V/SLH/ATTESTATION/1\0'+alg.encode('ascii')+b'\0'+canonical(s))
        subprocess.run(['openssl','pkeyutl','-provider','default','-verify','-pubin','-inkey','public.der','-keyform','DER','-in','message','-sigfile','sig'],cwd=t,check=True)
        print(r+': SLH-DSA signature PASS')
need(c['issuer']['statement']['result']=={'runner_sha512':digest(c['runner']),'reviewer_sha512':digest(c['reviewer'])},'issuer binding')
print('PUBLIC SIGNATURES: PASS; research replay and chain verification not performed')
PY_PUBLIC
```

The published hashes are fixed pilot identifiers, not a certificate of identity. Confirm them through a trusted source (e.g. the on-chain commitment and a separately authenticated policy pin).

## Scope and limitations

- Two distinct mathematical signature families: the ML-DSA Quantus transaction layer and SLH-DSA in V. Neither makes the entire deployment automatically quantum-safe. A compromise of the blockchain can undermine its time/order guarantees even if an offline signature survives.
- V is pinned to this specific archive. It is not yet a general-purpose document notarization product. The signed reports contain the limited finite-state research results; they do not prove physical quantum hardware, scientific novelty or legal authorship.
- Three pilot signing keys were generated and controlled by the same operator. Organizational independence and production authorization are false. The pilot key handling, including a possible credential disclosure, is not suitable as a production trust root. No private or encrypted keys are distributed.
- Verification requires an independently authenticated policy pin, trusted verifier, OpenSSL provider and operating environment. An outside independent implementation audit has not been completed.
- The original document and proof data must be retained. The blockchain stores commitments and associated public metadata, not the research ZIP. A hash is not encryption and does not guarantee confidentiality of guessable input.

Standards: [FIPS 204](https://csrc.nist.gov/pubs/fips/204/final) · [FIPS 205](https://csrc.nist.gov/pubs/fips/205/final). Source is provided for inspection; this publication does not grant a new software license. No investment claims.

## Deutsch

Q-STAMPS zeigt zwei unterschiedliche Nachweiswege für dieselbe Forschung: eine Quantus-Verankerung und einen offline überprüfbaren SLH-DSA-Beleg. Die beiden Einträge wurden auf eigenen Nodes als finalisiert überprüft; der externe Nachweis ist offen. Der vollständige Test benötigt das nicht veröffentlichte Originalarchiv. Es handelt sich ausdrücklich um einen lokalen Forschungs-Pilotbeleg, keine Produktfreigabe, keine unabhängige Begutachtung und keinen Nachweis von Urheberschaft.
