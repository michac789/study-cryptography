import hashlib, struct, math
def primes(n):
    p=[];k=2
    while len(p)<n:
        if all(k%q for q in p): p.append(k)
        k+=1
    return p
P=primes(64)
def frac(x): return int((x-math.floor(x))*2**32)
IV=[frac(math.sqrt(p)) for p in P[:8]]
K=[frac(p**(1/3)) for p in P]
print("IV", [f"{x:08x}" for x in IV]); print("K0..3",[f"{x:08x}" for x in K[:4]])
R=lambda x,n:((x>>n)|(x<<(32-n)))&0xffffffff
def pad(m):
    L=len(m)*8
    m=m+b'\x80'
    while len(m)%64!=56: m+=b'\x00'
    return m+struct.pack('>Q',L)
def f(H,blk):
    W=list(struct.unpack('>16I',blk))
    for i in range(16,64):
        s0=R(W[i-15],7)^R(W[i-15],18)^(W[i-15]>>3); s1=R(W[i-2],17)^R(W[i-2],19)^(W[i-2]>>10)
        W.append((W[i-16]+s0+W[i-7]+s1)&0xffffffff)
    a,b,c,d,e,f_,g,h=H
    for i in range(64):
        S1=R(e,6)^R(e,11)^R(e,25); ch=(e&f_)^(~e&g); t1=(h+S1+ch+K[i]+W[i])&0xffffffff
        S0=R(a,2)^R(a,13)^R(a,22); mj=(a&b)^(a&c)^(b&c); t2=(S0+mj)&0xffffffff
        h,g,f_,e,d,c,b,a=g,f_,e,(d+t1)&0xffffffff,c,b,a,(t1+t2)&0xffffffff
    return [(x+y)&0xffffffff for x,y in zip(H,[a,b,c,d,e,f_,g,h])]
def sha(m,H=IV):
    p=pad(m); H=list(H)
    for i in range(0,len(p),64): H=f(H,p[i:i+64])
    return b''.join(struct.pack('>I',x) for x in H)
for m in [b'',b'abc',b'a'*55,b'a'*56,b'a'*64,b'a'*119,b'a'*120]:
    assert sha(m)==hashlib.sha256(m).digest()
    print(len(m),"bytes ->",len(pad(m))//64,"blocks; formula",(len(m)+8)//64+1)
p=pad(b'abc'); print("abc padded:",p.hex())
print("sha256(abc)",sha(b'abc').hex())
# length extension demo
secret=b'k3y-secret-16byt'; msg=b'amount=10'
tag=hashlib.sha256(secret+msg).digest()
glue=pad(secret+msg)[len(secret+msg):]
ext=b'&amount=1000000'
state=list(struct.unpack('>8I',tag))
forged_msg=secret+msg+glue+ext
# continue: pad ext with total length
total=len(secret+msg+glue)+len(ext)
tail=ext+b'\x80'
while (total+len(tail)-len(ext))%64!=56 and False: pass
p2=pad(b'x'*total)[total:]  # padding for total length
blk=ext+p2
H=state
for i in range(0,len(blk),64): H=f(H,blk[i:i+64])
forged=b''.join(struct.pack('>I',x) for x in H)
print("ext works:",forged==hashlib.sha256(forged_msg).digest(), "glue len",len(glue), glue.hex())
