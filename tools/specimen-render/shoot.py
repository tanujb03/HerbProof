import asyncio, sys, json, subprocess, time
from playwright.async_api import async_playwright
jobs=[("hero-light","theme=light&v=hero"),("hero-dark","theme=dark&v=hero"),("plain-light","theme=light&v=plain&rot=-0.7"),("plain-dark","theme=dark&v=plain&rot=-0.7")]
async def main():
    srv=subprocess.Popen([sys.executable,"-m","http.server","8765"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"])
        for name,qs in jobs:
            w=1200 if "w=1200" in qs else 1600; h=1200
            pg=await b.new_page(viewport={"width":w,"height":h})
            pg.on("console", lambda m: print("console:",m.text))
            await pg.goto(f"http://localhost:8765/scene.html?{qs}")
            await pg.wait_for_function("window.__done===true",timeout=120000)
            print(name, await pg.evaluate("JSON.stringify(window.__anchors)"))
            await pg.screenshot(path=f"{name}.png")
            await pg.close()
        await b.close()
    srv.terminate()
asyncio.run(main())
