"""Poly Haven（CC0）の素材を取ってくる。使い方: python3 ph.py model_id ... / python3 ph.py tex:texture_id ..."""
import json, os, sys, urllib.request
CACHE = os.environ.get('PH_CACHE', '/tmp/claude-0/s/811223654967/scratchpad/ph')
UA = {'User-Agent': 'asset-fetch/1.0'}

def _get(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()

def _files(aid):
    p = f'{CACHE}/_meta/{aid}.json'
    if not os.path.exists(p):
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'wb').write(_get(f'https://api.polyhaven.com/files/{aid}'))
    return json.load(open(p))

def _save(url, path):
    if not os.path.exists(path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        data = _get(url)
        open(path + '.part', 'wb').write(data); os.replace(path + '.part', path)
    return path

def model(aid, res='1k'):
    """glTF を保存してパスを返す"""
    g = _files(aid)['gltf'][res]['gltf']
    base = f'{CACHE}/models/{aid}'
    for rel, f in g.get('include', {}).items():
        _save(f['url'], f'{base}/{rel}')
    return _save(g['url'], f'{base}/{aid}.gltf')

def texture(aid, res='1k'):
    """{'diff':path,'nor':path,'rough':path} を返す（あるものだけ）"""
    fs = _files(aid); out = {}
    for key, names in {'diff': ['Diffuse', 'diffuse', 'Color'], 'nor': ['nor_gl'], 'rough': ['Rough', 'rough']}.items():
        for n in names:
            if n in fs and res in fs[n]:
                f = fs[n][res]; ext = 'jpg' if 'jpg' in f else 'png'
                out[key] = _save(f[ext]['url'], f'{CACHE}/tex/{aid}/{key}.{ext}'); break
    return out

if __name__ == '__main__':
    for a in sys.argv[1:]:
        print(a, texture(a[4:]) if a.startswith('tex:') else model(a))
