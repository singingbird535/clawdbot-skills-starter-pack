# Meeting Notes - Structured Meeting Documentation

**Never lose track of meeting decisions and action items again.**

## What It Does

- Creates structured meeting notes from templates
- Captures attendees, topics, decisions, action items
- Automatic formatting and organization
- Generates meeting summaries
- Tracks action items across meetings
- Exports to Markdown, PDF, or Notion
- Weekly/monthly meeting digests

## Perfect For

- Remote workers with lots of meetings
- Project managers
- Team leads
- Anyone who attends multiple meetings daily
- Solo entrepreneurs tracking client calls

## Installation

```bash
# Install the skill
cp -r meeting-notes ~/.clawdbot/skills/

# Make executable
chmod +x ~/.clawdbot/skills/meeting-notes/take-notes.js
```

## Configuration

Create `~/.clawdbot/config/meeting-notes.json`:

```json
{
  "notesDir": "~/Documents/meetings",
  "templates": {
    "default": {
      "sections": ["Attendees", "Agenda", "Discussion", "Decisions", "Action Items", "Next Meeting"]
    },
    "standup": {
      "sections": ["Yesterday", "Today", "Blockers"]
    },
    "retrospective": {
      "sections": ["What Went Well", "What Didn't", "Action Items"]
    }
  },
  "autoSave": true,
  "generateSummary": true,
  "trackActionItems": true
}
```

## Usage

### Start a Meeting
```bash
node take-notes.js --new "Weekly Standup"
```

### Use Template
```bash
node take-notes.js --new "Sprint Retro" --template retrospective
```

### Add Section
```bash
node take-notes.js --add-section "Decisions" "We will use TypeScript for the new API"
```

### Add Action Item
```bash
node take-notes.js --action "John: Finish API docs by Friday"
```

### Finish Meeting
```bash
node take-notes.js --finish
```

### List Recent Meetings
```bash
node take-notes.js --list --days 7
```

### Generate Summary
```bash
node take-notes.js --summary "2024-02-01-weekly-standup"
```

## Clawdbot Integration

### During Meeting
```
You: "New meeting: Product Planning"
Clawd: *creates structured note*

You: "Add decision: Use PostgreSQL for database"
Clawd: *adds to Decisions section*

You: "Action for Sarah: Review designs by Wednesday"
Clawd: *adds action item*

You: "Finish meeting"
Clawd: *generates summary and action item list*
```

### In HEARTBEAT.md
```markdown
## Meeting Follow-ups
Check for upcoming action item deadlines:
- If action items due within 24h: remind
- If overdue: alert
- Weekly: send action items digest
```

## Templates

### Default Meeting
```markdown
# Meeting: [Title]
Date: [Date]
Duration: [Duration]

## Attendees
- [Name 1]
- [Name 2]

## Agenda
1. [Topic 1]
2. [Topic 2]

## Discussion
- [Notes]

## Decisions
- [Decision 1]
- [Decision 2]

## Action Items
- [ ] [Who]: [What] - Due: [Date]
- [ ] [Who]: [What] - Due: [Date]

## Next Meeting
Date: [Date]
Agenda: [Topics]
```

### Standup
```markdown
# Standup - [Date]

## [Name 1]
**Yesterday:**
- [What they did]

**Today:**
- [What they'll do]

**Blockers:**
- [Any issues]

## [Name 2]
...
```

### Retrospective
```markdown
# Sprint Retrospective - [Date]

## What Went Well 🎉
- [Success 1]
- [Success 2]

## What Didn't Go Well ⚠️
- [Issue 1]
- [Issue 2]

## Action Items 🎯
- [ ] [Improvement 1]
- [ ] [Improvement 2]
```

## Example Session

```bash
$ node take-notes.js --new "Q1 Planning" --template default

📝 Starting meeting: Q1 Planning
Template: default
Time: 10:30 AM

$ node take-notes.js --add-attendee "Sarah (PM)" "John (Dev)" "Alice (Design)"

✅ Added 3 attendees

$ node take-notes.js --add-section "Decisions" "Launch MVP by March 15"

✅ Added to Decisions

$ node take-notes.js --action "John: Set up CI/CD pipeline - Due: 2024-02-15"

✅ Action item added
   Assignee: John
   Task: Set up CI/CD pipeline
   Due: February 15, 2024

$ node take-notes.js --finish

✅ Meeting finished
   Duration: 45 minutes
   Decisions: 3
   Action Items: 5
   
📄 Saved to: ~/Documents/meetings/2024-02-01-q1-planning.md

📊 Summary:
   - MVP launch date set: March 15
   - CI/CD pipeline needed
   - Design review scheduled for next week
   
📋 Action Items:
   - John: CI/CD pipeline (Due: Feb 15)
   - Sarah: Update roadmap (Due: Feb 10)
   - Alice: Create wireframes (Due: Feb 12)
   - John: Database migration (Due: Feb 20)
   - Sarah: Stakeholder update (Due: Feb 8)
```

## Action Item Tracking

### View All Action Items
```bash
node take-notes.js --actions

📋 Active Action Items:

🔴 Overdue (2):
- John: Database migration (Due: 2024-01-30) [Product Planning]
- Sarah: Update roadmap (Due: 2024-02-01) [Q1 Planning]

🟡 Due Soon (3):
- Alice: Wireframes (Due: 2024-02-05) [Q1 Planning]
- John: CI/CD setup (Due: 2024-02-07) [Sprint Planning]
- Sarah: Blog post (Due: 2024-02-08) [Marketing Sync]

🟢 Upcoming (12):
...
```

### Mark Action Item Complete
```bash
node take-notes.js --complete "Database migration"

✅ Marked complete: Database migration (John)
```

## Export

### Markdown (default)
```bash
node take-notes.js --export "2024-02-01-q1-planning"
```

### PDF
```bash
node take-notes.js --export "2024-02-01-q1-planning" --format pdf
```

### Notion (requires Notion integration)
```bash
node take-notes.js --export "2024-02-01-q1-planning" --format notion
```

## Digests

### Weekly Digest
```bash
node take-notes.js --digest --week

📊 Weekly Meeting Digest (Jan 29 - Feb 4, 2024)

📅 Meetings: 8
⏱️  Total Time: 6h 30m
👥 Participants: 12 unique

📝 Top Decisions:
1. MVP launch date: March 15
2. New design system adoption
3. Weekly deployment cadence

✅ Completed Action Items: 15
⏳ Pending Action Items: 8
🔴 Overdue: 2
```

## Advanced

### AI Summary (with Clawdbot)

```javascript
// Auto-generate intelligent summary
async function generateAISummary(noteContent) {
  // Send to Clawdbot for summarization
  return await clawdbot.run({
    prompt: `Summarize this meeting:\n\n${noteContent}`,
    maxLength: 200
  });
}
```

### Integrations

**Calendar Sync:**
- Auto-create notes from calendar events
- Pre-fill attendees from calendar
- Set reminders for action items

**Slack/Discord:**
- Post meeting summary to channel
- DM action items to assignees
- Weekly digest in team channel

**Notion/Confluence:**
- Sync notes to team wiki
- Link related documents
- Track in project database

## Tips

**During Meetings:**
- Use voice dictation: faster than typing
- Focus on decisions and action items
- Don't transcribe everything - capture key points

**After Meetings:**
- Review and clean up notes within 1 hour
- Send summary to attendees
- Add action items to task manager

**Templates:**
- Create custom templates for recurring meetings
- Include standard agenda items
- Pre-fill known attendees

## Troubleshooting

**Notes not saving:**
- Check notesDir exists and is writable
- Verify autoSave is enabled

**Action items not tracking:**
- Ensure trackActionItems is true
- Use format: `[Name]: [Task] - Due: [Date]`

**Summary generation slow:**
- Reduce note length
- Disable AI summary for quick meetings

## Why Use This?

**Stop losing important info:**
- Decisions documented
- Action items tracked
- Meeting history searchable

**Save time:**
- Templates = faster note-taking
- Auto-formatting = no manual cleanup
- Summaries = quick review

**Stay accountable:**
- Action items with assignees
- Due date tracking
- Overdue alerts

## License

MIT - Use freely in your Clawdbot setup!
