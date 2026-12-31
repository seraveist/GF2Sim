"""Wait for an offline Chrome page to finish, including real Web Worker time."""
from pathlib import Path
import os, shutil, subprocess, time, re

def run_page(page, width=1440, height=1070, timeout=90):
    chrome=os.environ.get("CHROME_BIN") or next((shutil.which(name) for name in
        ("google-chrome","chromium","chromium-browser","chrome") if shutil.which(name)),None)
    if not chrome:
        chrome=next((str(p) for p in (Path("C:/Program Files/Google/Chrome/Application/chrome.exe"),
                    Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")) if p.exists()),None)
    if not chrome: raise RuntimeError("Set CHROME_BIN to a Chrome or Chromium executable")
    folder=page.parent
    monitor="""<script>
    const observeResult=()=>{const value=document.body?.dataset.test;
      if(value){console.error("GF2_TEST["+value+"]END");window.close()}};
    new MutationObserver(observeResult).observe(document.documentElement,
      {attributes:true,attributeFilter:["data-test"],subtree:true});
    observeResult();
    </script>"""
    html=page.read_text(encoding='utf8')
    page.write_text(html+monitor,encoding='utf8')
    log=folder/'chrome.log'
    args=[str(chrome),'--headless','--disable-gpu','--disable-background-networking',
          '--no-first-run','--no-default-browser-check','--disable-extensions',
          '--disable-sync','--enable-logging=stderr','--hide-scrollbars',
          '--user-data-dir='+str(folder/('profile-'+str(width))),
          '--window-size=%s,%s'%(max(width,540),height),page.as_uri()]
    with log.open('wb') as stderr:
        proc=subprocess.Popen(args,stdout=subprocess.DEVNULL,stderr=stderr,
                              stdin=subprocess.DEVNULL,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        try:
            start=time.monotonic()
            while time.monotonic()-start<timeout:
                output=log.read_text('utf8',errors='replace')
                result=re.search(r'GF2_TEST\[(.*?)\]END',output)
                if result:
                    print(width,result[1])
                    if not result[1].startswith('OK'): raise AssertionError(result[1])
                    return result[1]
                if proc.poll() is not None:break
                time.sleep(.1)
            raise RuntimeError("No browser completion signal. "+output[-1000:])
        finally:
            try:proc.wait(timeout=1)
            except subprocess.TimeoutExpired:
                proc.terminate()
                proc.wait(timeout=5)
