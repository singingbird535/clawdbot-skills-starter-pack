#!/usr/bin/env node

/**
 * Email Digest Generator for Clawdbot
 * Smart email summaries with priority filtering
 */

const fs = require('fs');
const path = require('path');

// Check for required dependency
let Imap;
try {
  Imap = require('imap');
} catch (error) {
  console.error('❌ Missing dependency: node-imap');
  console.error('Install with: npm install imap');
  process.exit(1);
}

const { simpleParser } = require('mailparser');

const CREDS_FILE = path.join(__dirname, 'credentials.json');
const CONFIG_FILE = path.join(__dirname, 'config.json');
const STATE_FILE = path.join(__dirname, 'state.json');

// Default configuration
const DEFAULT_CONFIG = {
  mode: 'daily',
  digestTime: '09:00',
  quietHours: {
    start: '22:00',
    end: '08:00'
  },
  vipSenders: [],
  urgentKeywords: ['urgent', 'asap', 'important', 'deadline'],
  skipFolders: ['Spam', 'Promotions'],
  maxEmails: 20,
  markAsRead: false
};

// Load credentials
function loadCredentials() {
  if (!fs.existsSync(CREDS_FILE)) {
    console.error('❌ Missing credentials.json');
    console.error('Create it with your email settings. See SKILL.md for format.');
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(CREDS_FILE, 'utf8'));
}

// Load or create config
function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) };
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2));
  return DEFAULT_CONFIG;
}

// Load state
function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  }
  return {
    lastCheck: 0,
    lastDigest: 0
  };
}

// Save state
function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

// Parse time string (HH:MM) to minutes since midnight
function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

// Check if current time is within quiet hours
function isQuietHours(config) {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  
  const startMinutes = parseTime(config.quietHours.start);
  const endMinutes = parseTime(config.quietHours.end);
  
  if (startMinutes > endMinutes) {
    // Quiet hours cross midnight
    return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
  } else {
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
  }
}

// Check if sender is VIP
function isVIPSender(email, config) {
  const sender = email.from?.text?.toLowerCase() || '';
  return config.vipSenders.some(vip => sender.includes(vip.toLowerCase()));
}

// Check if email contains urgent keywords
function hasUrgentKeyword(email, config) {
  const subject = (email.subject || '').toLowerCase();
  const text = (email.text || '').toLowerCase();
  
  return config.urgentKeywords.some(keyword => 
    subject.includes(keyword.toLowerCase()) || 
    text.includes(keyword.toLowerCase())
  );
}

// Categorize email
function categorizeEmail(email, config) {
  if (isVIPSender(email, config) || hasUrgentKeyword(email, config)) {
    return 'urgent';
  }
  
  // Additional heuristics for "important"
  const subject = email.subject || '';
  if (subject.includes('Re:') || subject.includes('Fwd:')) {
    return 'important'; // Replies/forwards are usually important
  }
  
  return 'other';
}

// Format time ago
function timeAgo(date) {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  
  if (seconds < 60) return 'just now';
  
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Fetch emails via IMAP
async function fetchEmails(credentials, config) {
  return new Promise((resolve, reject) => {
    const imap = new Imap({
      user: credentials.email,
      password: credentials.password,
      host: credentials.imap.host,
      port: credentials.imap.port,
      tls: credentials.imap.tls
    });

    const emails = [];

    imap.once('ready', () => {
      imap.openBox('INBOX', false, (err, box) => {
        if (err) {
          imap.end();
          return reject(err);
        }

        // Search for unseen emails
        imap.search(['UNSEEN'], (err, results) => {
          if (err) {
            imap.end();
            return reject(err);
          }

          if (results.length === 0) {
            imap.end();
            return resolve([]);
          }

          // Limit to maxEmails
          const uids = results.slice(0, config.maxEmails);
          const fetch = imap.fetch(uids, { bodies: '' });

          fetch.on('message', (msg, seqno) => {
            let buffer = '';

            msg.on('body', (stream, info) => {
              stream.on('data', (chunk) => {
                buffer += chunk.toString('utf8');
              });
            });

            msg.once('end', async () => {
              try {
                const parsed = await simpleParser(buffer);
                emails.push({
                  uid: seqno,
                  from: parsed.from,
                  subject: parsed.subject,
                  date: parsed.date,
                  text: parsed.text?.substring(0, 500) // First 500 chars
                });
              } catch (error) {
                console.error('Error parsing email:', error);
              }
            });
          });

          fetch.once('error', (err) => {
            imap.end();
            reject(err);
          });

          fetch.once('end', () => {
            imap.end();
            resolve(emails);
          });
        });
      });
    });

    imap.once('error', (err) => {
      reject(err);
    });

    imap.connect();
  });
}

// Generate digest
function generateDigest(emails, config) {
  const categorized = {
    urgent: [],
    important: [],
    other: []
  };

  for (const email of emails) {
    const category = categorizeEmail(email, config);
    categorized[category].push(email);
  }

  // Sort by date (newest first)
  for (const category in categorized) {
    categorized[category].sort((a, b) => b.date - a.date);
  }

  let output = [];
  output.push(`📬 Email Digest (${emails.length} new email${emails.length !== 1 ? 's' : ''})\n`);

  if (categorized.urgent.length > 0) {
    output.push(`🔴 URGENT (${categorized.urgent.length})`);
    output.push('---');
    for (const email of categorized.urgent) {
      output.push(`From: ${email.from.text}`);
      output.push(`Subject: ${email.subject}`);
      output.push(`Time: ${timeAgo(email.date)}`);
      output.push('');
    }
  }

  if (categorized.important.length > 0) {
    output.push(`🟡 IMPORTANT (${categorized.important.length})`);
    output.push('---');
    for (const email of categorized.important) {
      output.push(`From: ${email.from.text}`);
      output.push(`Subject: ${email.subject}`);
      output.push(`Time: ${timeAgo(email.date)}`);
      output.push('');
    }
  }

  if (categorized.other.length > 0) {
    output.push(`🟢 OTHER (${categorized.other.length})`);
    const subjects = categorized.other.slice(0, 5).map(e => `- ${e.subject}`);
    output.push(...subjects);
    
    if (categorized.other.length > 5) {
      output.push(`... and ${categorized.other.length - 5} more`);
    }
    output.push('');
  }

  return output.join('\n');
}

// Command: test connection
async function cmdTest(credentials, config) {
  console.log('Testing email connection...');
  
  try {
    const emails = await fetchEmails(credentials, config);
    console.log(`✅ Connected successfully!`);
    console.log(`📬 Found ${emails.length} unread email${emails.length !== 1 ? 's' : ''}`);
  } catch (error) {
    console.error('❌ Connection failed:', error.message);
    process.exit(1);
  }
}

// Command: generate digest now
async function cmdNow(credentials, config) {
  try {
    const emails = await fetchEmails(credentials, config);
    
    if (emails.length === 0) {
      console.log('📭 No new emails.');
      return;
    }
    
    const digest = generateDigest(emails, config);
    console.log(digest);
    
    // Update state
    const state = loadState();
    state.lastDigest = Date.now();
    saveState(state);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

// Command: heartbeat check
async function cmdHeartbeat(credentials, config) {
  // Check quiet hours
  if (isQuietHours(config)) {
    return; // Silent during quiet hours
  }
  
  const state = loadState();
  const now = Date.now();
  
  // Check if it's time for digest
  const timeSinceLastDigest = now - state.lastDigest;
  const digestInterval = config.mode === 'hourly' ? 
    60 * 60 * 1000 : // 1 hour
    24 * 60 * 60 * 1000; // 24 hours
  
  if (timeSinceLastDigest < digestInterval) {
    return; // Not time yet
  }
  
  try {
    const emails = await fetchEmails(credentials, config);
    
    if (emails.length === 0) {
      state.lastDigest = now;
      saveState(state);
      return; // No emails, update timestamp anyway
    }
    
    const digest = generateDigest(emails, config);
    console.log(digest);
    
    state.lastDigest = now;
    saveState(state);
    
  } catch (error) {
    // Silent fail on heartbeat to avoid spam
    console.error('⚠️ Email check failed (will retry next time)');
  }
}

// Main
async function main() {
  const command = process.argv[2] || 'now';
  
  try {
    const credentials = loadCredentials();
    const config = loadConfig();
    
    switch (command) {
      case 'test':
        await cmdTest(credentials, config);
        break;
      case 'now':
        await cmdNow(credentials, config);
        break;
      case 'heartbeat':
        await cmdHeartbeat(credentials, config);
        break;
      default:
        console.log('Usage: generate-digest.js [test|now|heartbeat]');
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Fatal error:', error.message);
    process.exit(1);
  }
}

main();
