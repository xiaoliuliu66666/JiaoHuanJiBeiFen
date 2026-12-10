# -*- coding: utf-8 -*-
"""任务栏托盘图标（Windows 原生 Win32，不依赖第三方 GUI 库）。

用法：
    import tray
    tray.start({"open": fn, "backup": fn, "zip": fn, "quit": fn}, tip=fn)
    tray.notify("标题", "内容")
    tray.hide_console() / tray.show_console()

tip 回调返回 (文字, 是否忙)：忙时托盘悬浮提示显示「备份中 2/10 · 设备名」，
菜单顶部多一行「备份进度 2/10」并禁用「立即全部备份」。
非 Windows 或初始化失败时全部静默降级，不影响主程序。
"""

import os
import threading
import time
import ctypes
import ctypes.wintypes as wt

_IS_WIN = (os.name == "nt")

WM_DESTROY = 0x0002
WM_CLOSE = 0x0010
WM_NULL = 0x0000
WM_APP = 0x8000
WM_TRAY = WM_APP + 1
WM_TIP_REFRESH = WM_APP + 2

NIM_ADD = 0
NIM_MODIFY = 1
NIM_DELETE = 2

NIF_MESSAGE = 0x01
NIF_ICON = 0x02
NIF_TIP = 0x04
NIF_INFO = 0x10

NIIF_INFO = 0x01
NIIF_WARNING = 0x02

MF_STRING = 0x00
MF_SEPARATOR = 0x0800
MF_GRAYED = 0x01
MF_DEFAULT = 0x1000
TPM_RIGHTBUTTON = 0x0002
TPM_RETURNCMD = 0x0100
TPM_NONOTIFY = 0x0080

ID_OPEN = 1001
ID_BACKUP = 1002
ID_ZIP = 1003
ID_CONSOLE = 1004
ID_QUIT = 1005

WM_RBUTTONUP = 0x0205
WM_LBUTTONDBLCLK = 0x0203
WM_CONTEXTMENU = 0x007B

SW_HIDE = 0
SW_SHOW = 5

WNDPROC = ctypes.WINFUNCTYPE(ctypes.c_ssize_t, wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM)


class WNDCLASSEXW(ctypes.Structure):
    _fields_ = [
        ("cbSize", wt.UINT), ("style", wt.UINT), ("lpfnWndProc", WNDPROC),
        ("cbClsExtra", ctypes.c_int), ("cbWndExtra", ctypes.c_int),
        ("hInstance", wt.HINSTANCE), ("hIcon", wt.HICON), ("hCursor", wt.HANDLE),
        ("hbrBackground", wt.HBRUSH), ("lpszMenuName", wt.LPCWSTR),
        ("lpszClassName", wt.LPCWSTR), ("hIconSm", wt.HICON),
    ]


class NOTIFYICONDATAW(ctypes.Structure):
    _fields_ = [
        ("cbSize", wt.DWORD), ("hWnd", wt.HWND), ("uID", wt.UINT), ("uFlags", wt.UINT),
        ("uCallbackMessage", wt.UINT), ("hIcon", wt.HICON), ("szTip", wt.WCHAR * 128),
        ("dwState", wt.DWORD), ("dwStateMask", wt.DWORD), ("szInfo", wt.WCHAR * 256),
        ("uVersion", wt.UINT), ("szInfoTitle", wt.WCHAR * 64), ("dwInfoFlags", wt.DWORD),
    ]


class ICONINFO(ctypes.Structure):
    _fields_ = [("fIcon", wt.BOOL), ("xHotspot", wt.DWORD), ("yHotspot", wt.DWORD),
                ("hbmMask", wt.HBITMAP), ("hbmColor", wt.HBITMAP)]


class BITMAPINFOHEADER(ctypes.Structure):
    _fields_ = [("biSize", wt.DWORD), ("biWidth", wt.LONG), ("biHeight", wt.LONG),
                ("biPlanes", wt.WORD), ("biBitCount", wt.WORD),
                ("biCompression", wt.DWORD), ("biSizeImage", wt.DWORD),
                ("biXPelsPerMeter", wt.LONG), ("biYPelsPerMeter", wt.LONG),
                ("biClrUsed", wt.DWORD), ("biClrImportant", wt.DWORD)]


class BITMAPINFO(ctypes.Structure):
    _fields_ = [("bmiHeader", BITMAPINFOHEADER), ("bmiColors", wt.DWORD * 3)]


u32 = g32 = s32 = k32 = None


def _init_api():
    """64 位下必须声明参数类型，否则 HWND/指针会被截断。"""
    global u32, g32, s32, k32
    if not _IS_WIN:
        return
    u32 = ctypes.windll.user32
    g32 = ctypes.windll.gdi32
    s32 = ctypes.windll.shell32
    k32 = ctypes.windll.kernel32

    u32.RegisterClassExW.argtypes = [ctypes.POINTER(WNDCLASSEXW)]
    u32.RegisterClassExW.restype = wt.WORD
    u32.CreateWindowExW.argtypes = [wt.DWORD, wt.LPCWSTR, wt.LPCWSTR, wt.DWORD,
                                    ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int,
                                    wt.HWND, wt.HMENU, wt.HINSTANCE, ctypes.c_void_p]
    u32.CreateWindowExW.restype = wt.HWND
    u32.DefWindowProcW.argtypes = [wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM]
    u32.DefWindowProcW.restype = ctypes.c_ssize_t
    u32.DestroyWindow.argtypes = [wt.HWND]
    u32.GetMessageW.argtypes = [ctypes.POINTER(wt.MSG), wt.HWND, wt.UINT, wt.UINT]
    u32.GetMessageW.restype = ctypes.c_int
    u32.TranslateMessage.argtypes = [ctypes.POINTER(wt.MSG)]
    u32.DispatchMessageW.argtypes = [ctypes.POINTER(wt.MSG)]
    u32.DispatchMessageW.restype = ctypes.c_ssize_t
    u32.PostMessageW.argtypes = [wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM]
    u32.PostMessageW.restype = wt.BOOL
    u32.CreatePopupMenu.restype = wt.HMENU
    u32.AppendMenuW.argtypes = [wt.HMENU, wt.UINT, wt.UINT, wt.LPCWSTR]
    u32.AppendMenuW.restype = wt.BOOL
    u32.DestroyMenu.argtypes = [wt.HMENU]
    u32.TrackPopupMenu.argtypes = [wt.HMENU, wt.UINT, ctypes.c_int, ctypes.c_int,
                                   ctypes.c_int, wt.HWND, ctypes.c_void_p]
    u32.TrackPopupMenu.restype = ctypes.c_int
    u32.GetCursorPos.argtypes = [ctypes.POINTER(wt.POINT)]
    u32.SetForegroundWindow.argtypes = [wt.HWND]
    u32.ShowWindow.argtypes = [wt.HWND, ctypes.c_int]
    u32.GetDC.argtypes = [wt.HWND]
    u32.GetDC.restype = wt.HDC
    u32.ReleaseDC.argtypes = [wt.HWND, wt.HDC]
    u32.CreateIconIndirect.argtypes = [ctypes.POINTER(ICONINFO)]
    u32.CreateIconIndirect.restype = wt.HICON
    u32.GetIconInfo.argtypes = [wt.HICON, ctypes.POINTER(ICONINFO)]
    u32.GetIconInfo.restype = wt.BOOL

    s32.Shell_NotifyIconW.argtypes = [wt.DWORD, ctypes.POINTER(NOTIFYICONDATAW)]
    s32.Shell_NotifyIconW.restype = wt.BOOL

    g32.CreateDIBSection.argtypes = [wt.HDC, ctypes.POINTER(BITMAPINFO), wt.UINT,
                                     ctypes.POINTER(ctypes.c_void_p), wt.HANDLE, wt.DWORD]
    g32.CreateDIBSection.restype = wt.HBITMAP
    g32.CreateBitmap.argtypes = [ctypes.c_int, ctypes.c_int, wt.UINT, ctypes.c_int, ctypes.c_void_p]
    g32.CreateBitmap.restype = wt.HBITMAP
    g32.DeleteObject.argtypes = [wt.HGDIOBJ]
    g32.DeleteObject.restype = wt.BOOL

    k32.GetModuleHandleW.argtypes = [wt.LPCWSTR]
    k32.GetModuleHandleW.restype = wt.HINSTANCE
    k32.GetConsoleWindow.restype = wt.HWND


class _State(object):
    hwnd = None
    hicon = None
    nid = None
    handlers = {}
    busy = False
    ready = False
    menu_open = False
    _wndproc = None


S = _State()


def _mk_icon(size=32):
    """用代码画图标：深蓝圆角方块 + 三条白色横杠（配置清单意象），无需外部 ico。"""
    bmi = BITMAPINFO()
    bmi.bmiHeader.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    bmi.bmiHeader.biWidth = size
    bmi.bmiHeader.biHeight = -size          # 负数 = 自上而下，行序与绘制一致
    bmi.bmiHeader.biPlanes = 1
    bmi.bmiHeader.biBitCount = 32
    bmi.bmiHeader.biCompression = 0
    bits = ctypes.c_void_p()
    hdc = u32.GetDC(None)
    hbm = g32.CreateDIBSection(hdc, ctypes.byref(bmi), 0, ctypes.byref(bits), None, 0)
    u32.ReleaseDC(None, hdc)
    if not hbm or not bits.value:
        return None
    buf = (ctypes.c_ubyte * (size * size * 4)).from_address(bits.value)
    r0 = max(4, size // 6)
    bg = (37, 99, 235)
    # 三条横杠：(y起, y止, x起, x止) 比例
    bars = [(0.28, 0.38, 0.22, 0.78), (0.45, 0.55, 0.22, 0.70), (0.62, 0.72, 0.22, 0.58)]
    for y in range(size):
        for x in range(size):
            inside = True
            cx, cy = min(x, size - 1 - x), min(y, size - 1 - y)
            if cx < r0 and cy < r0:
                dx, dy = r0 - cx, r0 - cy
                inside = (dx * dx + dy * dy) <= r0 * r0
            if not inside:
                r = g = b = a = 0
            else:
                r, g, b, a = bg[0], bg[1], bg[2], 255
                for y0, y1, x0, x1 in bars:
                    if y0 * size <= y < y1 * size and x0 * size <= x < x1 * size:
                        r = g = b = 255
                        break
            i = (y * size + x) * 4
            buf[i], buf[i + 1], buf[i + 2], buf[i + 3] = b, g, r, a
    mask = g32.CreateBitmap(size, size, 1, 1, None)
    ii = ICONINFO(1, 0, 0, mask, hbm)
    hicon = u32.CreateIconIndirect(ctypes.byref(ii))
    g32.DeleteObject(hbm)
    g32.DeleteObject(mask)
    return hicon


def _tip_text():
    fn = S.handlers.get("tip")
    text, busy = "交换机配置备份中心 运行中", False
    if callable(fn):
        try:
            r = fn()
            if isinstance(r, (tuple, list)) and len(r) == 2:
                text, busy = str(r[0]), bool(r[1])
            elif r:
                text = str(r)
        except Exception:
            pass
    return text[:120] or "交换机配置备份中心 运行中", busy


def _update_nid():
    if not S.ready or not S.nid:
        return
    tip, busy = _tip_text()
    S.busy = busy
    nid = S.nid
    nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP
    nid.szTip = tip
    try:
        s32.Shell_NotifyIconW(NIM_MODIFY, ctypes.byref(nid))
    except Exception:
        pass


def _notify(title, msg, warn=False):
    if not S.ready or not S.nid:
        return
    nid = S.nid
    nid.uFlags = NIF_INFO
    nid.szInfoTitle = (title or "")[:60]
    nid.szInfo = (msg or "")[:250]
    nid.dwInfoFlags = NIIF_WARNING if warn else NIIF_INFO
    try:
        s32.Shell_NotifyIconW(NIM_MODIFY, ctypes.byref(nid))
    except Exception:
        pass


def _progress_short(text):
    for tk in (text or "").split():
        if "/" in tk and tk.replace("/", "").isdigit():
            return tk
    return ""


def _show_menu():
    tip, busy = _tip_text()
    h = u32.CreatePopupMenu()
    if busy:
        u32.AppendMenuW(h, MF_STRING | MF_GRAYED, 0, "备份进度 " + _progress_short(tip))
        u32.AppendMenuW(h, MF_SEPARATOR, 0, None)
    u32.AppendMenuW(h, MF_STRING | MF_DEFAULT, ID_OPEN, "打开管理界面")
    u32.AppendMenuW(h, MF_SEPARATOR, 0, None)
    u32.AppendMenuW(h, MF_STRING | (MF_GRAYED if busy else 0), ID_BACKUP,
                    "立即全部备份（进行中）" if busy else "立即全部备份")
    u32.AppendMenuW(h, MF_STRING, ID_ZIP, "今日打包（生成 ZIP）")
    u32.AppendMenuW(h, MF_SEPARATOR, 0, None)
    u32.AppendMenuW(h, MF_STRING, ID_CONSOLE, "打开运行日志")
    u32.AppendMenuW(h, MF_SEPARATOR, 0, None)
    u32.AppendMenuW(h, MF_STRING, ID_QUIT, "退出程序")
    pt = wt.POINT()
    u32.GetCursorPos(ctypes.byref(pt))
    u32.SetForegroundWindow(S.hwnd)
    cmd = u32.TrackPopupMenu(h, TPM_RIGHTBUTTON | TPM_RETURNCMD | TPM_NONOTIFY,
                             pt.x, pt.y, 0, S.hwnd, None)
    u32.PostMessageW(S.hwnd, WM_NULL, 0, 0)
    u32.DestroyMenu(h)
    if cmd:
        _dispatch(cmd)


def _dispatch(cmd):
    if cmd == ID_CONSOLE:
        fn = S.handlers.get("log")
        if callable(fn):
            threading.Thread(target=_safe_call, args=(fn,), daemon=True).start()
        else:
            show_console()
        return
    name = {ID_OPEN: "open", ID_BACKUP: "backup", ID_ZIP: "zip", ID_QUIT: "quit"}.get(cmd)
    fn = S.handlers.get(name) if name else None
    if callable(fn):
        threading.Thread(target=_safe_call, args=(fn,), daemon=True).start()


def _safe_call(fn):
    try:
        fn()
    except Exception:
        pass


def _wndproc(hwnd, msg, wparam, lparam):
    try:
        if msg == WM_TRAY:
            ev = lparam & 0xFFFF
            if ev in (WM_RBUTTONUP, WM_CONTEXTMENU):
                if not S.menu_open:
                    S.menu_open = True
                    try:
                        _show_menu()
                    finally:
                        S.menu_open = False
            elif ev == WM_LBUTTONDBLCLK:
                _dispatch(ID_OPEN)
            return 0
        if msg == WM_TIP_REFRESH:
            _update_nid()
            return 0
        if msg == WM_CLOSE:
            return 0
        if msg == WM_DESTROY:
            return 0
    except Exception:
        pass
    try:
        return u32.DefWindowProcW(hwnd, msg, wparam, lparam)
    except Exception:
        return 0


def _remove():
    if S.nid and S.ready:
        try:
            s32.Shell_NotifyIconW(NIM_DELETE, ctypes.byref(S.nid))
        except Exception:
            pass
    S.ready = False


def _poller():
    last = ""
    while S.ready:
        try:
            tip, _b = _tip_text()
            if tip != last:
                last = tip
                if S.hwnd:
                    u32.PostMessageW(S.hwnd, WM_TIP_REFRESH, 0, 0)
        except Exception:
            pass
        time.sleep(1.0)


def _loop():
    msg = wt.MSG()
    while True:
        try:
            r = u32.GetMessageW(ctypes.byref(msg), None, 0, 0)
        except Exception:
            break
        if r in (0, -1):
            break
        try:
            u32.TranslateMessage(ctypes.byref(msg))
            u32.DispatchMessageW(ctypes.byref(msg))
        except Exception:
            pass


def _run():
    hinst = k32.GetModuleHandleW(None)
    wc = WNDCLASSEXW()
    wc.cbSize = ctypes.sizeof(WNDCLASSEXW)
    wc.style = 0
    S._wndproc = WNDPROC(_wndproc)
    wc.lpfnWndProc = S._wndproc
    wc.hInstance = hinst
    wc.lpszClassName = "CbcTrayWindow"
    try:
        u32.RegisterClassExW(ctypes.byref(wc))
    except Exception:
        return
    hwnd = u32.CreateWindowExW(0, "CbcTrayWindow", "cbc-tray", 0, 0, 0, 0, 0,
                               None, None, hinst, None)
    if not hwnd:
        return
    S.hwnd = hwnd
    S.hicon = _mk_icon(32)
    nid = NOTIFYICONDATAW()
    nid.cbSize = ctypes.sizeof(NOTIFYICONDATAW)
    nid.hWnd = hwnd
    nid.uID = 1
    nid.uFlags = NIF_MESSAGE | NIF_ICON | NIF_TIP
    nid.uCallbackMessage = WM_TRAY
    nid.hIcon = S.hicon
    nid.szTip = "交换机配置备份中心 运行中"
    S.nid = nid
    if not s32.Shell_NotifyIconW(NIM_ADD, ctypes.byref(nid)):
        return
    S.ready = True
    _update_nid()
    threading.Thread(target=_poller, name="cbc-tray-tip", daemon=True).start()
    _loop()


def start(handlers=None, tip=None):
    """handlers: {"open","backup","zip","quit"}；tip 返回 (文字, 是否忙)。非 Windows 返回 False。"""
    if not _IS_WIN:
        return False
    S.handlers = dict(handlers or {})
    if tip:
        S.handlers["tip"] = tip
    threading.Thread(target=_run, name="cbc-tray", daemon=True).start()
    for _ in range(40):
        if S.ready:
            return True
        time.sleep(0.05)
    return S.ready


def notify(title, msg, warn=False):
    _notify(title, msg, warn)


def hide_console():
    if not _IS_WIN:
        return False
    try:
        h = k32.GetConsoleWindow()
        if not h:
            return False
        u32.ShowWindow(h, SW_HIDE)
        return True
    except Exception:
        return False


def show_console():
    if not _IS_WIN:
        return
    try:
        h = k32.GetConsoleWindow()
        if h:
            u32.ShowWindow(h, SW_SHOW)
            u32.SetForegroundWindow(h)
    except Exception:
        pass


def stop():
    _remove()


_init_api()