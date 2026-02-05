# Code Review Bot - Automated Code Quality Checks

**Automated code review that catches issues before they reach production.**

## What It Does

- Reviews Git commits for code quality
- Detects security issues (hardcoded secrets, SQL injection risks)
- Checks code complexity
- Finds duplicated code
- Validates naming conventions
- Suggests improvements
- Generates review reports
- Pre-commit hook integration

## Perfect For

- Solo developers (no team to review your code)
- Learning better coding practices
- Catching security issues early
- Maintaining code quality
- Pre-production checks

## Installation

```bash
# Install the skill
cp -r code-review-bot ~/.clawdbot/skills/

# Make executable
chmod +x ~/.clawdbot/skills/code-review-bot/review-code.js

# Optional: Add as Git hook
cd ~/your-project
ln -s ~/.clawdbot/skills/code-review-bot/review-code.js .git/hooks/pre-commit
```

## Configuration

Create `~/.clawdbot/config/code-review.json`:

```json
{
  "rules": {
    "maxComplexity": 10,
    "maxFunctionLength": 50,
    "maxLineLength": 120,
    "requireJSDoc": false,
    "checkSecurity": true,
    "checkDuplication": true
  },
  "severity": {
    "error": ["security", "complexity"],
    "warning": ["duplication", "naming"],
    "info": ["style"]
  },
  "ignorePatterns": [
    "node_modules/",
    "dist/",
    "*.min.js",
    "*.test.js"
  ]
}
```

## Usage

### Review Last Commit
```bash
node review-code.js --last
```

### Review Uncommitted Changes
```bash
node review-code.js --staged
```

### Review Specific Commit
```bash
node review-code.js --commit abc123
```

### Review File
```bash
node review-code.js --file src/index.js
```

### Generate Report
```bash
node review-code.js --last --report > review-report.md
```

## Clawdbot Integration

Add to your pre-commit workflow:

```markdown
## Code Review
Before committing:
- Run code review on staged changes
- If CRITICAL issues: block commit
- If warnings: suggest improvements
```

Or use as a daily check:

```bash
# In HEARTBEAT.md
Check recent commits (last 24h) for code quality issues
```

## What It Checks

### 🔒 Security Issues
- Hardcoded passwords/API keys
- SQL injection risks
- XSS vulnerabilities
- Dangerous functions (eval, exec)
- Insecure randomness
- Path traversal risks

### 📏 Code Quality
- Function complexity (cyclomatic)
- Function length
- Line length
- Nested depth
- Parameter count

### 🔄 Duplication
- Repeated code blocks
- Similar functions
- Copy-paste detection

### 📝 Naming & Style
- Variable naming (camelCase, snake_case)
- Function naming conventions
- Consistent style
- Magic numbers

### 💡 Best Practices
- Error handling
- TODO/FIXME comments
- Console.log usage
- Commented-out code

## Example Output

```
🔍 Code Review: commit abc123

📁 src/api/users.js
   ❌ CRITICAL: Hardcoded API key on line 15
   ⚠️  WARNING: Function 'processUsers' complexity: 12 (max: 10)
   ℹ️  INFO: Consider extracting nested logic

📁 src/utils/helpers.js
   ⚠️  WARNING: Duplicated code block (lines 45-60) similar to auth.js:30-45
   ℹ️  INFO: Variable 'temp' has unclear name

📁 src/database/query.js
   ❌ CRITICAL: SQL injection risk on line 23 (string concatenation)
   
📊 Summary:
   ❌ 2 Critical issues (MUST FIX)
   ⚠️  2 Warnings (should fix)
   ℹ️  2 Info (nice to have)

⛔ RECOMMENDATION: Fix critical issues before committing!
```

## Pre-Commit Hook

Automatically review before every commit:

```bash
#!/usr/bin/env node
// .git/hooks/pre-commit

const { reviewStaged } = require('~/.clawdbot/skills/code-review-bot/review-code.js');

const result = reviewStaged();

if (result.critical > 0) {
  console.log('❌ Commit blocked: Critical issues found!');
  console.log('Run: node review-code.js --staged --fix');
  process.exit(1);
}

if (result.warnings > 0) {
  console.log('⚠️  Commit allowed, but warnings found');
}

process.exit(0);
```

## Auto-Fix

Some issues can be auto-fixed:

```bash
# Fix style issues
node review-code.js --staged --fix --style

# Fix naming issues
node review-code.js --staged --fix --naming
```

## Advanced

### Custom Rules

Add custom checks:

```json
{
  "customRules": [
    {
      "name": "no-jquery",
      "pattern": "\\$\\(",
      "message": "Avoid jQuery, use vanilla JS",
      "severity": "warning"
    },
    {
      "name": "require-tests",
      "pattern": "\\.test\\.js$",
      "message": "Every module should have tests",
      "severity": "info"
    }
  ]
}
```

### Integration with CI/CD

```yaml
# .github/workflows/review.yml
name: Code Review
on: [pull_request]
jobs:
  review:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - run: node review-code.js --commit ${{ github.sha }} --report
```

## False Positives

Ignore specific warnings:

```javascript
// codereview-ignore-next-line: security-api-key
const API_KEY = process.env.API_KEY || 'dev-key';
```

Or in config:

```json
{
  "ignoreRules": {
    "src/config.js": ["security-api-key"],
    "src/legacy/": ["complexity"]
  }
}
```

## Troubleshooting

**Too many warnings:**
- Adjust severity levels in config
- Increase thresholds (maxComplexity, etc.)
- Use ignorePatterns for generated code

**False security alerts:**
- Use `codereview-ignore` comments
- Configure ignoreRules for specific files

**Slow on large repos:**
- Review only changed files
- Use `--staged` instead of `--all`
- Add build artifacts to ignorePatterns

## Why Use This?

**Solo developers:**
- No team = No code review
- Bot catches what you miss
- Learn better practices

**Team projects:**
- Catch obvious issues before human review
- Save reviewer time
- Consistent standards

**Learning:**
- Instant feedback on code quality
- Explanations for each issue
- Best practice suggestions

## License

MIT - Use freely in your Clawdbot setup!
