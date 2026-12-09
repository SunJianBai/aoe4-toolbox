"""Recover a saved overlay only when its drag bar is no longer reachable."""


def _intersection(a,b):
    x,y,w,h=a;sx,sy,sw,sh=b
    return max(0,min(x+w,sx+sw)-max(x,sx)),max(0,min(y+h,sy+sh)-max(y,sy))


def reachable_geometry(rect,screens,preferred=None):
    screens=[tuple(s) for s in screens if s[2]>0 and s[3]>0]
    rect=tuple(rect)
    if not screens:return rect
    x,y,w,h=rect
    # Merely seeing one pixel of a window is not enough to retrieve it. Its
    # header needs a useful drag area; negative X/Y can be perfectly legitimate.
    header=(x,y,w,min(40,h))
    for screen in screens:
        iw,ih=_intersection(header,screen)
        if w<=screen[2] and h<=screen[3] and iw>=min(120,w) and ih>=min(24,h):return rect
    target=tuple(preferred) if preferred is not None and tuple(preferred) in screens else screens[0]
    sx,sy,sw,sh=target
    w=max(1,min(w,sw));h=max(1,min(h,sh))
    # Recover near the center of the chosen monitor; do not pin to an obsolete
    # virtual desktop's origin or discard valid secondary-monitor placements.
    return sx+(sw-w)//2,sy+(sh-h)//3,w,h
