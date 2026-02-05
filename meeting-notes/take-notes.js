#!/usr/bin/env node

/**
 * Meeting Notes - Structured Meeting Documentation
 * Create and manage meeting notes with action item tracking
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Configuration
const CONFIG_PATH = path.join(os.homedir(), '.clawdbot', 'config', 'meeting-notes.json');
const STATE_PATH = path.join(os.homedir(), '.clawdbot', 'memory', 'meeting-notes-state.json');

// Default configuration
const DEFAULT_CONFIG = {
  notesDir: path.join(os.homedir(), 'Documents', 'meetings'),
  templates: {
    default: {
      sections: ['Attendees', 'Agenda', 'Discussion', 'Decisions', 'Action Items', 'Next Meeting']
    },
    standup: {
      sections: ['Yesterday', 'Today', 'Blockers']
    },
    retrospective: {
      sections: ['What Went Well', 'What Didn\'t', 'Action Items']
    }
  },
  autoSave: true,
  generateSummary: true,
  trackActionItems: true
};

// Load configuration
function loadConfig() {
  try {
    if (!fs.existsSync(CONFIG_PATH)) {
      return DEFAULT_CONFIG;
    }
    const data = fs.readFileSync(CONFIG_PATH, 'utf8');
    return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
  } catch (error) {
    return DEFAULT_CONFIG;
  }
}

// Load state
function loadState() {
  try {
    if (!fs.existsSync(STATE_PATH)) {
      return { activeMeeting: null, meetings: [], actionItems: [] };
    }
    const data = fs.readFileSync(STATE_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { activeMeeting: null, meetings: [], actionItems: [] };
  }
}

// Save state
function saveState(state) {
  const dir = path.dirname(STATE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

// Format date
function formatDate(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

// Format time
function formatTime(date = new Date()) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

// Create meeting filename
function createFilename(title, date) {
  const dateStr = formatDate(date);
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${dateStr}-${slug}.md`;
}

// Create meeting note from template
function createMeetingNote(title, template, config) {
  const now = new Date();
  const dateStr = formatDate(now);
  const timeStr = formatTime(now);
  
  const sections = template.sections || config.templates.default.sections;
  
  let content = `# Meeting: ${title}\n\n`;
  content += `**Date:** ${dateStr}\n`;
  content += `**Time:** ${timeStr}\n`;
  content += `**Duration:** _TBD_\n\n`;
  
  for (const section of sections) {
    content += `## ${section}\n\n`;
    
    if (section === 'Attendees') {
      content += `- _Add attendees_\n\n`;
    } else if (section === 'Action Items') {
      content += `- [ ] _Add action items_\n\n`;
    } else {
      content += `_Add notes here_\n\n`;
    }
  }
  
  return {
    title,
    date: now,
    startTime: now,
    content,
    sections: {},
    actionItems: [],
    attendees: []
  };
}

// Start new meeting
function startMeeting(title, templateName, config) {
  const state = loadState();
  
  if (state.activeMeeting) {
    console.log('⚠️  Active meeting already exists. Finish it first with --finish');
    return;
  }
  
  const template = config.templates[templateName] || config.templates.default;
  const meeting = createMeetingNote(title, template, config);
  
  state.activeMeeting = meeting;
  saveState(state);
  
  console.log(`📝 Starting meeting: ${title}`);
  console.log(`Template: ${templateName || 'default'}`);
  console.log(`Time: ${formatTime()}`);
}

// Add attendees
function addAttendees(names) {
  const state = loadState();
  
  if (!state.activeMeeting) {
    console.log('❌ No active meeting. Start one with --new');
    return;
  }
  
  for (const name of names) {
    if (!state.activeMeeting.attendees.includes(name)) {
      state.activeMeeting.attendees.push(name);
    }
  }
  
  saveState(state);
  console.log(`✅ Added ${names.length} attendees`);
}

// Add section content
function addSectionContent(sectionName, content) {
  const state = loadState();
  
  if (!state.activeMeeting) {
    console.log('❌ No active meeting. Start one with --new');
    return;
  }
  
  if (!state.activeMeeting.sections[sectionName]) {
    state.activeMeeting.sections[sectionName] = [];
  }
  
  state.activeMeeting.sections[sectionName].push(content);
  saveState(state);
  
  console.log(`✅ Added to ${sectionName}`);
}

// Parse action item
function parseActionItem(text) {
  // Format: "Name: Task - Due: Date"
  const match = text.match(/^([^:]+):\s*(.+?)(?:\s*-\s*Due:\s*(.+))?$/);
  
  if (!match) {
    return { assignee: 'Unknown', task: text, due: null };
  }
  
  return {
    assignee: match[1].trim(),
    task: match[2].trim(),
    due: match[3] ? match[3].trim() : null
  };
}

// Add action item
function addActionItem(text) {
  const state = loadState();
  
  if (!state.activeMeeting) {
    console.log('❌ No active meeting. Start one with --new');
    return;
  }
  
  const actionItem = parseActionItem(text);
  actionItem.id = Date.now();
  actionItem.meeting = state.activeMeeting.title;
  actionItem.completed = false;
  actionItem.createdAt = new Date();
  
  state.activeMeeting.actionItems.push(actionItem);
  state.actionItems.push(actionItem);
  
  saveState(state);
  
  console.log('✅ Action item added');
  console.log(`   Assignee: ${actionItem.assignee}`);
  console.log(`   Task: ${actionItem.task}`);
  if (actionItem.due) {
    console.log(`   Due: ${actionItem.due}`);
  }
}

// Finish meeting and save
function finishMeeting(config) {
  const state = loadState();
  
  if (!state.activeMeeting) {
    console.log('❌ No active meeting to finish');
    return;
  }
  
  const meeting = state.activeMeeting;
  const endTime = new Date();
  const durationMin = Math.floor((endTime - meeting.startTime) / 60000);
  
  // Build final content
  let content = `# Meeting: ${meeting.title}\n\n`;
  content += `**Date:** ${formatDate(meeting.date)}\n`;
  content += `**Time:** ${formatTime(meeting.startTime)}\n`;
  content += `**Duration:** ${durationMin} minutes\n\n`;
  
  // Attendees
  if (meeting.attendees.length > 0) {
    content += `## Attendees\n\n`;
    for (const attendee of meeting.attendees) {
      content += `- ${attendee}\n`;
    }
    content += '\n';
  }
  
  // Sections
  for (const [sectionName, items] of Object.entries(meeting.sections)) {
    content += `## ${sectionName}\n\n`;
    for (const item of items) {
      content += `- ${item}\n`;
    }
    content += '\n';
  }
  
  // Action Items
  if (meeting.actionItems.length > 0) {
    content += `## Action Items\n\n`;
    for (const item of meeting.actionItems) {
      const due = item.due ? ` (Due: ${item.due})` : '';
      content += `- [ ] **${item.assignee}**: ${item.task}${due}\n`;
    }
    content += '\n';
  }
  
  // Save to file
  const filename = createFilename(meeting.title, meeting.date);
  const filePath = path.join(config.notesDir, filename);
  
  if (!fs.existsSync(config.notesDir)) {
    fs.mkdirSync(config.notesDir, { recursive: true });
  }
  
  fs.writeFileSync(filePath, content);
  
  // Add to meetings history
  state.meetings.push({
    title: meeting.title,
    date: meeting.date,
    duration: durationMin,
    attendees: meeting.attendees,
    decisions: (meeting.sections['Decisions'] || []).length,
    actionItems: meeting.actionItems.length,
    filePath
  });
  
  state.activeMeeting = null;
  saveState(state);
  
  console.log('✅ Meeting finished');
  console.log(`   Duration: ${durationMin} minutes`);
  console.log(`   Decisions: ${(meeting.sections['Decisions'] || []).length}`);
  console.log(`   Action Items: ${meeting.actionItems.length}`);
  console.log(`\n📄 Saved to: ${filePath}`);
  
  // Generate summary
  if (config.generateSummary && meeting.sections['Decisions']) {
    console.log('\n📊 Summary:');
    for (const decision of meeting.sections['Decisions']) {
      console.log(`   - ${decision}`);
    }
  }
  
  // Show action items
  if (meeting.actionItems.length > 0) {
    console.log('\n📋 Action Items:');
    for (const item of meeting.actionItems) {
      const due = item.due ? ` (Due: ${item.due})` : '';
      console.log(`   - ${item.assignee}: ${item.task}${due}`);
    }
  }
}

// List recent meetings
function listMeetings(days = 7) {
  const state = loadState();
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  
  const recent = state.meetings.filter(m => new Date(m.date) >= cutoff);
  
  if (recent.length === 0) {
    console.log(`📅 No meetings in the last ${days} days`);
    return;
  }
  
  console.log(`📅 Recent Meetings (last ${days} days):\n`);
  
  for (const meeting of recent.reverse()) {
    const date = formatDate(new Date(meeting.date));
    console.log(`📝 ${meeting.title}`);
    console.log(`   Date: ${date}`);
    console.log(`   Duration: ${meeting.duration}m`);
    console.log(`   Attendees: ${meeting.attendees.length}`);
    console.log(`   Decisions: ${meeting.decisions}`);
    console.log(`   Action Items: ${meeting.actionItems}`);
    console.log(`   File: ${meeting.filePath}`);
    console.log('');
  }
}

// List action items
function listActionItems() {
  const state = loadState();
  const now = new Date();
  
  const active = state.actionItems.filter(item => !item.completed);
  
  if (active.length === 0) {
    console.log('✅ No active action items!');
    return;
  }
  
  console.log('📋 Active Action Items:\n');
  
  // Categorize
  const overdue = [];
  const dueSoon = [];
  const upcoming = [];
  
  for (const item of active) {
    if (!item.due) {
      upcoming.push(item);
      continue;
    }
    
    const dueDate = new Date(item.due);
    const daysUntil = Math.floor((dueDate - now) / (24 * 60 * 60 * 1000));
    
    if (daysUntil < 0) {
      overdue.push(item);
    } else if (daysUntil <= 3) {
      dueSoon.push(item);
    } else {
      upcoming.push(item);
    }
  }
  
  // Print
  if (overdue.length > 0) {
    console.log(`🔴 Overdue (${overdue.length}):`);
    for (const item of overdue) {
      console.log(`- ${item.assignee}: ${item.task} (Due: ${item.due}) [${item.meeting}]`);
    }
    console.log('');
  }
  
  if (dueSoon.length > 0) {
    console.log(`🟡 Due Soon (${dueSoon.length}):`);
    for (const item of dueSoon) {
      console.log(`- ${item.assignee}: ${item.task} (Due: ${item.due}) [${item.meeting}]`);
    }
    console.log('');
  }
  
  if (upcoming.length > 0) {
    console.log(`🟢 Upcoming (${upcoming.length}):`);
    for (const item of upcoming.slice(0, 10)) {
      const due = item.due ? ` (Due: ${item.due})` : '';
      console.log(`- ${item.assignee}: ${item.task}${due} [${item.meeting}]`);
    }
    if (upcoming.length > 10) {
      console.log(`   ... and ${upcoming.length - 10} more`);
    }
  }
}

// Mark action item complete
function completeActionItem(taskText) {
  const state = loadState();
  
  const item = state.actionItems.find(i => 
    !i.completed && i.task.toLowerCase().includes(taskText.toLowerCase())
  );
  
  if (!item) {
    console.log('❌ Action item not found');
    return;
  }
  
  item.completed = true;
  item.completedAt = new Date();
  
  saveState(state);
  
  console.log(`✅ Marked complete: ${item.task} (${item.assignee})`);
}

// Show help
function showHelp() {
  console.log(`
📝 Meeting Notes - Structured Meeting Documentation

Usage:
  node take-notes.js [command] [options]

Commands:
  --new <title>                Start new meeting
  --template <name>            Use template (default, standup, retrospective)
  --add-attendee <names...>    Add attendees to current meeting
  --add-section <name> <text>  Add content to section
  --action <text>              Add action item (format: "Name: Task - Due: Date")
  --finish                     Finish and save current meeting
  --list [--days N]            List recent meetings
  --actions                    List all action items
  --complete <task>            Mark action item complete

Examples:
  # Start meeting
  node take-notes.js --new "Weekly Standup" --template standup

  # Add attendees
  node take-notes.js --add-attendee "Sarah" "John" "Alice"

  # Add decision
  node take-notes.js --add-section "Decisions" "Use PostgreSQL"

  # Add action item
  node take-notes.js --action "John: Finish docs - Due: 2024-02-15"

  # Finish meeting
  node take-notes.js --finish

  # List recent meetings
  node take-notes.js --list --days 14

  # View action items
  node take-notes.js --actions

  # Mark complete
  node take-notes.js --complete "Finish docs"

Templates:
  - default: Standard meeting (Attendees, Agenda, Discussion, Decisions, Action Items)
  - standup: Daily standup (Yesterday, Today, Blockers)
  - retrospective: Sprint retro (What Went Well, What Didn't, Action Items)
`);
}

// Main
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  const config = loadConfig();
  
  if (args.includes('--new')) {
    const idx = args.indexOf('--new');
    const title = args[idx + 1];
    if (!title) {
      console.error('❌ Meeting title required');
      return;
    }
    
    const templateIdx = args.indexOf('--template');
    const template = templateIdx !== -1 ? args[templateIdx + 1] : 'default';
    
    startMeeting(title, template, config);
  } else if (args.includes('--add-attendee')) {
    const idx = args.indexOf('--add-attendee');
    const names = args.slice(idx + 1).filter(a => !a.startsWith('--'));
    addAttendees(names);
  } else if (args.includes('--add-section')) {
    const idx = args.indexOf('--add-section');
    const section = args[idx + 1];
    const content = args.slice(idx + 2).filter(a => !a.startsWith('--')).join(' ');
    if (!section || !content) {
      console.error('❌ Section name and content required');
      return;
    }
    addSectionContent(section, content);
  } else if (args.includes('--action')) {
    const idx = args.indexOf('--action');
    const text = args.slice(idx + 1).filter(a => !a.startsWith('--')).join(' ');
    if (!text) {
      console.error('❌ Action item text required');
      return;
    }
    addActionItem(text);
  } else if (args.includes('--finish')) {
    finishMeeting(config);
  } else if (args.includes('--list')) {
    const daysIdx = args.indexOf('--days');
    const days = daysIdx !== -1 ? parseInt(args[daysIdx + 1]) || 7 : 7;
    listMeetings(days);
  } else if (args.includes('--actions')) {
    listActionItems();
  } else if (args.includes('--complete')) {
    const idx = args.indexOf('--complete');
    const taskText = args.slice(idx + 1).filter(a => !a.startsWith('--')).join(' ');
    if (!taskText) {
      console.error('❌ Task text required');
      return;
    }
    completeActionItem(taskText);
  } else {
    console.error('❌ Unknown command');
    showHelp();
  }
}

if (require.main === module) {
  main();
}

module.exports = { startMeeting, addActionItem, finishMeeting };
