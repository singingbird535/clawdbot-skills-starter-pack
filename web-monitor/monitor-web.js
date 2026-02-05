#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');

// Simple HTML parser (no external deps for core functionality)
const CONFIG_FILE = path.join(__dirname, 'config.json');
const STATE_FILE = path.join(__dirname, 'state.json');
const SNAPSHOTS_DIR = path.join(__dirname, 'snapshots');

// Ensure directories exist
if (!fs.existsSync(SNAPSHOTS_DIR)) {
  fs.mkdirSync(SNAPSHOTS_DIR, { recursive: true });
}

// Load or initialize config
function loadConfig() {
  if (!fs.existsSync(CONFIG_FILE)) {
    return { monitors: [] };
  }
  return JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8'));
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

// Load or initialize state
function loadState() {
  if (!fs.existsSync(STATE_FILE)) {
    return { monitors: {} };
  }
  return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

// Fetch URL content
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
      }
    };
    
    client.get(url, options, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

// Simple HTML cleaning (remove dynamic content)
function cleanHtml(html) {
  // Remove timestamps, IDs, counters
  return html
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/g, 'TIMESTAMP') // ISO dates
    .replace(/timestamp["\s:=]+\d+/gi, 'timestamp=X') // Unix timestamps
    .replace(/\b\d{13}\b/g, 'TIMESTAMP') // Millisecond timestamps
    .replace(/id=["'][^"']+["']/gi, 'id="ID"') // HTML IDs
    .replace(/data-id=["'][^"']+["']/gi, 'data-id="ID"') // Data IDs
    .replace(/\bviews?:\s*\d+/gi, 'views:X') // View counters
    .replace(/\b[a-f0-9]{32}\b/gi, 'HASH'); // MD5 hashes
}

// Extract content by CSS selector (basic implementation)
function extractContent(html, selector) {
  if (!selector) return cleanHtml(html);
  
  // Very basic selector support (class and id only)
  let content = html;
  
  if (selector.startsWith('.')) {
    const className = selector.slice(1);
    const regex = new RegExp(`<[^>]+class=["'][^"']*${className}[^"']*["'][^>]*>([\\s\\S]*?)</[^>]+>`, 'gi');
    const matches = html.match(regex);
    if (matches) content = matches.join('\n');
  } else if (selector.startsWith('#')) {
    const id = selector.slice(1);
    const regex = new RegExp(`<[^>]+id=["']${id}["'][^>]*>([\\s\\S]*?)</[^>]+>`, 'i');
    const match = html.match(regex);
    if (match) content = match[0];
  }
  
  return cleanHtml(content);
}

// Compute content hash
function hashContent(content) {
  return crypto.createHash('md5').update(content).digest('hex');
}

// Detect change type
function detectChange(oldContent, newContent) {
  const oldLines = oldContent.split('\n').filter(l => l.trim());
  const newLines = newContent.split('\n').filter(l => l.trim());
  
  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  
  const added = [...newSet].filter(line => !oldSet.has(line));
  const removed = [...oldSet].filter(line => !newSet.has(line));
  
  let changeType = 'modified';
  let summary = '';
  
  if (added.length > 0 && removed.length === 0) {
    changeType = 'addition';
    summary = `${added.length} new elements added`;
  } else if (removed.length > 0 && added.length === 0) {
    changeType = 'removal';
    summary = `${removed.length} elements removed`;
  } else if (added.length > 0 || removed.length > 0) {
    changeType = 'content';
    summary = `${added.length} added, ${removed.length} removed`;
  }
  
  return { changeType, summary, added, removed };
}

// Check keywords
function checkKeywords(content, keywords) {
  if (!keywords || keywords.length === 0) return null;
  
  const found = keywords.filter(kw => 
    content.toLowerCase().includes(kw.toLowerCase())
  );
  
  return found.length > 0 ? found : null;
}

// Parse interval string to minutes
function parseInterval(interval) {
  const match = interval.match(/^(\d+)([mhd])$/);
  if (!match) return 60; // default 1 hour
  
  const value = parseInt(match[1]);
  const unit = match[2];
  
  switch(unit) {
    case 'm': return value;
    case 'h': return value * 60;
    case 'd': return value * 60 * 24;
    default: return 60;
  }
}

// Check if monitor should run
function shouldRun(monitor, state) {
  const monitorState = state.monitors[monitor.name];
  if (!monitorState) return true;
  
  const lastCheck = monitorState.lastCheck || 0;
  const intervalMinutes = parseInterval(monitor.checkInterval || '1h');
  const now = Date.now();
  const elapsed = (now - lastCheck) / 1000 / 60;
  
  return elapsed >= intervalMinutes;
}

// Check single monitor
async function checkMonitor(monitor, state) {
  console.log(`\n🔍 Checking: ${monitor.name}`);
  console.log(`   URL: ${monitor.url}`);
  
  try {
    const html = await fetchUrl(monitor.url);
    const content = extractContent(html, monitor.selector);
    const hash = hashContent(content);
    
    const monitorState = state.monitors[monitor.name] || {};
    const previousHash = monitorState.contentHash;
    
    // Update state
    state.monitors[monitor.name] = {
      ...monitorState,
      lastCheck: Date.now(),
      lastHash: hash,
      lastStatus: 'success'
    };
    
    // Save snapshot
    const snapshotFile = path.join(SNAPSHOTS_DIR, `${monitor.name.replace(/\s+/g, '-')}-${Date.now()}.html`);
    fs.writeFileSync(snapshotFile, content);
    
    // Check for changes
    if (previousHash && previousHash !== hash) {
      const previousSnapshotFile = monitorState.lastSnapshotFile;
      let previousContent = '';
      
      if (previousSnapshotFile && fs.existsSync(previousSnapshotFile)) {
        previousContent = fs.readFileSync(previousSnapshotFile, 'utf8');
      }
      
      const change = detectChange(previousContent, content);
      const keywordMatch = checkKeywords(content, monitor.keywords);
      
      console.log(`   ⚠️  CHANGE DETECTED!`);
      console.log(`   Type: ${change.changeType}`);
      console.log(`   Summary: ${change.summary}`);
      
      if (keywordMatch) {
        console.log(`   Keywords found: ${keywordMatch.join(', ')}`);
      }
      
      // Save change record
      state.monitors[monitor.name].lastChange = {
        timestamp: Date.now(),
        type: change.changeType,
        summary: change.summary,
        keywords: keywordMatch,
        snapshotFile
      };
      
      return {
        changed: true,
        monitor: monitor.name,
        url: monitor.url,
        ...change,
        keywords: keywordMatch
      };
    } else {
      console.log(`   ✅ No changes detected`);
      state.monitors[monitor.name].lastSnapshotFile = snapshotFile;
      return { changed: false, monitor: monitor.name };
    }
    
  } catch (error) {
    console.error(`   ❌ Error: ${error.message}`);
    state.monitors[monitor.name] = {
      ...(state.monitors[monitor.name] || {}),
      lastCheck: Date.now(),
      lastStatus: 'error',
      lastError: error.message
    };
    return { changed: false, monitor: monitor.name, error: error.message };
  }
}

// Main check function
async function checkAll() {
  const config = loadConfig();
  const state = loadState();
  
  if (config.monitors.length === 0) {
    console.log('No monitors configured. Use --add to create one.');
    return;
  }
  
  console.log(`📊 Checking ${config.monitors.length} monitors...\n`);
  
  const results = [];
  
  for (const monitor of config.monitors) {
    if (shouldRun(monitor, state)) {
      const result = await checkMonitor(monitor, state);
      results.push(result);
      
      // Small delay between requests
      await new Promise(resolve => setTimeout(resolve, 1000));
    } else {
      console.log(`\n⏭️  Skipping: ${monitor.name} (not scheduled yet)`);
    }
  }
  
  saveState(state);
  
  // Report changes
  const changes = results.filter(r => r.changed);
  if (changes.length > 0) {
    console.log(`\n\n🚨 CHANGES DETECTED (${changes.length}):\n`);
    changes.forEach(change => {
      console.log(`📌 ${change.monitor}`);
      console.log(`   ${change.url}`);
      console.log(`   ${change.summary}`);
      if (change.keywords) {
        console.log(`   Keywords: ${change.keywords.join(', ')}`);
      }
      console.log('');
    });
  } else {
    console.log('\n✅ All monitors checked. No changes detected.');
  }
  
  return changes;
}

// CLI command handlers
function addMonitor(args) {
  const config = loadConfig();
  
  const monitor = {
    name: args.name,
    url: args.url,
    selector: args.selector || null,
    checkInterval: args.interval || '1h',
    notifyOn: args.notify ? args.notify.split(',') : ['content', 'structure'],
    keywords: args.keywords ? args.keywords.split(',') : []
  };
  
  config.monitors.push(monitor);
  saveConfig(config);
  
  console.log(`✅ Monitor added: ${monitor.name}`);
  console.log(`   URL: ${monitor.url}`);
  console.log(`   Check interval: ${monitor.checkInterval}`);
}

function listMonitors() {
  const config = loadConfig();
  const state = loadState();
  
  if (config.monitors.length === 0) {
    console.log('No monitors configured.');
    return;
  }
  
  console.log(`\n📋 Configured Monitors (${config.monitors.length}):\n`);
  
  config.monitors.forEach((monitor, i) => {
    const monitorState = state.monitors[monitor.name] || {};
    const lastCheck = monitorState.lastCheck 
      ? new Date(monitorState.lastCheck).toLocaleString()
      : 'never';
    
    console.log(`${i + 1}. ${monitor.name}`);
    console.log(`   URL: ${monitor.url}`);
    console.log(`   Interval: ${monitor.checkInterval}`);
    console.log(`   Last check: ${lastCheck}`);
    console.log(`   Status: ${monitorState.lastStatus || 'pending'}`);
    console.log('');
  });
}

function showStatus() {
  const config = loadConfig();
  const state = loadState();
  
  console.log('\n📊 Web Monitor Status\n');
  console.log(`Total monitors: ${config.monitors.length}`);
  console.log(`Snapshots directory: ${SNAPSHOTS_DIR}`);
  console.log(`Snapshots stored: ${fs.readdirSync(SNAPSHOTS_DIR).length}`);
  
  const monitorsWithChanges = Object.values(state.monitors)
    .filter(m => m.lastChange);
  
  console.log(`Monitors with recent changes: ${monitorsWithChanges.length}\n`);
  
  if (monitorsWithChanges.length > 0) {
    console.log('Recent changes:');
    monitorsWithChanges.forEach(m => {
      if (m.lastChange) {
        console.log(`  - ${m.lastChange.timestamp ? new Date(m.lastChange.timestamp).toLocaleString() : 'unknown'}`);
        console.log(`    ${m.lastChange.summary}`);
      }
    });
  }
}

// CLI
const args = process.argv.slice(2);

if (args.includes('--help') || args.length === 0) {
  console.log(`
Web Monitor - Track website changes

Usage:
  node monitor-web.js --check              Check all monitors
  node monitor-web.js --add <options>      Add new monitor
  node monitor-web.js --list               List all monitors
  node monitor-web.js --status             Show status summary

Add options:
  --name "Name"           Monitor name
  --url "https://..."     URL to monitor
  --selector ".class"     CSS selector (optional)
  --interval "1h"         Check interval (e.g., "30m", "6h", "1d")
  --keywords "word1,word2" Keywords to watch for
  --notify "content,structure" Notification types

Examples:
  node monitor-web.js --add --name "Pricing" --url "https://example.com/pricing" --interval "6h"
  node monitor-web.js --add --name "Stock" --url "https://store.com/product" --keywords "in stock,available"
  `);
  process.exit(0);
}

// Parse args into object
function parseArgs(args) {
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const value = args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
      parsed[key] = value;
      if (value !== true) i++;
    }
  }
  return parsed;
}

const parsedArgs = parseArgs(args);

// Execute command
(async () => {
  if (parsedArgs.check !== undefined) {
    await checkAll();
  } else if (parsedArgs.add !== undefined) {
    addMonitor(parsedArgs);
  } else if (parsedArgs.list !== undefined) {
    listMonitors();
  } else if (parsedArgs.status !== undefined) {
    showStatus();
  } else {
    console.log('Unknown command. Use --help for usage.');
  }
})();
