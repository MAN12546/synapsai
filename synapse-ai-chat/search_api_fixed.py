from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_socketio import SocketIO
from ddgs import DDGS
import logging
import sys
import requests
import re
import os
import asyncio
import json
import base64
from langchain_ollama import ChatOllama
from browser_use import Browser, BrowserConfig, BrowserContextConfig

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')

logging.basicConfig(level=logging.INFO, stream=sys.stdout)

# Existing helper and routes
def clean_html(html):
    html = re.sub(r'<(script|style|nav|header|footer)[^>]*>[\s\S]*?<\/\1>', '', html, flags=re.IGNORECASE)
    html = re.sub(r'<(div|p|li|tr|h[1-6])[^>]*>', '\n', html, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', ' ', html)
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n\s*\n+', '\n', text)
    return text.strip()

@app.route('/health')
def health(): return jsonify({"status": "ok"})

@app.route('/fetch', methods=['GET'])
def fetch_url():
    url = request.args.get('url', '').strip()
    if not url: return jsonify({"error": "No URL"}), 400
    try:
        resp = requests.get(url, timeout=10, headers={"User-Agent": "Mozilla/5.0"})
        return jsonify({
            "status": "success",
            "content": clean_html(resp.text)[:10000]
        })
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/search', methods=['GET'])
def search():
    query = request.args.get('q', '')
    if not query: return jsonify({"results": []})
    results = []
    try:
        with DDGS() as ddgs:
            for r in ddgs.text(query, max_results=8):
                results.append({"title": r.get('title', ''), "url": r.get('href'), "content": r.get('body', '')})
    except: pass
    return jsonify({"results": results})

import random

# Track active mission events for pause/resume
active_missions = {}

# Agentic Browsing Implementation
@socketio.on('pause_agent')
def handle_pause_agent():
    sid = request.sid
    if sid in active_missions:
        active_missions[sid]['event'].clear()
        socketio.emit('agent_step', {'step': "Mission Paused: AI is waiting for your manual input/takeover.", 'status': 'info'})

@socketio.on('resume_agent')
def handle_resume_agent():
    sid = request.sid
    if sid in active_missions:
        active_missions[sid]['event'].set()
        socketio.emit('agent_step', {'step': "Mission Resumed: AI is continuing its mission.", 'status': 'info'})

@socketio.on('run_agent')
def handle_run_agent(data):
    goal = data.get('goal')
    model = 'qwen2.5:3b'
    sid = request.sid
    
    if not goal:
        return

    # EXTRACT TARGET DOMAIN (if any)
    target_domain = None
    domain_match = re.search(r'([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}', goal.lower())
    if domain_match:
        target_domain = domain_match.group(0)
        # Clean common prefixes
        target_domain = target_domain.replace('www.', '').replace('http://', '').replace('https://', '')

    # Initialize pause/resume event
    pause_event = asyncio.Event()
    pause_event.set() # Default to running
    active_missions[sid] = {'event': pause_event}

    def run_async_agent():
        loop = asyncio.new_event_loop()
        asyncio.set_event_loop(loop)
        
        try:
            # Persistent context helps 'remember' CAPTCHA solves via cookies
            user_data_dir = os.path.join(os.getcwd(), 'browser_profile')
            
            # Universal configuration for 8GB RAM systems
            llm = ChatOllama(model=model, base_url="http://localhost:11434", num_ctx=4096, temperature=0.0)
            
            browser = Browser(
                config=BrowserConfig(
                    headless=False,
                    disable_security=True,
                    extra_chromium_args=[
                        '--disable-blink-features=AutomationControlled',
                        '--no-sandbox',
                        '--disable-infobars',
                        '--window-size=1280,720'
                    ]
                )
            )

            async def execute():
                mission_successful = False
                socketio.emit('agent_step', {'step': "Mission Control: Initializing Persistent Stealth Agent.", 'status': 'info'})
                socketio.emit('agent_step', {'step': f"Active Goal: {goal}", 'status': 'info'})
                if target_domain:
                    socketio.emit('agent_step', {'step': f"Site Lockdown: Prioritizing results from {target_domain}", 'status': 'info'})
                
                # Using persistent context to keep cookies/session
                context = await browser.new_context(
                    config=BrowserContextConfig(
                        user_agent='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
                        locale='en-US'
                    )
                )
                
                page = await context.get_current_page()
                await page.set_viewport_size({'width': 1280, 'height': 720})
                
                async def capture_screen(label=None):
                    try:
                        screenshot = await page.screenshot(type='jpeg', quality=40)
                        encoded = base64.b64encode(screenshot).decode('utf-8')
                        socketio.emit('agent_screenshot', {
                            'image': f"data:image/jpeg;base64,{encoded}",
                            'label': label
                        })
                    except: pass

                # Background live vision streamer
                stop_stream = asyncio.Event()
                async def stream_vision():
                    while not stop_stream.is_set():
                        await capture_screen()
                        await asyncio.sleep(0.8) # Periodic updates for UI

                stream_task = asyncio.create_task(stream_vision())

                try:
                    socketio.emit('agent_step', {'step': "Navigating to Google SA...", 'status': 'action'})
                    # Standard search for AI Overview visibility
                    search_url = f"https://www.google.com.sa/search?q={goal.replace(' ', '+')}&hl=en&gl=sa"
                    await page.goto(search_url)
                    await capture_screen("Navigation: Search Results")
                    
                    # Detect CAPTCHA
                    if "google.com/sorry" in page.url or await page.query_selector('iframe[src*="recaptcha"]'):
                        socketio.emit('agent_step', {'step': "⚠️ SECURITY CHECK: Google detected automation. Mission Paused for human takeover.", 'status': 'error'})
                        pause_event.clear()
                    
                    # Handle Google Cookie Consent
                    try:
                        consent_selectors = ['button:has-text("Accept all")', 'button:has-text("I agree")', '#L2AGLb']
                        for sel in consent_selectors:
                            btn = await page.query_selector(sel)
                            if btn:
                                await btn.click()
                                socketio.emit('agent_step', {'step': "Bypassed consent wall.", 'status': 'info'})
                                await asyncio.sleep(1)
                                break
                    except: pass

                    # MAIN AGENT LOOP
                    max_steps = 20
                    history = []
                    mission_successful = False
                    for i in range(max_steps):
                        # PAUSE CHECK: Wait here if agent is paused
                        if not pause_event.is_set():
                            socketio.emit('agent_step', {'step': "Waiting for user to resume mission...", 'status': 'thinking'})
                            await pause_event.wait()

                        socketio.emit('agent_step', {'step': f"Analyzing Page Content (Step {i+1})...", 'status': 'thinking'})
                        
                        # Systematic "Reading" behavior: Only scroll if not on a search engine or if more results needed
                        if i > 0 and not page_data['isSearchEngine']:
                            await page.evaluate('window.scrollBy({top: 400, behavior: "smooth"})')
                            await asyncio.sleep(0.8)
                        
                        await capture_screen(f"Step {i+1}: Analyzing")

                        # UNIVERSAL EXTRACTION
                        page_data = await page.evaluate('''(targetDomain) => {
                            const currentURL = window.location.href;
                            const isSearchEngine = currentURL.includes('google.') || currentURL.includes('bing.');
                            const fullText = document.body.innerText || "";
                            
                            // Detect AI Overview (Google SGE)
                            const aiOverviewBox = document.querySelector('.v7w7v, [data-ved] .Z26M7c, .LGOv9e');
                            const aiOverviewText = aiOverviewBox ? aiOverviewBox.innerText.slice(0, 1500) : "Not found";

                            // Detect No Results
                            const noResultsKeywords = ['no results', '0 results', 'not find any', 'not match any', 'did not match', 'try a different'];
                            const hasNoResults = noResultsKeywords.some(k => fullText.toLowerCase().includes(k));

                            // Primary Content / Key Info (Flexible for Research or Shopping)
                            const keyContentSelectors = [
                                '#buybox', '.buy-box', '#corePrice_feature_div', '.pdp-price', '#corePrice_desktop', 
                                '#titleSection', '.price-container', '[data-testid="price-section"]',
                                'article', 'main', '.main-content', '#content', '.post-content', '.wiki-content'
                            ];
                            const keyContentEl = document.querySelector(keyContentSelectors.join(', '));
                            const keyContentText = keyContentEl ? keyContentEl.innerText.slice(0, 1000) : "Not found";

                            const getLinks = () => {
                                let links = Array.from(document.querySelectorAll('h3, .result-link, a.button, a[href*="http"]'));
                                const noise = [
                                    'trade-in', 'recycle', 'exchange', 'sell-my', 'deals', 'sponsored', 
                                    'ad', 'privacy', 'cookie', 'login', 'installment', 'credit', 
                                    'career', 'about', 'contact', 'terms', 'support', 'help',
                                    'sign-in', 'your-account', 'your-orders', 'cart', 'basket', 'checkout'
                                ];
                                
                                return links
                                    .map(el => el.tagName === 'H3' ? el.closest('a') : el)
                                    .filter(el => {
                                        if (!el || !el.href || el.innerText.trim().length < 5) return false;
                                        const text = el.innerText.toLowerCase();
                                        const href = el.href.toLowerCase();
                                        const isAd = text.includes('sponsored') || text.includes(' ad ') || 
                                                     href.includes('googleadservices') || href.includes('ad_type');
                                        return !isAd && !noise.some(word => text.includes(word));
                                    })
                                    .sort((a, b) => {
                                        if (targetDomain) {
                                            const aMatch = a.href.includes(targetDomain);
                                            const bMatch = b.href.includes(targetDomain);
                                            if (aMatch && !bMatch) return -1;
                                            if (!aMatch && bMatch) return 1;
                                        }
                                        return 0;
                                    })
                                    .slice(0, 12)
                                    .map((el, idx) => ({
                                        id: idx + 1,
                                        title: el.innerText.trim().replace(/\\n/g, ' ').slice(0, 80),
                                        url: el.href,
                                        isTarget: targetDomain ? el.href.includes(targetDomain) : true
                                    }));
                            };

                            const searchInputs = Array.from(document.querySelectorAll('input[type="text"], input[type="search"], #twotabsearchtextbox'))
                                .filter(i => i.offsetWidth > 0 && i.offsetHeight > 0)
                                .map((i, idx) => ({ id: idx + 100, placeholder: i.placeholder || 'Search Bar' }));

                            const priceRegex = /(SAR|SR|AED|USD|KD|BD|£|€|\\$)\\s?(\\d{1,3}(,\\d{3})*(\\.\\d{2})?|\\d+)/gi;
                            const foundPrices = [];
                            let match;
                            while ((match = priceRegex.exec(fullText)) !== null && foundPrices.length < 10) {
                                const start = Math.max(0, match.index - 30);
                                const end = Math.min(fullText.length, match.index + 50);
                                foundPrices.push(fullText.slice(start, end).replace(/\\s+/g, ' ').trim());
                            }

                            return {
                                links: getLinks(),
                                searchBars: searchInputs,
                                detectedPrices: foundPrices,
                                primaryContent: keyContentText,
                                aiOverview: aiOverviewText,
                                hasNoResults: hasNoResults,
                                text: isSearchEngine ? "SEARCH ENGINE PAGE - FOCUS ON LINKS" : fullText.replace(/\\s+/g, ' ').replace(/[\\n\\r]+/g, ' ').slice(0, 3500),
                                url: currentURL,
                                isSearchEngine: isSearchEngine
                            };
                        }''', target_domain or '')

                        links_str = "\n".join([f"[{l['id']}] {'⭐ ' if l['isTarget'] else ''}{l['title']}" for l in page_data['links']])
                        search_str = "\n".join([f"[{s['id']}] {s['placeholder']}" for s in page_data['searchBars']])
                        prices_str = "\n- ".join(page_data['detectedPrices']) if len(page_data['detectedPrices']) > 0 else "None detected"
                        
                        prompt = (
                            f"MISSION: {goal}\n"
                            f"URL: {page_data['url']}\n\n"
                            f"GOOGLE AI OVERVIEW: {page_data['aiOverview']}\n"
                            f"PRIMARY CONTENT FOUND: {page_data['primaryContent']}\n"
                            f"DETECTED PRICES: {prices_str}\n"
                            f"PAGE TEXT: {page_data['text'][:2000]}\n\n"
                            f"VALID LINKS:\n{links_str}\n\n"
                            "STRICT INSTRUCTIONS:\n"
                            "1. If on Google/Bing, YOU MUST CLICK A LINK to move forward. Do not stay on the search page. Reply 'CLICK: [id]'.\n"
                            "2. If you find the answer, reply 'DONE: [Comprehensive Answer]'.\n"
                            "3. If a specific store/site was requested (e.g. Amazon), try it first. BUT if it has no info, use any other relevant link to find the answer. Do not give up.\n"
                            "4. Click the most RELEVANT link even if the text match isn't 100% perfect.\n"
                            "5. If info is missing, use the search bar (TYPE command) or scroll down."
                        )

                        try:
                            # Wait for LLM with a slightly longer timeout for stability
                            response = await asyncio.wait_for(llm.ainvoke(prompt), timeout=120.0)
                            decision = response.content.strip()
                            logging.info(f"AI Decision: {decision}")
                            
                            # FORCE ACTION ON SEARCH ENGINES
                            if page_data['isSearchEngine'] and not any(x in decision for x in ["CLICK:", "TYPE:"]):
                                socketio.emit('agent_step', {'step': "Forcing navigation to avoid search engine loop...", 'status': 'info'})
                                decision = "CLICK: 1"

                            # Clean logging
                            if "DONE:" in decision:
                                socketio.emit('agent_step', {'step': "AI found the answer! Wrapping up...", 'status': 'success'})
                            elif "CLICK:" in decision:
                                match = re.search(r'\d+', decision)
                                link_id = match.group() if match else "1"
                                socketio.emit('agent_step', {'step': f"AI Action: Navigating to Link {link_id}", 'status': 'action'})
                            elif "TYPE:" in decision:
                                socketio.emit('agent_step', {'step': "AI Action: Using search bar...", 'status': 'action'})

                            if "DONE:" in decision:
                                # HARD OVERRIDE: Prevent finishing on search engines if a target domain was specified
                                if page_data['isSearchEngine'] and target_domain:
                                    target_link = next((l for l in page_data['links'] if l['isTarget']), None)
                                    if target_link:
                                        socketio.emit('agent_step', {'step': f"Verification Required: Switching from Google to {target_domain}...", 'status': 'thinking'})
                                        decision = f"CLICK: {target_link['id']}"
                                    else:
                                        # If no target link found but we are on Google, click the first result to move forward
                                        if len(page_data['links']) > 0:
                                            socketio.emit('agent_step', {'step': "Forcing click on top result to verify...", 'status': 'info'})
                                            decision = "CLICK: 1"
                                        else:
                                            # No links? Try to scroll to reveal some
                                            await page.evaluate('window.scrollBy({top: 500, behavior: "smooth"})')
                                            continue 

                                # Proceed with synthesis ONLY if decision is still DONE:
                                if "DONE:" in decision:
                                    finding = decision.split("DONE:")[1].strip()
                                    socketio.emit('agent_step', {'step': "Mission accomplished! Synthesizing final report...", 'status': 'success'})
                                    
                                    history_sites = [url.split('//')[-1].split('/')[0] for url in history]
                                    unique_sites = list(set(history_sites))
                                    synthesis_prompt = (
                                        f"You are Synapse AI. Mission finished.\n"
                                        f"GOAL: {goal}\n"
                                        f"SITES VISITED: {', '.join(unique_sites)}\n"
                                        f"FINAL FINDING: {finding}\n\n"
                                        "Provide a concise summary."
                                    )
                                    try:
                                        summary_resp = await asyncio.wait_for(llm.ainvoke(synthesis_prompt), timeout=45.0)
                                        final_report = summary_resp.content.strip()
                                    except:
                                        final_report = f"I've completed my search for '{goal}'. Finding: {finding}"
                                    
                                    await capture_screen("Mission Complete: Final Result")
                                    await asyncio.sleep(2) 
                                    socketio.emit('agent_finished', {'result': final_report})
                                    mission_successful = True
                                    break
                            
                            # FALLBACK: If on Google and AI didn't choose to CLICK or TYPE, force a click
                            if page_data['isSearchEngine'] and not any(x in decision for x in ["CLICK:", "TYPE:", "DONE:"]):
                                socketio.emit('agent_step', {'step': "Forcing navigation to move forward...", 'status': 'info'})
                                decision = "CLICK: 1"
                            
                            if "TYPE:" in decision:
                                try:
                                    parts = decision.split("TYPE:")[1].strip().split(" ", 1)
                                    input_id = int(parts[0])
                                    query_text = parts[1]
                                    socketio.emit('agent_step', {'step': f"Searching for: {query_text}", 'status': 'action'})
                                    
                                    # Locate and Type
                                    input_el = (await page.query_selector_all('input[type="text"], input[type="search"], #twotabsearchtextbox'))[input_id - 100]
                                    if input_el:
                                        await input_el.click()
                                        await input_el.fill("") # Clear first
                                        await input_el.type(query_text, delay=100)
                                        await page.keyboard.press("Enter")
                                        await asyncio.sleep(3)
                                        await capture_screen(f"Searched: {query_text}")
                                        continue
                                except Exception as e:
                                    logging.error(f"Type failed: {e}")

                            if "CLICK:" in decision:
                                # ... existing click logic ...
                                try:
                                    link_id = int(re.search(r'\d+', decision.split("CLICK:")[1]).group())
                                    selected = next((l for l in page_data['links'] if l['id'] == link_id), None)
                                    if selected:
                                        if selected['url'] in history:
                                            socketio.emit('agent_step', {'step': "AI tried to repeat a visit. Redirecting...", 'status': 'info'})
                                        
                                        socketio.emit('agent_step', {'step': f"Navigating to: {selected['title']}", 'status': 'action'})
                                        
                                        # VISUAL INTERACTION
                                        try:
                                            # Find and highlight via JS first to ensure it's visible to user
                                            await page.evaluate(f'''(url) => {{
                                                const target = Array.from(document.querySelectorAll('a')).find(a => a.href === "{selected['url']}");
                                                if (target) {{
                                                    target.scrollIntoView({{behavior: 'smooth', block: 'center'}});
                                                    target.style.outline = '8px solid #00ff00';
                                                    target.style.backgroundColor = 'rgba(0, 255, 0, 0.1)';
                                                }}
                                            }}''')
                                            await asyncio.sleep(1)
                                            
                                            # Real Mouse Movement and Click
                                            link_el = await page.query_selector(f'a[href="{selected["url"]}"]')
                                            if link_el:
                                                await link_el.click()
                                            else:
                                                await page.goto(selected['url'], timeout=30000)
                                        except Exception as e:
                                            logging.error(f"Visual click failed: {e}")
                                            await page.goto(selected['url'], timeout=30000)
                                        
                                        history.append(selected['url'])
                                        await capture_screen(f"Navigated to: {selected['title']}")
                                        continue
                                except: pass

                            socketio.emit('agent_step', {'step': "Brain is processing deeper content...", 'status': 'thinking'})
                        except Exception as e:
                            logging.error(f"Loop error: {e}")
                            socketio.emit('agent_step', {'step': "System delay. Retrying...", 'status': 'error'})
                            await asyncio.sleep(2)

                    # Final cleanup - only emit if we didn't finish with DONE
                    if not mission_successful:
                        socketio.emit('agent_finished', {'result': "Mission ended. I have explored the available pages for your request."})
                    
                finally:
                    stop_stream.set()
                    await stream_task
                    await browser.close()
                    if sid in active_missions:
                        del active_missions[sid]

            loop.run_until_complete(execute())
        except Exception as e:
            logging.error(f"Agent error: {str(e)}")
            socketio.emit('agent_error', {'error': str(e)})
        finally:
            loop.close()

    import threading
    threading.Thread(target=run_async_agent).start()



if __name__ == '__main__':
    socketio.run(app, host='0.0.0.0', port=8888, debug=False, allow_unsafe_werkzeug=True)
