# -*- coding: utf-8 -*-
"""启动壳。服务实现保存在 server_core.bin（v2.10.11 的编译产物，与生产 exe 的字节一致）。
2026-12-09 源码 server.py 被安全软件误清空，已从打包好的 exe 里原样取回运行核心；
本壳负责三件事：
1. 把核心里写死的版本号换成当前版本，再按正常 __main__ 方式执行（freeze_support、托盘、单实例都在核心里）；
2. 启动前把工作目录对齐到程序根，避免从任意目录启动时静态页 404；
3. 在执行核心前套一层「入口守卫」（v2.10.36）：关掉已废弃的 Web 代理通道、已退出登录的令牌立即失效、
   纯本机操作（打开目录 / 托盘 / 开机自启 / 重签证书）只允许本机来源；
4. 给核心的审计记录补「来源 IP + 手机/电脑」（v2.10.37），并把自签证书开成可下载的 /cbc-cert.pem，
   方便装进手机根证书后不再提示「不是私密连接」；
5. 出口网卡（v2.10.38）：在设置页选一张本机网卡后，备份、SSH/Telnet 连接、测试连通性都从这张网卡发出
   （核心连接走 socket.create_connection、测试走 ping 命令，这里把两处都套上源地址）。
"""
import ipaddress
import json
import marshal
import os
import socket
import sys
import threading
import time
import types

APP_VER = "2.10.39"
OLD_VER = "2.10.11"

# 只在本机做的操作：从手机/别的电脑调没有意义，还可能被拿来在服务器上弹窗、改自启
LOCAL_ONLY = {"/api/open/folder", "/api/open/log", "/api/autostart", "/api/tray", "/api/tls/regen"}
_dead_tokens = set()
_dead_lock = threading.Lock()
_local_cache = {"at": 0.0, "ips": frozenset({"127.0.0.1"})}
# 每个处理线程当前这次请求的来源，给审计补字段用（核心写审计时读不到客户端地址）
_ctx = threading.local()
_hook = {"done": False}
_hook_lock = threading.Lock()


def _root_dir():
    """程序根（data / web 都在这层）；打包态取 exe 所在目录，不能取解包临时目录。"""
    if getattr(sys, "frozen", False):
        return os.path.dirname(os.path.abspath(sys.executable))
    return _base_dir()


def _dev_kind(ua):
    u = (ua or "").lower()
    for k in ("android", "iphone", "ipad", "harmony", "mobile", "phone"):
        if k in u:
            return "手机"
    return "电脑"


def _core_globals(h):
    for v in vars(type(h)).values():
        g = getattr(v, "__globals__", None)
        if isinstance(g, dict) and "jl_append" in g:
            return g
    return None


def _hook_ip(h):
    """核心的 audit() 把记录交给 jl_append 落盘；在这里面塞 ip / dev 两个键。"""
    if _hook["done"]:
        return
    with _hook_lock:
        if _hook["done"]:
            return
        g = _core_globals(h)
        if not g:
            return
        orig = g.get("jl_append")
        if not callable(orig):
            return

        def jl_append(fn, rec):
            try:
                if isinstance(rec, dict) and "act" in rec and "ip" not in rec:
                    ip = getattr(_ctx, "ip", "")
                    if ip:
                        rec["ip"] = ip
                        rec["dev"] = getattr(_ctx, "dev", "")
            except Exception:
                pass
            return orig(fn, rec)

        g["jl_append"] = jl_append
        _hook["done"] = True


def _base_dir():
    return getattr(sys, "_MEIPASS", None) or os.path.dirname(os.path.abspath(__file__))


def _patch(code):
    consts = []
    for c in code.co_consts:
        if isinstance(c, types.CodeType):
            consts.append(_patch(c))
        elif isinstance(c, str) and c == OLD_VER:
            consts.append(APP_VER)
        else:
            consts.append(c)
    return code.replace(co_consts=tuple(consts))


def _local_ips():
    """本机所有 IPv4（含回环），缓存 10 秒。"""
    now = time.time()
    if now - _local_cache["at"] < 10 and _local_cache["ips"]:
        return _local_cache["ips"]
    ips = {"127.0.0.1", "::1"}
    try:
        import psutil
        for _name, addrs in psutil.net_if_addrs().items():
            for a in addrs:
                if a.family == socket.AF_INET and a.address:
                    ips.add(a.address)
    except Exception:
        pass
    _local_cache["at"] = now
    _local_cache["ips"] = frozenset(ips)
    return _local_cache["ips"]


def _is_local(ip):
    if not ip:
        return False
    if ip in _local_ips():
        return True
    try:
        return ipaddress.ip_address(ip).is_loopback
    except ValueError:
        return False


# ---- 出口网卡（v2.10.38）------------------------------------------------
# 核心连设备用 socket.create_connection，测连通性用 ping 命令，两边都没有「选网卡」的口子；
# 这里把设置存成 data\egress.json，再给这两个出口套上源地址，等于让所有访问设备的功能走指定网卡。
_egr = {"at": 0.0, "ip": "", "ready": False}
_tok_cache = {}
_tok_lock = threading.Lock()


def _egr_file():
    return os.path.join(_root_dir(), "data", "egress.json")


def _egr_get(force=False):
    """当前选中的出口网卡 IPv4；空字符串 = 自动（跟随系统路由表）。缓存 5 秒。"""
    now = time.time()
    if not force and _egr["ready"] and now - _egr["at"] < 5:
        return _egr["ip"]
    ip = ""
    try:
        with open(_egr_file(), "r", encoding="utf-8") as f:
            ip = str((json.load(f) or {}).get("nic") or "").strip()
    except Exception:
        ip = ""
    _egr["ip"], _egr["at"], _egr["ready"] = ip, now, True
    return ip


def _egr_set(nic):
    fp = _egr_file()
    try:
        os.makedirs(os.path.dirname(fp), exist_ok=True)
    except Exception:
        pass
    tmp = fp + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"nic": nic or ""}, f, ensure_ascii=False, indent=1)
    os.replace(tmp, fp)
    _egr.update({"ip": nic or "", "at": 0.0, "ready": True})


def _nic_list():
    """本机所有 IPv4 网卡（名字 + 地址），给设置页下拉用。"""
    out = []
    try:
        import psutil
        for name, addrs in sorted(psutil.net_if_addrs().items()):
            for a in addrs:
                if a.family == socket.AF_INET and a.address:
                    try:
                        up = psutil.net_if_stats().get(name)
                        if up is not None and not up.isup:
                            continue
                    except Exception:
                        pass
                    out.append({"name": name, "ip": a.address})
    except Exception:
        pass
    return out


def _tok_ok(tok, port):
    """令牌有没有效，直接问核心自己（/api/bootstrap 走回环，本机来源不受白名单限制）。结果缓存 60 秒。"""
    if not tok:
        return False
    now = time.time()
    with _tok_lock:
        c = _tok_cache.get(tok)
        if c and now - c[0] < 60:
            return c[1]
    ok = False
    try:
        import http.client
        conn = http.client.HTTPConnection("127.0.0.1", int(port), timeout=3)
        try:
            conn.request("GET", "/api/bootstrap", headers={"X-Token": tok})
            r = conn.getresponse()
            r.read(256)
            ok = r.status == 200
        finally:
            conn.close()
    except Exception:
        ok = False
    with _tok_lock:
        if len(_tok_cache) > 512:
            _tok_cache.clear()
        _tok_cache[tok] = (now, ok)
    return ok


def _bind_egress():
    """给核心的 TCP 连接和 ping 命令套上源地址（只做一次）。"""
    if not getattr(socket, "_cbc_egr", False):
        orig_cc = socket.create_connection

        def create_connection(address, timeout=socket._GLOBAL_DEFAULT_TIMEOUT, source_address=None, *a, **kw):
            if source_address is None:
                try:
                    nic = _egr_get()
                    host = str(address[0]) if address else ""
                    # 本机内部连接（回环、自己的地址）不绑，否则核心自查/回环会失败
                    if nic and host not in _local_ips():
                        source_address = (nic, 0)
                except Exception:
                    pass
            return orig_cc(address, timeout, source_address, *a, **kw)

        socket.create_connection = create_connection
        socket._cbc_egr = True

    import subprocess as sp
    if not getattr(sp, "_cbc_egr", False):
        orig_run = sp.run

        def run(args, *a, **kw):
            try:
                nic = _egr_get()
                if nic and isinstance(args, (list, tuple)) and args:
                    p0 = str(args[0]).lower()
                    if (p0.endswith("ping") or p0.endswith("ping.exe")) and "-S" not in args:
                        args = list(args)
                        args[1:1] = ["-S", nic]   # Windows ping 的「Source address to use」
            except Exception:
                pass
            return orig_run(args, *a, **kw)

        sp.run = run
        sp._cbc_egr = True


def _harden():
    """在核心执行前给 BaseHTTPRequestHandler.parse_request 套一层守卫。"""
    import http.server
    import urllib.parse

    base = http.server.BaseHTTPRequestHandler
    if getattr(base, "_cbc_guard", False):
        return
    orig = base.parse_request

    def deny(h, code, msg):
        body = ('{"ok": false, "err": "%s"}' % msg).encode("utf-8")
        try:
            h.send_response(code)
            h.send_header("Content-Type", "application/json; charset=utf-8")
            h.send_header("Content-Length", str(len(body)))
            h.send_header("Cache-Control", "no-store")
            h.end_headers()
            h.wfile.write(body)
        except Exception:
            pass
        return False

    def reply(h, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        try:
            h.send_response(code)
            h.send_header("Content-Type", "application/json; charset=utf-8")
            h.send_header("Content-Length", str(len(body)))
            h.send_header("Cache-Control", "no-store")
            h.end_headers()
            h.wfile.write(body)
        except Exception:
            pass
        return False

    def parse_request(self):
        if not orig(self):
            return False
        raw = getattr(self, "path", "") or ""
        try:
            path = urllib.parse.urlsplit(raw).path or "/"
        except Exception:
            path = raw
        try:
            tok = (self.headers.get("X-Token") or "").strip()
        except Exception:
            tok = ""

        # 1) 已废弃的 Web 代理通道（前端早已没有入口，留着只会变成任意地址中转）
        if path == "/wp" or path.startswith("/wp/"):
            return deny(self, 404, "not found")

        # 2) 自签证书给手机下载：装成受信任根证书后，https 就不再提示「不是私密连接」
        #    （证书是公开文件，不含私钥，任何人下都没风险）
        if path == "/cbc-cert.pem":
            fp = os.path.join(_root_dir(), "data", "tls", "cbc-cert.pem")
            try:
                with open(fp, "rb") as f:
                    body = f.read()
            except OSError:
                return deny(self, 404, "not found")
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/x-pem-file")
                self.send_header("Content-Disposition", 'attachment; filename="cbc-cert.pem"')
                self.send_header("Content-Length", str(len(body)))
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(body)
            except Exception:
                pass
            return False

        # 3) 出口网卡（v2.10.38）：选了哪张网卡，备份 / 控制台 / 测试就从哪张网卡出去
        if path == "/api/cbc/egress":
            port = (getattr(self.server, "server_address", (0, 0)) or (0, 0))[1]
            if self.command not in ("GET", "HEAD", "POST"):
                return deny(self, 405, "method not allowed")
            if tok and tok in _dead_tokens:
                return deny(self, 401, "登录已失效，请重新登录")
            if not _tok_ok(tok, port):
                return deny(self, 401, "登录已失效，请重新登录")
            if self.command in ("GET", "HEAD"):
                return reply(self, 200, {"ok": True, "nic": _egr_get(True), "ifaces": _nic_list()})
            try:
                n = int(self.headers.get("Content-Length") or 0)
            except Exception:
                n = 0
            if n <= 0 or n > 65536:
                return deny(self, 400, "请求体为空或过大")
            try:
                data = json.loads((self.rfile.read(n) or b"{}").decode("utf-8", "replace") or "{}")
            except Exception:
                return deny(self, 400, "请求体不是合法 JSON")
            nic = str((data or {}).get("nic") or "").strip()
            if nic and nic not in [x["ip"] for x in _nic_list()]:
                return reply(self, 400, {"ok": False, "err": "不是本机网卡地址"})
            try:
                _egr_set(nic)
            except Exception:
                return reply(self, 500, {"ok": False, "err": "保存失败，检查 data 目录权限"})
            return reply(self, 200, {"ok": True, "nic": _egr_get(True), "ifaces": _nic_list()})

        # 4) 记下这次请求的来源（供核心写审计时补 ip / dev）
        try:
            client = (self.client_address or ("",))[0]
            if path.startswith("/api/"):
                _ctx.ip = client
                _ctx.dev = _dev_kind(self.headers.get("User-Agent", ""))
            if not _hook["done"]:
                _hook_ip(self)
        except Exception:
            pass

        # 5) 退出登录即吊销令牌（核心里的令牌是无状态的，退出只清了浏览器）
        if tok and tok in _dead_tokens:
            return deny(self, 401, "登录已失效，请重新登录")

        # 6) 纯本机操作只允许本机来源
        if path in LOCAL_ONLY:
            client = (self.client_address or ("",))[0]
            if not _is_local(client):
                return deny(self, 403, "该操作只允许在本机桌面端执行")

        # 7) 记录退出，把这个令牌作废
        if path == "/api/logout" and tok:
            with _dead_lock:
                if len(_dead_tokens) < 4096:
                    _dead_tokens.add(tok)
        return True

    base.parse_request = parse_request
    base._cbc_guard = True


def run():
    base = _base_dir()
    # v2.10.26 修正：从任意目录启动时（开机自启、快捷方式、命令行）静态页会找成 not found，
    # 因为核心按当前工作目录找 web\ 目录；这里先把工作目录对齐到程序根，再交给核心。
    try:
        os.chdir(base)
    except OSError:
        pass
    _harden()
    _bind_egress()
    core = os.path.join(_base_dir(), "server_core.bin")
    with open(core, "rb") as f:
        code = _patch(marshal.loads(f.read()))
    g = {
        "__name__": "__main__",
        "__file__": os.path.join(_base_dir(), "server.py"),
        "__builtins__": __builtins__,
    }
    exec(code, g)


if __name__ == "__main__":
    run()
