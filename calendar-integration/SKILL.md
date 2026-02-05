# Calendar Integration Skill

**Category**: Productivity  
**Complexity**: Medium  
**Dependencies**: Node.js, optional: Google Calendar API

## What It Does

Automatically checks your calendar and proactively reminds you about upcoming events. Integrates with system calendar (macOS Calendar) or Google Calendar.

## Features

- 🔔 Proactive reminders (30min, 1h, 1day before)
- 📅 Daily morning briefing (next 24h events)
- ⏰ Configurable notification times
- 🔗 Supports macOS Calendar & Google Calendar
- 📊 Weekly summary

## Setup

### 1. Install the skill

```bash
cd calendar-integration
chmod +x check-calendar.js
```

### 2. Choose your calendar source

**Option A: macOS Calendar (Easy)**
- No setup needed
- Works immediately on Mac

**Option B: Google Calendar (More reliable)**
1. Enable Google Calendar API
2. Download `credentials.json`
3. Place in `calendar-integration/` folder
4. Run first time to authorize

### 3. Configure notifications

Edit `config.json`:

```json
{
  "source": "macos",
  "notifications": {
    "morning": "08:00",
    "reminders": ["1day", "1hour", "30min"]
  },
  "timezone": "Asia/Seoul"
}
```

### 4. Add to heartbeat

Edit `HEARTBEAT.md`:

```markdown
## Calendar Check

Run: `node calendar-integration/check-calendar.js heartbeat`

Checks:
- Upcoming events in next 24h
- Reminders for events starting soon
- Weekly summary (Mondays)
```

## Usage

### Manual check
```bash
node calendar-integration/check-calendar.js today
```

### Next 7 days
```bash
node calendar-integration/check-calendar.js week
```

### Specific date
```bash
node calendar-integration/check-calendar.js 2026-02-14
```

## How It Works

1. Heartbeat triggers every ~30min
2. Script checks for events in configured timeframes
3. If event is approaching → sends notification
4. Tracks which events were already notified (no spam)

## Output Examples

**Morning briefing:**
```
📅 Today's Schedule (3 events)

09:00-10:00 Team Standup
  Location: Zoom
  
14:00-15:30 Client Meeting  
  Location: Office, Room 3A
  Note: Bring presentation
  
18:00-19:00 Dinner with Sarah
  Location: Italian Restaurant
```

**Reminder:**
```
⏰ Reminder: Team Standup starts in 30 minutes
   Time: 09:00-10:00
   Location: Zoom
```

## Tips

- Run morning briefing at your wake-up time
- Set reminders based on travel time needed
- Use weekly summary to plan ahead
- Combine with smart-todo for task scheduling

## Customization

Edit `check-calendar.js` to:
- Change notification format
- Add custom filters (e.g., skip personal events)
- Integrate with other tools (todo, notes)
- Add location-based reminders

## Privacy

- Calendar data stays local
- Google credentials stored locally only
- No data sent to external servers
