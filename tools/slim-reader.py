"""
Makes the text reader small enough for a phone, from 31 MB to 6 MB: only Latin letters, and weights in 8 bits.
The networks are PP-OCRv6 small from PaddleOCR (Apache 2.0), as they come in the rapidocr package on PyPI.
python3 tools/slim-reader.py <rapidocr>/models public/reader     (needs: pip install rapidocr onnx numpy)
"""
import sys,numpy as np,onnx
from onnx import numpy_helper as H,helper as h,version_converter as vc,TensorProto as T
src,out=sys.argv[1:3]
def slim(name,rec):
    m=onnx.load(f'{src}/{name}.onnx'); chars=None
    if rec:
        c=[k for k in m.metadata_props if k.key=='character'][0].value.split('\n')
        ok=lambda s:len(s)==1 and (0x20<ord(s)<0x7f or 0xa1<=ord(s)<0x180 or s in '–—‘’“”•…€™½¼¾⅓⅔†‡')
        # 0 is "nothing here", then every character, then the space
        W=[t for t in m.graph.initializer if t.name=='linear_8.w_0'][0]; B=[t for t in m.graph.initializer if t.name=='linear_8.b_0'][0]
        w,b=H.to_array(W),H.to_array(B); print(len(c),w.shape,b.shape,repr(c[:3]),repr(c[-3:]))
        keep=[0]+[i+1 for i,s in enumerate(c) if ok(s)]+[w.shape[1]-1]
        chars=[c[i-1] for i in keep[1:-1]]+[' ']
        W.CopyFrom(H.from_array(w[:,keep].copy(),W.name)); B.CopyFrom(H.from_array(b[...,keep].copy(),B.name)); print('kept',len(keep),''.join(chars))
        del m.metadata_props[:]
    del m.graph.value_info[:]
    for d in m.graph.output[0].type.tensor_type.shape.dim: d.Clear() # the sizes are worked out again
    m=vc.convert_version(m,13); g=m.graph; used={}
    for n in g.node:
        for k,i in enumerate(n.input): used.setdefault(i,[]).append((n.op_type,k))
    add=[]
    for t in list(g.initializer):
        a=H.to_array(t)
        if a.dtype!=np.float32 or a.size<1024 or a.ndim<2: continue
        ax=1 if used[t.name][0][0] in('MatMul','ConvTranspose') else 0
        s=np.abs(a).max(axis=tuple(i for i in range(a.ndim) if i!=ax)); s=np.where(s==0,1,s).astype(np.float32)/127
        q=np.clip(np.round(a/s.reshape([-1 if i==ax else 1 for i in range(a.ndim)])),-127,127).astype(np.int8)
        n=t.name; g.initializer.remove(t)
        g.initializer.extend([H.from_array(q,n+'_q'),H.from_array(s,n+'_s'),H.from_array(np.zeros(len(s),np.int8),n+'_z')])
        add.append(h.make_node('DequantizeLinear',[n+'_q',n+'_s',n+'_z'],[n],axis=ax))
    nodes=add+list(g.node); del g.node[:]; g.node.extend(nodes); del g.value_info[:]
    onnx.checker.check_model(m); onnx.save(m,f'{out}/{"read" if rec else "find"}.onnx')
    if chars: open(f'{out}/letters.json','w').write(__import__('json').dumps(chars,ensure_ascii=False))
slim('PP-OCRv6_rec_small',True); slim('PP-OCRv6_det_small',False)
