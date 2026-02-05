#!/usr/bin/env node

/**
 * Calendar Integration for Clawdbot
 * Checks calendar and sends proactive reminders
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const CONFIG_FILE = path.join(__dirname, 'config.json');
const STATE_FILE = path.join(__dirname, 'notified.json');

// Default configuration
const DEFAULT_CONFIG = {
  source: 'macos',
  notifications: {
    morning: '08:00',
    reminders: ['1day', '1hour', '30min']
  },
  timezone: 'Asia/Seoul',
  calendars: [] // empty = all calendars
};

// Load or create config
function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    return { ...DEFAULT_CONFIG, ...JSON.parse(fs.readFileSync(CONFIG_FILE, 'utf8')) };
  }
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(DEFAULT_CONFIG, null, 2));
  return DEFAULT_CONFIG;
}

// Load notified events state
function loadState() {
  if (fs.existsSync(STATE_FILE)) {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    // Clean old entries (>7 days)
    const cutoff = Date.now() - 7 * 24 * 60 * 60 * 1000;
    state.notified = state.notified.filter(e => e.time > cutoff);
    return state;
  }
  return { notified: [] };
}

// Save state
function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

// Check if event was already notified for this reminder type
function wasNotified(state, eventId, reminderType) {
  return state.notified.some(e => e.id === eventId && e.type === reminderType);
}

// Mark event as notified
function markNotified(state, eventId, reminderType) {
  state.notified.push({
    id: eventId,
    type: reminderType,
    time: Date.now()
  });
  saveState(state);
}

// Parse time string (HH:MM) to minutes since midnight
function parseTime(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

// Get current time in minutes since midnight
function getCurrentTimeMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

// Format date
function formatDate(date) {
  return date.toLocaleDateString('en-US', { 
    weekday: 'short', 
    month: 'short', 
    day: 'numeric' 
  });
}

// Format time
function formatTime(date) {
  return date.toLocaleTimeString('en-US', { 
    hour: '2-digit', 
    minute: '2-digit',
    hour12: false
  });
}

// Get events from macOS Calendar using AppleScript
function getMacOSEvents(startDate, endDate) {
  const script = `
    tell application "Calendar"
      set startDate to (current date)
      set time of startDate to 0
      set startDate to startDate + (${Math.floor((startDate - Date.now()) / 1000)})
      
      set endDate to (current date)
      set time of endDate to 0
      set endDate to endDate + (${Math.floor((endDate - Date.now()) / 1000)})
      
      set eventList to {}
      repeat with cal in calendars
        set calEvents to (every event of cal whose start date is greater than or equal to startDate and start date is less than or equal to endDate)
        set eventList to eventList & calEvents
      end repeat
      
      set output to ""
      repeat with evt in eventList
        set output to output & "TITLE:" & (summary of evt) & "\\n"
        set output to output & "START:" & (start date of evt) & "\\n"
        set output to output & "END:" & (end date of evt) & "\\n"
        set output to output & "LOCATION:" & (location of evt) & "\\n"
        set output to output & "NOTES:" & (description of evt) & "\\n"
        set output to output & "---\\n"
      end repeat
      
      return output
    end tell
  `;

  try {
    const result = execSync(`osascript -e '${script.replace(/'/g, "'\"'\"'")}'`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'ignore']
    });
    
    return parseAppleScriptOutput(result);
  } catch (error) {
    console.error('❌ Error reading macOS Calendar. Make sure Calendar app has permission.');
    return [];
  }
}

// Parse AppleScript output
function parseAppleScriptOutput(output) {
  const events = [];
  const eventBlocks = output.split('---\n').filter(b => b.trim());
  
  for (const block of eventBlocks) {
    const lines = block.split('\n');
    const event = {};
    
    for (const line of lines) {
      if (line.startsWith('TITLE:')) event.title = line.substring(6).trim();
      if (line.startsWith('START:')) event.start = new Date(line.substring(6).trim());
      if (line.startsWith('END:')) event.end = new Date(line.substring(4).trim());
      if (line.startsWith('LOCATION:')) event.location = line.substring(9).trim();
      if (line.startsWith('NOTES:')) event.notes = line.substring(6).trim();
    }
    
    if (event.title && event.start) {
      event.id = `${event.title}-${event.start.getTime()}`;
      events.push(event);
    }
  }
  
  return events.sort((a, b) => a.start - b.start);
}

// Get events for date range
function getEvents(config, startDate, endDate) {
  if (config.source === 'macos') {
    return getMacOSEvents(startDate, endDate);
  } else if (config.source === 'google') {
    console.error('❌ Google Calendar not yet implemented. Use source: "macos" in config.json');
    return [];
  }
  return [];
}

// Format event for display
function formatEvent(event, includeDate = false) {
  const startTime = formatTime(event.start);
  const endTime = formatTime(event.end);
  const date = includeDate ? formatDate(event.start) + ' ' : '';
  
  let output = `${date}${startTime}-${endTime} ${event.title}`;
  if (event.location && event.location !== 'missing value') {
    output += `\n  📍 ${event.location}`;
  }
  if (event.notes && event.notes !== 'missing value') {
    output += `\n  📝 ${event.notes}`;
  }
  
  return output;
}

// Calculate time until event
function getTimeUntil(event) {
  return event.start - Date.now();
}

// Format time duration
function formatDuration(ms) {
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  return `${minutes}m`;
}

// Check if it's time for morning briefing
function shouldSendMorningBriefing(config) {
  const morningTime = parseTime(config.notifications.morning);
  const currentTime = getCurrentTimeMinutes();
  
  // Send within 30 minutes of configured morning time
  return Math.abs(currentTime - morningTime) <= 30;
}

// Command: today's events
function cmdToday(config) {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  
  const endOfDay = new Date(now);
  endOfDay.setHours(23, 59, 59, 999);
  
  const events = getEvents(config, startOfDay, endOfDay);
  
  if (events.length === 0) {
    console.log('📅 No events today. Enjoy your free time!');
    return;
  }
  
  console.log(`📅 Today's Schedule (${events.length} event${events.length > 1 ? 's' : ''})\n`);
  
  for (const event of events) {
    console.log(formatEvent(event));
    console.log();
  }
}

// Command: week's events
function cmdWeek(config) {
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setHours(0, 0, 0, 0);
  
  const endOfWeek = new Date(now);
  endOfWeek.setDate(endOfWeek.getDate() + 7);
  endOfWeek.setHours(23, 59, 59, 999);
  
  const events = getEvents(config, startOfWeek, endOfWeek);
  
  if (events.length === 0) {
    console.log('📅 No events in the next 7 days.');
    return;
  }
  
  console.log(`📅 This Week (${events.length} event${events.length > 1 ? 's' : ''})\n`);
  
  for (const event of events) {
    console.log(formatEvent(event, true));
    console.log();
  }
}

// Command: heartbeat check
function cmdHeartbeat(config) {
  const state = loadState();
  const now = new Date();
  
  // Get next 48 hours of events
  const endDate = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const events = getEvents(config, now, endDate);
  
  if (events.length === 0) return; // Silent if no events
  
  let output = [];
  
  // Check for reminders
  for (const event of events) {
    const timeUntil = getTimeUntil(event);
    
    for (const reminder of config.notifications.reminders) {
      let threshold, reminderType;
      
      if (reminder === '30min') {
        threshold = 30 * 60 * 1000;
        reminderType = '30min';
      } else if (reminder === '1hour') {
        threshold = 60 * 60 * 1000;
        reminderType = '1hour';
      } else if (reminder === '1day') {
        threshold = 24 * 60 * 60 * 1000;
        reminderType = '1day';
      }
      
      // If event is within threshold and not yet notified
      if (timeUntil > 0 && timeUntil <= threshold && !wasNotified(state, event.id, reminderType)) {
        const timeStr = reminderType === '1day' ? 'tomorrow' : `in ${formatDuration(timeUntil)}`;
        output.push(`⏰ Reminder: ${event.title} starts ${timeStr}`);
        output.push(`   Time: ${formatTime(event.start)}-${formatTime(event.end)}`);
        
        if (event.location && event.location !== 'missing value') {
          output.push(`   Location: ${event.location}`);
        }
        
        markNotified(state, event.id, reminderType);
        output.push('');
      }
    }
  }
  
  // Morning briefing
  if (shouldSendMorningBriefing(config)) {
    const todayEvents = events.filter(e => {
      const eventDate = new Date(e.start);
      return eventDate.getDate() === now.getDate() &&
             eventDate.getMonth() === now.getMonth();
    });
    
    if (todayEvents.length > 0 && !wasNotified(state, 'morning-' + now.toDateString(), 'morning')) {
      output.push(`📅 Good morning! You have ${todayEvents.length} event${todayEvents.length > 1 ? 's' : ''} today:\n`);
      
      for (const event of todayEvents) {
        output.push(formatEvent(event));
        output.push('');
      }
      
      markNotified(state, 'morning-' + now.toDateString(), 'morning');
    }
  }
  
  if (output.length > 0) {
    console.log(output.join('\n'));
  }
}

// Main
function main() {
  const command = process.argv[2] || 'today';
  const config = loadConfig();
  
  try {
    switch (command) {
      case 'today':
        cmdToday(config);
        break;
      case 'week':
        cmdWeek(config);
        break;
      case 'heartbeat':
        cmdHeartbeat(config);
        break;
      default:
        console.log('Usage: check-calendar.js [today|week|heartbeat]');
        process.exit(1);
    }
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  }
}

main();
