# Web Monitor Skill

Monitor websites for changes and get notified when content updates.

## Use Case

"Monitor my competitor's pricing page and notify me when prices change"
"Watch the product page and alert me when it's back in stock"
"Track the news site and let me know when new articles are posted"

## Features

- **URL Monitoring**: Track specific URLs for changes
- **Smart Diffing**: Detect meaningful changes (ignore timestamps, counters)
- **Selective Monitoring**: CSS selectors to watch specific page sections
- **Change Types**: Content, Structure, Addition, Removal
- **Notifications**: Proactive alerts on changes
- **Screenshot**: Visual comparison support
- **Schedule**: Configurable check frequency

## Files

- `SKILL.md` - This documentation
- `monitor-web.js` - Core monitoring script
- `config.json` - Monitor configurations

## Installation

```bash
# Install dependencies
npm install axios cheerio node-html-parser diff

# Copy files
cp -r web-monitor ~/.clawd/skills/

# Test
node ~/.clawd/skills/web-monitor/monitor-web.js --check
```

## Configuration

Create `config.json`:

```json
{
  "monitors": [
    {
      "name": "Competitor Pricing",
      "url": "https://competitor.com/pricing",
      "selector": ".pricing-table",
      "checkInterval": "6h",
      "notifyOn": ["content", "structure"]
    },
    {
      "name": "Product Stock",
      "url": "https://store.com/product/12345",
      "selector": ".stock-status",
      "checkInterval": "1h",
      "keywords": ["in stock", "available"]
    }
  ]
}
```

## Usage

### CLI Commands

```bash
# Check all monitors
node monitor-web.js --check

# Add new monitor
node monitor-web.js --add \
  --name "News Feed" \
  --url "https://news.com/tech" \
  --selector ".article-list" \
  --interval "30m"

# List monitors
node monitor-web.js --list

# Get status
node monitor-web.js --status

# Force check one
node monitor-web.js --force "Competitor Pricing"
```

### From Clawdbot

User: "Monitor the Apple website for new products"

Agent:
```javascript
const { exec } = require('child_process');

exec('node ~/.clawd/skills/web-monitor/monitor-web.js --add --name "Apple Products" --url "https://www.apple.com" --selector ".hero-product" --interval "6h"', 
  (error, stdout) => {
    // Notify user
  }
);
```

## Heartbeat Integration

Add to `HEARTBEAT.md`:

```markdown
## Web Monitors

Every 2-4 hours:
- Check if it's time to run monitors
- Run scheduled checks
- Report any changes found
```

## Detection Modes

1. **Content Change**: Text content modified
2. **Structure Change**: HTML structure altered
3. **Addition**: New elements appeared
4. **Removal**: Elements disappeared
5. **Keyword Match**: Specific words found

## Smart Filtering

Ignores:
- Timestamps
- View counters
- Session IDs
- Random strings
- Advertisement rotations

## Notification Format

```
🌐 Web Monitor Alert: Competitor Pricing

Change detected:
- URL: https://competitor.com/pricing
- Type: Content Change
- Summary: "Pro plan price changed from $99 to $79"

Last check: 2 hours ago
View diff: /path/to/diff.html
```

## Limitations

- Requires network access
- JavaScript-heavy sites may need browser automation
- Rate limiting may affect frequency
- Some sites block automated access

## Advanced Features

### With Browser Integration

For JavaScript-rendered content:

```javascript
// Use Clawdbot browser tool
const snapshot = await browser.snapshot({ targetUrl: url });
// Compare snapshots
```

### With Screenshot Comparison

```bash
node monitor-web.js --screenshot "Product Page"
# Saves visual diff
```

## Tips

1. **Be respectful**: Don't hammer websites with frequent checks
2. **Use selectors**: Monitor only relevant sections
3. **Test first**: Run manual check before scheduling
4. **Handle errors**: Some sites may block or change structure
5. **Archive snapshots**: Keep history for review

## Roadmap

- [ ] Visual diff with screenshots
- [ ] API endpoint monitoring
- [ ] JSON/RSS feed tracking
- [ ] Email integration
- [ ] Telegram/Discord webhooks
- [ ] Change history dashboard
