# Code Backup - Automated Git Backup Skill

**Automatically backs up your projects to remote repositories, preventing data loss.**

## What It Does

- Monitors specified Git repositories
- Automatically commits changes at intervals
- Pushes to remote (GitHub/GitLab/Bitbucket)
- Smart commit messages based on changes
- Ignores unchanged repos
- Weekly/daily/hourly backup modes
- Status reports (last backup, changes pending)

## Perfect For

- Developers who forget to commit
- Projects without CI/CD
- Local experimentation
- Preventing "I lost my code!" moments

## Installation

```bash
# Install the skill
cp -r code-backup ~/.clawdbot/skills/

# Make executable
chmod +x ~/.clawdbot/skills/code-backup/backup-code.js

# Add to crontab (optional - for automatic backups)
crontab -e
# Add: 0 */6 * * * cd ~/.clawdbot && node skills/code-backup/backup-code.js --auto
```

## Configuration

Create `~/.clawdbot/config/code-backup.json`:

```json
{
  "repos": [
    {
      "name": "my-project",
      "path": "~/code/my-project",
      "remote": "origin",
      "branch": "main",
      "interval": "6h"
    }
  ],
  "commitMessagePrefix": "[Auto Backup]",
  "pushAfterCommit": true,
  "notifyOnBackup": true,
  "quietHours": {
    "enabled": true,
    "start": "23:00",
    "end": "08:00"
  }
}
```

## Usage

### Manual Backup
```bash
node backup-code.js --backup --repo my-project
```

### Check Status
```bash
node backup-code.js --status
```

### Add Repository
```bash
node backup-code.js --add --name "my-project" --path "~/code/my-project"
```

### Automatic Mode (Cron)
```bash
node backup-code.js --auto
```

## Clawdbot Integration

Add to your `HEARTBEAT.md`:

```markdown
## Code Backups
Check repos for uncommitted changes:
- If changes > 10 files or > 1 hour: backup
- Report last backup time
```

Or use cron for fully automated backups:

```bash
# In Clawdbot
/cron add "Code Backup" "0 */6 * * *" "Check code-backup status and backup if needed"
```

## How It Works

1. **Scan**: Checks configured repos for changes
2. **Commit**: Auto-commits with smart message
3. **Push**: Pushes to remote (if configured)
4. **Notify**: Alerts you of backup completion

## Smart Features

- **Change Detection**: Only commits if files changed
- **Smart Messages**: "Updated 3 files in src/" not "Auto backup"
- **Quiet Hours**: Won't interrupt your sleep
- **Multi-Repo**: Manages multiple projects
- **Safe**: Never force-pushes, preserves history

## Example Output

```
🔍 Scanning repositories...

📦 my-project (~/code/my-project)
   ✅ 5 files changed
   📝 Committed: "[Auto Backup] Updated 5 files: src/index.js, package.json..."
   🚀 Pushed to origin/main
   ⏰ Last backup: 6 hours ago

📦 side-project (~/code/side-project)
   ✅ No changes
   ⏰ Last backup: 2 hours ago

✅ Backup complete! 1 repo backed up, 1 unchanged.
```

## Advanced

### Custom Commit Messages

```javascript
// Analyzes changed files and generates meaningful message
function generateCommitMessage(changes) {
  const files = changes.map(c => c.file);
  const dirs = [...new Set(files.map(f => f.split('/')[0]))];
  
  if (dirs.length === 1) {
    return `[Auto Backup] Updated ${files.length} files in ${dirs[0]}/`;
  }
  return `[Auto Backup] Updated ${files.length} files across ${dirs.length} directories`;
}
```

### Integration with CI/CD

Skip auto-backup if CI is running:

```json
{
  "skipIfCI": true,
  "ciIndicators": [".github/workflows", "Jenkinsfile", ".gitlab-ci.yml"]
}
```

## Troubleshooting

**No remote configured:**
```bash
cd ~/code/my-project
git remote add origin https://github.com/user/repo.git
```

**Authentication issues:**
```bash
# Use SSH keys or GitHub CLI
gh auth login
```

**Large files:**
```bash
# Add to .gitignore
echo "node_modules/" >> .gitignore
echo "*.log" >> .gitignore
```

## Safety

- Never uses `git push --force`
- Checks for conflicts before pushing
- Preserves all commit history
- Respects `.gitignore`
- Won't backup untracked large files (>100MB)

## License

MIT - Use freely in your Clawdbot setup!
