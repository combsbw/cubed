import math
def hexpts(cx,cy,R,rot):
    # isometric cube silhouette: vertices at angles 90+60k (pointy top), rotated
    return [(cx+R*math.cos(math.radians(-90+60*k+rot)), cy+R*math.sin(math.radians(-90+60*k+rot))) for k in range(6)]
def cube_paths(cx,cy,R,rot):
    v=hexpts(cx,cy,R,rot)
    hexd='M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in v)+' Z'
    # Y edges from centre to vertices 5 (upper-left), 1 (upper-right), 3 (bottom)
    yd=' '.join(f'M{cx:.1f} {cy:.1f} L{v[k][0]:.1f} {v[k][1]:.1f}' for k in (5,1,3))
    faces=[ [v[0],v[1],(cx,cy),v[5]], [v[5],(cx,cy),v[3],v[4]], [(cx,cy),v[1],v[2],v[3]] ]
    fd=['M'+' L'.join(f'{x:.1f} {y:.1f}' for x,y in f)+' Z' for f in faces]
    return hexd,yd,fd
def svg(size=512, maskable=False, small=False):
    cx,cy=256,258
    R=150 if maskable else 178
    out=[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="{size}" height="{size}">',
    '<defs><radialGradient id="bg" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#1a1d27"/><stop offset="1" stop-color="#06070a"/></radialGradient>',
    '<radialGradient id="vd" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#000"/><stop offset=".55" stop-color="#030305"/><stop offset="1" stop-color="#151925"/></radialGradient>',
    '<linearGradient id="rim" x1="0.15" y1="0" x2="0.85" y2="1"><stop offset="0" stop-color="#ffe14d"/><stop offset=".55" stop-color="#ff9a1f"/><stop offset="1" stop-color="#ff4d2e"/></linearGradient>',
    '<radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffd500" stop-opacity=".0"/><stop offset=".7" stop-color="#ffb000" stop-opacity=".0"/><stop offset=".86" stop-color="#ff9a1f" stop-opacity=".22"/><stop offset="1" stop-color="#ff9a1f" stop-opacity="0"/></radialGradient></defs>']
    out.append(f'<rect width="512" height="512" {"" if maskable else "rx=\"112\""} fill="url(#bg)"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{R*1.22:.0f}" fill="url(#glow)"/>')
    hexd,yd,fd=cube_paths(cx,cy,R,0)
    shades=['#1d2230','#151925','#10131b']
    for d,c in zip(fd,shades): out.append(f'<path d="{d}" fill="{c}"/>')
    # the void: receding, slowly twisting cube outlines
    steps=[0.8,0.63,0.49,0.37,0.27,0.19]
    vhex,_,_=cube_paths(cx,cy,R*0.9,0)
    out.append(f'<path d="{vhex}" fill="url(#vd)" opacity=".92"/>')
    for i,s in enumerate(steps):
        h,y,_=cube_paths(cx,cy,R*s,(i+1)*9)
        op=0.85*(1-i/len(steps))**1.3+0.06
        w=max(1.6,7*(s**1.2))
        out.append(f'<path d="{h}" fill="none" stroke="url(#rim)" stroke-width="{w:.1f}" stroke-linejoin="round" stroke-linecap="round" opacity="{op:.2f}"/>')
    out.append(f'<circle cx="{cx}" cy="{cy}" r="{R*0.13:.1f}" fill="#000"/>')
    out.append(f'<path d="{hexd} {yd}" fill="none" stroke="url(#rim)" stroke-width="{13 if not small else 20}" stroke-linejoin="round" stroke-linecap="round"/>')
    out.append('</svg>')
    return '\n'.join(out)
open('icon.svg','w').write(svg())
open('maskable.svg','w').write(svg(maskable=True))
open('small.svg','w').write(svg(small=True))
