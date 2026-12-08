#!/usr/bin/env python3
"""Read-only Q-0000-SLH public diagnostic. No wallet, network or signing keys."""
import argparse, copy, hashlib, itertools as it, json, os, pathlib, shutil, subprocess, tempfile, zipfile
from decimal import Decimal
ROOT = pathlib.Path(__file__).resolve().parent
POLICY = 'c6a96ddd141a1c2679786d64366052bd79a1080bb618d1133fd6b07ee8addf0ac80449b9eb4ac210fa9a4b6f3da25d7af208d385fb3870e46cf12e0e72690e6a'
BUNDLE = '7254a1d6ca6f43cd04e7fae48f175c0afd21d8cea57b278a3abb4e3e43af4b5e29d00e9c0bb50d1238d53329a0f4f307fb782032d04e93a4e09c4bc872b49749'
ALG = 'SLH-DSA-SHA2-256s'
ROLES = ('runner','reviewer','issuer')
PREFIX = bytes.fromhex('3050300b0609608648016503040318034100')
DOMAIN = b'LUCINETA/V/SLH/ATTESTATION/1\0'+ALG.encode()+b'\0'

def need(ok, msg):
    if not ok: raise ValueError(msg)

def unique(pairs):
    out = {}
    for k,v in pairs:
        need(k not in out, 'duplicate JSON key'); out[k]=v
    return out

def load(name):
    raw=(ROOT/name).read_bytes(); need(len(raw)<=262144,'oversized input')
    return json.loads(raw, object_pairs_hook=unique)

def canon(x): return json.dumps(x,sort_keys=True,separators=(',',':'),ensure_ascii=True,allow_nan=False).encode('ascii')
def sha512(x): return hashlib.sha512(canon(x)).hexdigest()
def b2(x): return '0x'+hashlib.blake2b(x,digest_size=32).hexdigest()

def math_model():
    # Separate small reconstruction of the published rules, not an execution of private archive code.
    start=lambda n: (('A',(n>>2)&1),('B',(n>>1)&1),('C',n&1),('_',0))
    states={s for n in range(8) for s in it.permutations(start(n))}
    edges=((0,1),(1,2),(2,3),(3,0))
    strict=[('NOT',i,i) for i in range(4)]+[('H',i,j) for i,j in edges]+[('CX',i,j) for a,b in edges for i,j in ((a,b),(b,a))]
    extended=strict+[('H0',i,j) for i,j in edges]
    gates=extended+[('H1',i,j) for i,j in edges]
    def move(s,g):
        kind,i,j=g; x,y=s[i],s[j]; t=list(s)
        if kind=='NOT':
            if x[0]!='_': t[i]=(x[0],1-x[1])
        elif kind=='CX':
            if x[0]!='_' and x[1]==1 and y[0]!='_': t[j]=(y[0],1-y[1])
        elif (x[0]=='_') != (y[0]=='_'):
            bit=y[1] if x[0]=='_' else x[1]
            if kind=='H' or str(bit)==kind[-1]: t[i],t[j]=y,x
        return tuple(t)
    trans=0
    for g in gates:
        image=set()
        for s in states:
            t=move(s,g); need(t in states and move(t,g)==s,'primitive inverse'); image.add(t); trans+=1
        need(image==states,'not bijective')
    roundtrips=0
    for s,a,b in it.product(states,extended,extended):
        need(move(move(move(move(s,a),b),b),a)==s,'roundtrip'); roundtrips+=1
    def mapping(gates):
        out=[]
        for n in range(8):
            s=start(n)
            for g in gates: s=move(s,g)
            need(tuple(x[0] for x in s)==('A','B','C','_'),'layout')
            out.append(sum(s[i][1]<<(2-i) for i in range(3)))
        need(len(set(out))==8,'permutation'); return tuple(out)
    base=[mapping([('NOT',i,i)]) for i in range(3)]+[mapping([('CX',i,j)]) for i,j in ((0,1),(1,0),(1,2),(2,1))]
    t=mapping([('H0',3,0),('H',0,1),('CX',1,2),('H',0,1),('H0',3,0)])
    need(t==tuple(n^int((n&6)==6) for n in range(8)),'Toffoli')
    def closure(gens):
        identity=tuple(range(8)); seen={identity}; todo=[identity]
        while todo:
            p=todo.pop()
            for g in gens:
                x=tuple(g[i] for i in p)
                if x not in seen: seen.add(x); todo.append(x)
        return len(seen)
    return {'states':len(states),'primitive_transitions':trans,'two_step_roundtrips':roundtrips,'strict_group':closure(base),'conditional_group':closure(base+[t]),'toffoli_outputs':list(t)}

def run():
    p,c,b,a,o,r,v=(load(n) for n in ('policy.json','certificate.json','bundle.json','anchor.prepared.json','original.receipt.json','anchor.receipt.json','verification.json'))
    checks=[]
    def check(ok,name): need(ok,name); checks.append(name)
    original_manifest=(ROOT/'history/SHA256SUMS-original.txt').read_text().splitlines()
    expected_names={'README.md','V.zip','anchor.prepared.json','anchor.receipt.json','bundle.json','certificate.json','index.html','original.receipt.json','policy.json','verification.json'}
    seen=set()
    for line in original_manifest:
        h,name=line.split('  ',1); need(name in expected_names and name not in seen,'unexpected original manifest entry'); seen.add(name)
        path=ROOT/('history/index-original.html.txt' if name=='index.html' else name)
        need(hashlib.sha256(path.read_bytes()).hexdigest()==h,'original distribution SHA-256 mismatch: '+name)
    check(seen==expected_names,'original distribution manifest (10 files)')
    check(sha512(p)==POLICY==a['policy_sha512']==r['policySha512'],'canonical policy SHA-512')
    check(b=={'policy':p,'certificate':c} and sha512(b)==BUNDLE==a['bundle_sha512']==r['bundleSha512'],'canonical bundle SHA-512')
    check((ROOT/'policy.json').read_bytes()==canon(p) and (ROOT/'bundle.json').read_bytes()==canon(b) and (ROOT/'certificate.json').read_bytes()==canon(c),'canonical file bytes')
    check(p['schema']=='v-slh-policy-1' and p['mode']=='pilot' and p['signature_suite']==[ALG] and set(p['keys'])==set(c)==set(ROLES),'pilot policy / fixed roles / suite')
    check(len({p['keys'][role][ALG] for role in ROLES})==3,'three distinct public keys')
    with zipfile.ZipFile(ROOT/'V.zip') as z:
        check(z.testzip() is None and len(z.namelist())==len(set(z.namelist())),'V ZIP CRC / unique members')
        manifest=dict((n,h) for h,n in (s.split('  ',1) for s in z.read('V/SHA256SUMS.txt').decode().splitlines()))
        check(set(z.namelist())=={'V/'+n for n in manifest}|{'V/SHA256SUMS.txt'} and all(hashlib.sha256(z.read('V/'+n)).hexdigest()==h for n,h in manifest.items()),'V internal manifest (7 files)')
        check(hashlib.sha256(z.read('V/qv2.py')).hexdigest()==p['verifier_sha256'],'V verifier source bound by policy')
    with tempfile.TemporaryDirectory() as td:
        t=pathlib.Path(td); exe=shutil.which('openssl'); need(exe,'OpenSSL required')
        env=os.environ.copy()
        for k in ('OPENSSL_CONF','OPENSSL_CONF_INCLUDE','OPENSSL_MODULES','OPENSSL_ENGINES'): env.pop(k,None)
        ver=subprocess.check_output([exe,'version'],env=env,text=True).strip()
        def verify(key,sig,msg):
            (t/'public.der').write_bytes(key); (t/'sig').write_bytes(sig); (t/'message').write_bytes(msg)
            return subprocess.run([exe,'pkeyutl','-provider','default','-verify','-pubin','-inkey','public.der','-keyform','DER','-in','message','-sigfile','sig'],cwd=t,env=env,capture_output=True,timeout=30).returncode==0
        for role in ROLES:
            obj=c[role]; s=obj['statement']; key=bytes.fromhex(p['keys'][role][ALG]); sig=bytes.fromhex(obj['signatures'][ALG]); msg=DOMAIN+canon(s)
            check(set(obj)=={'statement','signatures'} and set(s)=={'role','policy_sha512','result'} and set(obj['signatures'])=={ALG} and s['role']==role and s['policy_sha512']==POLICY and key.startswith(PREFIX) and len(key)==82 and len(sig)==29792,role+' role / DER / domain inputs')
            check(verify(key,sig,msg),role+' genuine SLH-DSA signature')
            check(not verify(key,sig,msg+b'!'),role+' altered message rejected')
            check(not verify(key,bytes([sig[0]^1])+sig[1:],msg),role+' altered signature rejected')
            other=next(x for x in ROLES if x!=role)
            check(not verify(bytes.fromhex(p['keys'][other][ALG]),sig,msg),role+' wrong role key rejected')
    check(c['issuer']['statement']['result']=={'runner_sha512':sha512(c['runner']),'reviewer_sha512':sha512(c['reviewer'])},'issuer binds full runner and reviewer attestations')
    math=math_model()
    check(math==c['reviewer']['statement']['result']==c['runner']['statement']['result']['local_claim'],'public 3+1 rules reconstructed and match both signed local claims')
    check(c['runner']['statement']['result']['global_states']==math['states'] and c['runner']['statement']['result']['global_group']==math['conditional_group'],'signed global summary agrees on states/group (not full replay)')
    check(p['archive_sha256']==o['contentHash'][2:] and p['anchor_block']==o['blockHash'] and p['anchor_height']==o['blockNumber'] and p['previous_tx']==o['transactionHash']==r['previousTx'],'historical Q-0000 references consistent')
    payload=bytes.fromhex(a['payload_hex'][2:]); obj={'bundle_sha512':BUNDLE,'policy_sha512':POLICY,'name':'Q-0000-SLH','previous_tx':o['transactionHash'],'scope':'local-pilot'}
    check(payload==b'LUCINETA/V/SLH/ANCHOR/1:'+canon(obj) and len(payload)==a['payload_bytes']==444,'exact 444-byte second remark reconstructed')
    check(b2(payload)==a['expected_remark_event_hash']==r['eventHash'],'second Remarked BLAKE2b-256 recomputed')
    check(o['genesis']==r['genesis']==p['genesis']==a['genesis']==v['windows_rpc']['genesis'] and o['address']==r['address']==a['address'],'genesis / recorded signer consistent')
    for receipt,cp in zip((o,r),v['windows_rpc']['checkpoints']):
        check(receipt['blockNumber']==cp['block'] and receipt['blockHash']==cp['blockHash'] and receipt['extrinsicIndex']==cp['extrinsicIndex'] and receipt['transactionHash']==cp['transactionHash'] and cp['payloadMatches'] is True and receipt['remarkedMatch'] is True and receipt['extrinsicSuccess'] is True and v['windows_rpc']['finalizedHeight']>=receipt['finalizedHeight']>=receipt['blockNumber'],receipt['name']+' Pi/Windows report agreement (not RPC)')
    f=v['fees_qtc_from_operator_event_logs']; check(Decimal(f['Q-0000'])+Decimal(f['Q-0000-SLH'])==Decimal(f['total']) and Decimal(f['Q-0000-SLH'])==(Decimal(934251029)-17500000)/10**12,'recorded fee arithmetic')
    check(o['name']=='Q-0000' and o['status']=='FINALIZED_VERIFIED' and r['name']==p['name']==a['name']=='Q-0000-SLH' and r['scope']=='local-pilot' and r['status']=='FINALIZED_PILOT_COMMITMENT','historical receipt names and recorded status')
    vr=v['v_result']; check(vr['status']=='LOCAL_REPRODUCED_NOT_AUTHORIZED' and vr['offline_signatures_verified'] is True and vr['certificate_sha512']==BUNDLE and vr['archive_sha3_512']==p['archive_sha3_512'] and vr['signature_suite']==[ALG] and vr['scope']==p['rule'] and vr['anchor_reference']=={'genesis':p['genesis'],'height':p['anchor_height'],'block':p['anchor_block'],'transaction':p['previous_tx']},'historical V report bound to same policy, archive and bundle')
    check(r['anchorAuthorized'] is False and r['independenceVerified'] is False and v['external_explorer_verified'] is False and v['v_result']['chain_verified'] is False and vr['independence_verified'] is False and vr['anchor_authorized'] is False and v['windows_rpc']['event_decoding_repeated'] is False,'no promotion of pilot scope or external verification')
    return {'status':'PUBLIC_DIAGNOSTIC_PASS','openssl':ver,'checks':checks,'check_count':len(checks),'math':math,'signature_bytes_each':29792,'signature_bytes_total':89376,'payload_bytes':len(payload),'bundle_bytes':len(canon(b)),'actual_fee_qtc_from_operator_logs':f['total'],'limitations':['No network/RPC queried. Receipt consistency is not proof of chain finality.','No private archive, so archive bytes and full runner replay/60-test suite not checked here.','Same OpenSSL provider family; not an independent cryptographic implementation audit.','Public key identity, custody and organizational independence not established.','Original remark bytes and raw signed extrinsics not supplied.']}

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__); parser.add_argument('--json',action='store_true'); args=parser.parse_args()
    try: result=run()
    except (ValueError, KeyError, OSError, subprocess.SubprocessError) as e: raise SystemExit('FAIL: '+str(e))
    if args.json: print(json.dumps(result,indent=2))
    else:
        for n in result['checks']: print('PASS | '+n)
        print(json.dumps(result['math'],indent=2)); print(result['status']); print('SCOPE | public offline diagnostic; chain observations and full replay scope: RELEASE-NOTES.md')
