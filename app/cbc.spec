# -*- mode: python ; coding: utf-8 -*-
from PyInstaller.utils.hooks import collect_submodules

hiddenimports = ['paramiko', 'openpyxl', 'base64', 'calendar', 'concurrent', 'concurrent.futures', 'copy', 'cryptography', 'cryptography.hazmat.primitives', 'cryptography.hazmat.primitives.asymmetric', 'cryptography.hazmat.primitives.ciphers.aead', 'cryptography.x509.oid', 'csv', 'ctypes', 'datetime', 'difflib', 'glob', 'gzip', 'hashlib', 'hmac', 'html', 'http', 'http.client', 'http.server', 'io', 'ipaddress', 'json', 'mimetypes', 'openpyxl', 'openpyxl.styles', 'paramiko', 'psutil', 're', 'secrets', 'select', 'shutil', 'socket', 'ssl', 'subprocess', 'tempfile', 'threading', 'time', 'traceback', 'tray', 'urllib', 'urllib.error', 'urllib.parse', 'urllib.request', 'webbrowser', 'winreg', 'zipfile', 'zlib', 'tray']
hiddenimports += collect_submodules('paramiko')
hiddenimports += collect_submodules('openpyxl')


a = Analysis(
    ['server.py'],
    pathex=[],
    binaries=[],
    datas=[('web', 'web'), ('server_core.bin', '.')],
    hiddenimports=hiddenimports,
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=['tkinter'],
    noarchive=False,
    optimize=0,
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name='cbc',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon=['app.ico'],
)
