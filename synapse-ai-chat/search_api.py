import json
import base64
import time
import random
import threading
import os
import asyncio
import re
import sys
import requests
import logging
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO
from ddgs import DDGS
from langchain_ollama import ChatOllama
from browser_use import Browser, BrowserConfig, BrowserContextConfig

logging.basicConfig(level=logging.INFO, stream=sys.stdout, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

active_missions = {}

@socketio.on('pause_agent')
def handle_pause_agent():
    sid = request.sid
    if sid in active_missions:
        active_missions[sid]['event'].clear()
        socketio.emit('agent_step', {'step': "Paused.", 'status': 'info'})

@socketio.on('resume_agent')
def handle_resume_agent():
    sid = request.sid
    if sid in active_missions:
        active_missions[sid]['event'].set()
        socketio.emit('agent_step', {'step': "Resumed.", 'status': 'info'})

@socketio.on('run_agent')
def handle_run_agent(data):
    goal = data.get('goal')
    model = data.get('model', 'qwen2.5:3b')
    sid = request.sid
    if not goal: return

    # Better domain detection
    target_domain = None
    if "amazon" in goal.lower(): target_domain = "amazon.sa"
    elif "jarir" in goal.lower(): target_domain = "jarir.com"
    elif "extra" in goal.lower(): target_domain = "extra.com"

    pause_event = asyncio.Event()
    pause_event.set() 
    active_missions[sid] = {'event': pause_event}

    def run_async_agent():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        try:
            cookies_file = os.path.join(os.getcwd(), 'browser_cookies.json')
            llm = ChatOllama(model=model, base_url="http://localhost:11434", num_ctx=2048, temperature=0.0)
            browser = Browser(config=BrowserConfig(headless=False, disable_security=True, extra_chromium_args=['--disable-blink-features=AutomationControlled','--no-sandbox','--disable-dev-shm-usage','--js-flags="--max-old-space-size=512"']))

            async def execute():
                mission_successful = False
                context = None
                research_data = {}
                
                try:
                    socketio.emit('agent_step', {'step': "Agent Online.", 'status': 'info'})
                    context = await browser.new_context(config=BrowserContextConfig(user_agent='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', cookies_file=cookies_file))
                    page = await context.get_current_page()
                    
                    async def capture():
                        try:
                            if page.is_closed(): return
                            screenshot = await page.screenshot(type='jpeg', quality=30)
                            socketio.emit('agent_screenshot', {'image': f"data:image/jpeg;base64,{base64.b64encode(screenshot).decode('utf-8')}"})
                        except: pass

                    await page.goto(f"https://www.google.com/search?q={goal.replace(' ', '+')}&hl=en", timeout=60000)
                    
                    for i in range(15):
                        if not pause_event.is_set(): await pause_event.wait()
                        if page.is_closed(): break
                        await capture()
                        
                        page_data = await page.evaluate('''(targetDomain) => {
                            const url = window.location.href;
                            const isSearch = url.includes('google.com/search');
                            const ai = document.querySelector('.v7w7v, [data-ved] .Z26M7c, .LGOv9e, .knowledge-panel, .xpdopen')?.innerText || "";
                            
                            let prod = "";
                            const pEl = document.querySelector('.a-price .a-offscreen, #priceblock_ourprice, .a-color-price');
                            const tEl = document.querySelector('#productTitle');
                            const dEl = document.querySelector('#mir-layout-DELIVERY_BLOCK, .shipping-message, #deliveryMessageMirObject');
                            
                            if (pEl || tEl) {
                                prod = `TITLE: ${tEl?.innerText.trim() || "Unknown"} | PRICE: ${pEl?.innerText.trim() || "N/A"} | DELIVERY: ${dEl?.innerText.trim() || "N/A"}`;
                            }

                            const links = Array.from(document.querySelectorAll('a'))
                                .filter(e => {
                                    const h = e.href.toLowerCase();
                                    const t = e.innerText.toLowerCase();
                                    if (!h || t.length < 4 || h.includes('google.com/')) return false;
                                    const noise = ['help', 'sign in', 'returns', 'orders', 'customer', 'registry', 'gift', 'prime', 'video', 'music', 'privacy', 'cookies'];
                                    return !noise.some(n => t.includes(n));
                                })
                                .map(e => ({ t: e.innerText.trim().slice(0,50), u: e.href, p: e.href.includes('/dp/') || e.href.includes('/product/') }));

                            if (targetDomain) links.sort((a,b) => (b.u.includes(targetDomain)?1:0) - (a.u.includes(targetDomain)?1:0));
                            
                            const inputs = Array.from(document.querySelectorAll('input[type="text"], #twotabsearchtextbox'))
                                .filter(e => e.offsetWidth > 0).map((e, idx) => ({ id: idx + 100, n: e.placeholder || "Search" }));

                            return { links: links.slice(0,12).map((l,idx)=>({...l, id:idx+1})), prod, ai, url, isSearch, inputs };
                        }''', target_domain or "")

                        if page_data['ai']: research_data['Google_AI'] = page_data['ai'][:400]
                        if page_data['prod']: research_data['Store_Details'] = page_data['prod']

                        prompt = (
                            f"### MISSION GOAL: {goal}\n"
                            f"### CURRENT PAGE: {page_data['url']}\n"
                            f"### RESEARCH LOG: {research_data}\n\n"
                            f"### DETECTED LINKS:\n" + "\n".join([f"[{l['id']}] {l['t']}" for l in page_data['links']]) + "\n"
                            f"### DETECTED INPUTS:\n" + ", ".join([f"[{n['id']}] {n['n']}" for n in page_data['inputs']]) + "\n\n"
                            "### COMMAND PROTOCOL:\n"
                            "1. If Research Log has PRICE and MODEL, use: DONE: [Report]\n"
                            "2. If on Google, use: CLICK: [id] (Always click a store link first)\n"
                            "3. If on Store and info missing, use: TYPE: [id] [exact model] OR SCROLL: down\n"
                            "4. Output ONLY the command."
                        )

                        socketio.emit('agent_step', {'step': f"Analyzing Step {i+1}...", 'status': 'thinking'})
                        try:
                            resp = await asyncio.wait_for(llm.ainvoke(prompt), timeout=45.0)
                            decision = resp.content.strip()
                            logger.info(f"AI: {decision}")

                            if "DONE:" in decision:
                                socketio.emit('agent_finished', {'result': decision.split("DONE:")[1].strip()})
                                mission_successful = True; break
                            
                            if "SCROLL:" in decision:
                                await page.evaluate('window.scrollBy(0, 600)'); continue

                            if "TYPE:" in decision:
                                match = re.search(r'TYPE:\s*\[?(\d+)\]?\s*(.*)', decision)
                                if match:
                                    idx, txt = int(match.group(1)) - 100, match.group(2).strip()
                                    els = await page.query_selector_all('input[type="text"], #twotabsearchtextbox')
                                    if 0 <= idx < len(els):
                                        await els[idx].fill(txt); await page.keyboard.press("Enter"); await asyncio.sleep(4)
                                        continue

                            if "CLICK:" in decision:
                                match = re.search(r'\d+', decision)
                                if match:
                                    lid = int(match.group())
                                    sel = next((l for l in page_data['links'] if l['id'] == lid), None)
                                    if sel:
                                        socketio.emit('agent_step', {'step': f"Opening: {sel['t']}", 'status': 'action'})
                                        await page.goto(sel['u'], timeout=60000); continue

                            # FALLBACK FOR GOOGLE
                            if page_data['isSearch'] and page_data['links']:
                                socketio.emit('agent_step', {'step': "Auto-clicking result...", 'status': 'info'})
                                await page.goto(page_data['links'][0]['u'], timeout=60000)

                        except Exception as e:
                            logger.error(f"Loop err: {e}")
                            await asyncio.sleep(2)

                    if not mission_successful: socketio.emit('agent_finished', {'result': "Mission ended. Details in log."})
                except Exception as e:
                    logger.error(f"Exec err: {e}")
                    socketio.emit('agent_error', {'error': str(e)})
                finally:
                    if context: await context.close()
                    await browser.close()
                    if sid in active_missions: del active_missions[sid]

            loop.run_until_complete(execute())
        except Exception as e: logger.error(f"Outer err: {e}")
        finally: loop.close()

    threading.Thread(target=run_async_agent).start()

if __name__ == '__main__':
    socketio.run(app, host='0.0.0.0', port=8888, debug=False, allow_unsafe_werkzeug=True)
