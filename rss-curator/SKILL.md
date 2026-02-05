# RSS Curator Skill

Aggregate and curate RSS feeds with smart filtering and daily digests.

## Use Case

"Subscribe to 10 tech blogs and show me the best articles each morning"
"Track HackerNews, Reddit r/programming, and send me a digest of top stories"
"Filter RSS feeds by keywords I care about and summarize"

## Features

- **Multi-Feed Aggregation**: Subscribe to unlimited RSS/Atom feeds
- **Smart Filtering**: Keyword-based include/exclude
- **Deduplication**: Avoid duplicate content across feeds
- **Priority Scoring**: Rank articles by relevance
- **Daily Digest**: Morning summary of best content
- **Read Later**: Save articles for later
- **Category Management**: Organize feeds by topic

## Files

- `SKILL.md` - This documentation
- `curate-rss.js` - Core RSS aggregation script
- `feeds.json` - Feed subscriptions
- `read-later.json` - Saved articles

## Installation

```bash
# Install dependencies
npm install rss-parser

# Copy files
cp -r rss-curator ~/.clawd/skills/

# Test
node ~/.clawd/skills/rss-curator/curate-rss.js --list
```

## Configuration

Create `feeds.json`:

```json
{
  "feeds": [
    {
      "name": "HackerNews",
      "url": "https://news.ycombinator.com/rss",
      "category": "tech",
      "priority": "high",
      "keywords": ["AI", "startup", "developer"]
    },
    {
      "name": "TechCrunch",
      "url": "https://techcrunch.com/feed/",
      "category": "tech",
      "exclude": ["cryptocurrency", "NFT"]
    },
    {
      "name": "Personal Blog",
      "url": "https://example.com/feed.xml",
      "category": "personal"
    }
  ],
  "settings": {
    "digestTime": "08:00",
    "maxArticles": 10,
    "lookbackHours": 24
  }
}
```

## Usage

### CLI Commands

```bash
# Fetch latest articles
node curate-rss.js --fetch

# Generate digest
node curate-rss.js --digest

# Add new feed
node curate-rss.js --add \
  --name "Blog Name" \
  --url "https://blog.com/feed" \
  --category "tech"

# List feeds
node curate-rss.js --list

# Search articles
node curate-rss.js --search "keyword"

# Save to read later
node curate-rss.js --save "article-id"
```

### From Clawdbot

User: "What are the top tech articles today?"

Agent:
```javascript
const { exec } = require('child_process');

exec('node ~/.clawd/skills/rss-curator/curate-rss.js --digest', 
  (error, stdout) => {
    // Return formatted digest
  }
);
```

## Heartbeat Integration

Add to `HEARTBEAT.md`:

```markdown
## RSS Digest

Every morning (8 AM):
- Fetch new articles from all feeds
- Generate daily digest
- Present top 10 articles

Every 4 hours:
- Check for urgent/breaking news
- Alert if high-priority keywords detected
```

## Scoring Algorithm

Articles scored by:
1. **Keyword match**: +10 points per included keyword
2. **Recency**: Newer = higher score
3. **Priority feed**: +5 points for high-priority sources
4. **Engagement**: View count, upvotes (if available)
5. **Exclusions**: -100 points for excluded keywords

## Digest Format

```
📰 Daily RSS Digest - Feb 5, 2026

🔥 Top Stories (5):

1. [★★★★☆] "OpenAI releases GPT-5"
   Source: TechCrunch | 2h ago
   Keywords: AI, OpenAI
   https://...

2. [★★★☆☆] "Startup raises $50M Series B"
   Source: HackerNews | 5h ago
   Keywords: startup, funding
   https://...

---

📊 Feed Summary:
- Total articles: 47
- After filtering: 15
- Read later: 3
```

## Deduplication

Detects duplicates by:
- Exact title match
- Similar URLs
- Content similarity (>80%)

## Categories

Organize feeds:
- Tech
- Business
- Personal
- News
- Entertainment
- Custom...

## Read Later Queue

```bash
# Save article
node curate-rss.js --save "article-123"

# List saved
node curate-rss.js --saved

# Mark as read
node curate-rss.js --read "article-123"

# Export saved
node curate-rss.js --export saved.md
```

## OPML Import/Export

```bash
# Import OPML file
node curate-rss.js --import subscriptions.opml

# Export to OPML
node curate-rss.js --export feeds.opml
```

## Tips

1. **Start small**: Add 3-5 feeds, then expand
2. **Use keywords**: Filter noise with include/exclude
3. **Check daily**: Make it a morning routine
4. **Adjust scoring**: Tune priorities based on what you read
5. **Archive old**: Keep only recent articles to save space

## Advanced Features

### Auto-Summarization

With AI model:

```javascript
// Summarize long articles
const summary = await summarizeArticle(article.content);
```

### Email Digest

Integrate with email:

```bash
node curate-rss.js --digest --email me@example.com
```

### Slack/Discord Integration

Post digest to channels:

```bash
node curate-rss.js --digest --webhook https://hooks.slack.com/...
```

## Limitations

- RSS availability varies by site
- Some feeds require authentication
- Content may be truncated
- No JavaScript-rendered content

## Roadmap

- [ ] Podcast feed support
- [ ] YouTube channel RSS
- [ ] Reddit subreddit feeds
- [ ] Twitter list feeds
- [ ] AI-powered summaries
- [ ] Browser extension
- [ ] Mobile notifications
