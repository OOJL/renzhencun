#!/usr/bin/env python3
"""Phase 1 patch for the two verified native builds of user's supplied APK."""
import zipfile,struct,hashlib,os,copy,subprocess,datetime,json,argparse
from content_patch import ASSET, patch_asset
from pathlib import Path
from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import serialization,hashes
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography import x509
from cryptography.x509.oid import NameOID
SRC=WORK=OUT=None
PHASE=2
REPORT={}
ORIGINAL_SHA='c13c18b0354d491c430b1f7d9c891ff27cd8afa73c8ce8e73f41ec26377c4191'
# Verified against the original disassembly; preserve every unmodified entry.
patches={
 'lib/arm64-v8a/libil2cpp.so':[
  (0xfa0e6c,'1f750071','1f8d0171','CheckMaxLevel: compare 29 -> 99'),
  (0xfa0db4,'1f750071','1f8d0171','GetLevelUpCost: compare 29 -> 99'),
  # b.ne exit ending logic -> b exit ending logic. Branch to same original target.
  (0xf781b8,'81080054','44000014','GameForm._update: skip fixed-year ending branch')
 ],
 'lib/armeabi-v7a/libil2cpp.so':[
  (0xd85240,'1d0051e3','630051e3','CheckMaxLevel: compare 29 -> 99'),
  (0xd85188,'1d0051e3','630051e3','GetLevelUpCost: compare 29 -> 99'),
  (0xd56d30,'4b00001a','4b0000ea','GameForm._update: skip fixed-year ending branch')
 ],
 'assets/bin/Data/Managed/Metadata/global-metadata.dat':[
  (0x22c830+76061,'1e000000','64000000','MAX_LEVEL literal: 30 -> 100')
 ]
}
def u32(x):return struct.pack('<I',x)
def u64(x):return struct.pack('<Q',x)
def lp(x):return u32(len(x))+x
def sha(b):return hashlib.sha256(b).hexdigest()
def repack(src,dst,transform=None,drop_signatures=False):
 with zipfile.ZipFile(src) as zi,zipfile.ZipFile(dst,'w',allowZip64=False) as zo:
  for inf in zi.infolist():
   if drop_signatures and inf.filename.upper().startswith('META-INF/') and inf.filename.upper().endswith(('.SF','.RSA','.DSA','.EC','MANIFEST.MF')):continue
   buf=zi.read(inf)
   if transform:buf=transform(inf.filename,buf)
   new=copy.copy(inf)
   # The original APK extracts its compressed native libraries. Keep stored entries four-byte aligned.
   pos=zo.fp.tell();new.extra=b''
   if inf.compress_type==zipfile.ZIP_STORED:
    base=pos+30+len(inf.filename.encode('utf-8'))
    pad=(-base-4)%4
    if base%4:new.extra=struct.pack('<HH',0xd935,pad)+b'\0'*pad
   zo.writestr(new,buf)
  zo.comment=zi.comment
def apply(n,buf):
 if n==ASSET and PHASE>=2:return patch_asset(buf,REPORT)
 if n not in patches:return buf
 b=bytearray(buf)
 for offset,old,new,desc in patches[n]:
  old=bytes.fromhex(old);new=bytes.fromhex(new)
  assert len(old)==len(new) and b[offset:offset+len(old)]==old,(n,hex(offset),b[offset:offset+len(old)].hex(),desc)
  b[offset:offset+len(old)]=new
 return bytes(b)
def key_load():
 p=WORK/'private_test_signing.p12';pw=os.environ['APK_KEY_PASSWORD'].encode()
 if not p.exists():
  key=rsa.generate_private_key(public_exponent=65537,key_size=2048)
  name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'AIBO development signing test')])
  now=datetime.datetime.now(datetime.timezone.utc)
  cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(now-datetime.timedelta(days=1)).not_valid_after(now+datetime.timedelta(days=3650)).sign(key,hashes.SHA256())
  p.write_bytes(pkcs12.serialize_key_and_certificates(b'aibo-test',key,cert,None,serialization.BestAvailableEncryption(pw)))
  p.chmod(0o600)
 key,cert,_=pkcs12.load_key_and_certificates(p.read_bytes(),pw)
 return p,pw,key,cert
def eocd(b):
 p=b.rfind(b'PK\x05\x06',max(0,len(b)-65557))
 assert p>=0
 cd=struct.unpack_from('<I',b,p+16)[0]
 assert p+22+struct.unpack_from('<H',b,p+20)[0]==len(b)
 return p,cd
def content_digest(sections):
 ds=[]
 for sec in sections:
  for i in range(0,len(sec),1048576):
   chunk=sec[i:i+1048576]
   ds.append(hashlib.sha256(b'\xa5'+u32(len(chunk))+chunk).digest())
 return hashlib.sha256(b'\x5a'+u32(len(ds))+b''.join(ds)).digest()
def v2_sign(plain,key,cert):
 e,cd=eocd(plain)
 assert plain[cd:cd+4]==b'PK\x01\x02'
 digest=content_digest([plain[:cd],plain[cd:e],plain[e:]])
 pub=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
 cder=cert.public_bytes(serialization.Encoding.DER)
 alg=u32(0x0103) # RSA PKCS#1 v1.5 SHA-256
 signed=lp(lp(alg+lp(digest)))+lp(lp(cder))+lp(b'')
 signature=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
 value=lp(lp(lp(signed)+lp(lp(alg+lp(signature)))+lp(pub)))
 pair=u64(len(value)+4)+u32(0x7109871a)+value
 total=len(pair)+24
 block=u64(total)+pair+u64(total)+b'APK Sig Block 42'
 end=bytearray(plain[e:]);struct.pack_into('<I',end,16,cd+len(block))
 return plain[:cd]+block+plain[cd:e]+end
def verify_v2(b):
 e,cd=eocd(b);assert b[cd-16:cd]==b'APK Sig Block 42'
 size=struct.unpack_from('<Q',b,cd-24)[0];start=cd-size-8;assert struct.unpack_from('<Q',b,start)[0]==size
 p=start+8;plen=struct.unpack_from('<Q',b,p)[0];assert struct.unpack_from('<I',b,p+8)[0]==0x7109871a
 value=b[p+12:p+8+plen]
 def readlp(d,i=0):
  n=struct.unpack_from('<I',d,i)[0];assert i+4+n<=len(d)
  return d[i+4:i+4+n],i+4+n
 signers,j=readlp(value);assert j==len(value)
 signer,j=readlp(signers);assert j==len(signers)
 signed,j=readlp(signer);signatures,j=readlp(signer,j);pub,j=readlp(signer,j);assert j==len(signer)
 digests,j=readlp(signed);certs,j=readlp(signed,j);attrs,j=readlp(signed,j);assert j==len(signed)
 dr,j=readlp(digests);assert dr[:4]==u32(0x0103);dig,j=readlp(dr,4)
 cert_der,j=readlp(certs)
 sr,j=readlp(signatures);assert sr[:4]==u32(0x0103);sig,j=readlp(sr,4)
 end=bytearray(b[e:]);struct.pack_into('<I',end,16,start)
 expected=content_digest([b[:start],b[cd:e],end]);assert expected==dig
 c=x509.load_der_x509_certificate(cert_der);assert c.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==pub
 c.public_key().verify(sig,signed,padding.PKCS1v15(),hashes.SHA256())
 return c.fingerprint(hashes.SHA256()).hex()
def main():
 global SRC,WORK,OUT,PHASE
 parser=argparse.ArgumentParser();parser.add_argument('input',type=Path);parser.add_argument('output',type=Path);parser.add_argument('--work',type=Path,required=True);parser.add_argument('--phase',type=int,choices=[1,2],default=2);args=parser.parse_args()
 SRC,OUT,WORK,PHASE=args.input,args.output,args.work,args.phase
 WORK.mkdir(parents=True,exist_ok=True);OUT.parent.mkdir(parents=True,exist_ok=True)
 assert sha(SRC.read_bytes())==ORIGINAL_SHA,'Unrecognized APK version'
 unsigned=WORK/'unsigned.apk';signed=WORK/'v1.apk';aligned=WORK/'aligned.apk'
 repack(SRC,unsigned,apply,True)
 p,pw,key,cert=key_load()
 subprocess.run(['java','-m','jdk.jartool/sun.security.tools.jarsigner.Main','-keystore',str(p),'-storetype','PKCS12','-storepass',pw.decode(),'-sigalg','SHA256withRSA','-digestalg','SHA-256','-signedjar',str(signed),str(unsigned),'aibo-test'],check=True)
 repack(signed,aligned)
 OUT.write_bytes(v2_sign(aligned.read_bytes(),key,cert))
 fingerprint=verify_v2(OUT.read_bytes())
 with zipfile.ZipFile(SRC) as a,zipfile.ZipFile(OUT) as o:
  assert o.testzip() is None
  modified=[]
  for n in a.namelist():
   if n.upper().startswith('META-INF/') and n.upper().endswith(('.SF','.RSA','.DSA','.EC','MANIFEST.MF')):continue
   assert o.read(n)==apply(n,a.read(n)),n
   if a.read(n)!=o.read(n):modified.append(n)
  assert set(modified)==set(patches)|({ASSET} if PHASE>=2 else set())
 print(json.dumps(REPORT,ensure_ascii=False))
 print('verified v2 signature, all ZIP entries, exact changes:',modified,'certificate',fingerprint,'sha256',sha(OUT.read_bytes()),'bytes',OUT.stat().st_size)
if __name__=='__main__':main()
