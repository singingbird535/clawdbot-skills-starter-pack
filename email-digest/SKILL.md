# Email Digest Skill

**Category**: Productivity  
**Complexity**: Medium  
**Dependencies**: Node.js, IMAP access to email

## What It Does

Generates smart email digests instead of checking email constantly. Summarizes unread emails by priority and shows you what actually needs attention.

## Features

- 📬 Smart filtering (important vs. noise)
- 🎯 Priority detection (urgent keywords, VIP senders)
- 📊 Daily/hourly digest modes
- 🔕 Quiet hours support
- 📝 Clean summary format
- ⚡ Fast IMAP scanning

## Setup

### 1. Email credentials

Create `email-digest/credentials.json`:

```json
{
  "email": "your@email.com",
  "password": "your-app-password",
  "imap": {
    "host": "imap.gmail.com",
    "port": 993,
    "tls": true
  }
}
```

**For Gmail:**
1. Enable IMAP in settings
2. Create App Password (not your regular password)
3. Use app password in credentials.json

**For other providers:**
- Outlook: imap-mail.outlook.com
- Yahoo: imap.mail.yahoo.com
- iCloud: imap.mail.me.com

### 2. Configure digest

Edit `config.json`:

```json
{
  "mode": "daily",
  "digestTime": "09:00",
  "quietHours": {
    "start": "22:00",
    "end": "08:00"
  },
  "vipSenders": [
    "boss@company.com",
    "client@important.com"
  ],
  "urgentKeywords": [
    "urgent",
    "asap",
    "important",
    "deadline"
  ],
  "skipFolders": ["Spam", "Promotions"],
  "maxEmails": 20
}
```

### 3. Test

```bash
node email-digest/generate-digest.js test
```

### 4. Add to heartbeat

Edit `HEARTBEAT.md`:

```markdown
## Email Digest

Run: `node email-digest/generate-digest.js heartbeat`

Checks:
- New emails since last check
- Prioritizes VIP senders & urgent keywords
- Respects quiet hours
```

## Usage

### Generate digest
```bash
node email-digest/generate-digest.js
```

### Test connection
```bash
node email-digest/generate-digest.js test
```

### Force update (ignore quiet hours)
```bash
node email-digest/generate-digest.js now
```

## Output Example

```
📬 Email Digest (12 new emails)

🔴 URGENT (2)
---
From: boss@company.com
Subject: Q1 Report needed by Friday
Time: 2h ago

From: client@important.com  
Subject: URGENT: Server down
Time: 30m ago

🟡 IMPORTANT (3)
---
From: teammate@work.com
Subject: Code review ready
Time: 1h ago

...

🟢 OTHER (7)
GitHub notifications, newsletters, etc.
```

## How It Works

1. Connects to email via IMAP
2. Scans unread emails
3. Categorizes by:
   - VIP senders → Urgent
   - Urgent keywords → Urgent
   - Others → Important or Other
4. Formats digest
5. Marks as read (optional)

## Tips

- **Don't mark as read** if you want to process later
- **VIP senders** should be people you respond to immediately
- **Urgent keywords** should be terms your team uses
- **Quiet hours** prevent notification spam at night

## Privacy

- Credentials stored locally only
- No data sent to external servers
- IMAP connection is encrypted (TLS)

## Customization

Edit `generate-digest.js` to:
- Add custom filters
- Change priority logic
- Format output differently
- Integrate with todo list (auto-create tasks from emails)
