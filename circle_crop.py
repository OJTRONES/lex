import sys, json, os, time, subprocess, shutil
from PIL import Image, ImageDraw

OUT = '/tmp/lex_circle.png'
CTX = '/tmp/lex_circle_ctx.png'
TXT = '/tmp/lex_circle.txt'
META = '/tmp/lex_circle.json'

try:
    img_path, pts_path = sys.argv[1], sys.argv[2]
    d = json.load(open(pts_path))
    pts, dw, dh = d['pts'], d['w'], d['h']
    im = Image.open(img_path).convert('RGB')
    sx, sy = im.width / dw, im.height / dh
    P = [(x * sx, y * sy) for x, y in pts]
    xs = [p[0] for p in P]
    ys = [p[1] for p in P]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    pad = max(12, 0.06 * max(x1 - x0, y1 - y0))
    x0 = max(0, int(x0 - pad)); y0 = max(0, int(y0 - pad))
    x1 = min(im.width, int(x1 + pad)); y1 = min(im.height, int(y1 + pad))
    if x1 - x0 < 8 or y1 - y0 < 8:
        sys.exit(0)

    ctx = im.copy()
    ImageDraw.Draw(ctx).line(P + [P[0]], fill=(0, 220, 255), width=4)
    ctx.save(CTX)

    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).polygon(P, fill=255)
    sel = im
    crop = sel.crop((x0, y0, x1, y1))
    m = max(crop.size)
    if m < 300:
        f = 2 if m >= 150 else 3
        crop = crop.resize((crop.width * f, crop.height * f), Image.LANCZOS)
    crop.save(OUT)

    try:
        os.remove(TXT)
    except OSError:
        pass
    meta = {
        't': time.time(),
        'bbox': [round(x0 / sx), round(y0 / sy), round(x1 / sx), round(y1 / sy)],
        'crop': OUT,
        'context': CTX,
        'screen': [dw, dh],
    }
    tmp = META + '.tmp'
    json.dump(meta, open(tmp, 'w'))
    os.replace(tmp, META)

    if shutil.which('tesseract'):
        try:
            r = subprocess.run(['tesseract', OUT, 'stdout', '--psm', '6'],
                               capture_output=True, text=True, timeout=20)
            t = r.stdout.strip()
            if t:
                open(TXT, 'w').write(t)
        except Exception:
            pass
except SystemExit:
    raise
except Exception as e:
    sys.stderr.write('circle_crop: %s\n' % e)
