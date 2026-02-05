#!/usr/bin/env node

/**
 * Code Backup - Automated Git Backup
 * Automatically backs up Git repositories with smart commit messages
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

// Configuration
const CONFIG_PATH = path.join(os.homedir(), '.clawdbot', 'config', 'code-backup.json');
const STATE_PATH = path.join(os.homedir(), '.clawdbot', 'memory', 'code-backup-state.json');

// Default configuration
const DEFAULT_CONFIG = {
  repos: [],
  commitMessagePrefix: '[Auto Backup]',
  pushAfterCommit: true,
  notifyOnBackup: true,
  quietHours: {
    enabled: false,
    start: '23:00',
    end: '08:00'
  }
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
    console.error('⚠️  Failed to load config, using defaults');
    return DEFAULT_CONFIG;
  }
}

// Save configuration
function saveConfig(config) {
  const dir = path.dirname(CONFIG_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  console.log('✅ Configuration saved');
}

// Load state
function loadState() {
  try {
    if (!fs.existsSync(STATE_PATH)) {
      return { lastBackups: {} };
    }
    const data = fs.readFileSync(STATE_PATH, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    return { lastBackups: {} };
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

// Check if within quiet hours
function isQuietHours(config) {
  if (!config.quietHours.enabled) return false;
  
  const now = new Date();
  const hour = now.getHours();
  const minute = now.getMinutes();
  const currentTime = hour * 60 + minute;
  
  const [startHour, startMin] = config.quietHours.start.split(':').map(Number);
  const [endHour, endMin] = config.quietHours.end.split(':').map(Number);
  const startTime = startHour * 60 + startMin;
  const endTime = endHour * 60 + endMin;
  
  if (startTime < endTime) {
    return currentTime >= startTime && currentTime <= endTime;
  } else {
    // Crosses midnight
    return currentTime >= startTime || currentTime <= endTime;
  }
}

// Execute git command
function gitCommand(repoPath, command) {
  try {
    const result = execSync(command, {
      cwd: path.resolve(repoPath.replace('~', os.homedir())),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
    return { success: true, output: result.trim() };
  } catch (error) {
    return { success: false, error: error.message, output: error.stdout?.toString() || '' };
  }
}

// Check if repo has changes
function checkRepoStatus(repoPath) {
  const status = gitCommand(repoPath, 'git status --porcelain');
  if (!status.success) {
    return { hasChanges: false, error: status.error };
  }
  
  const lines = status.output.split('\n').filter(l => l.trim());
  const changes = lines.map(line => {
    const [status, ...fileParts] = line.trim().split(/\s+/);
    return { status, file: fileParts.join(' ') };
  });
  
  return { hasChanges: changes.length > 0, changes };
}

// Generate smart commit message
function generateCommitMessage(changes, prefix) {
  if (!changes || changes.length === 0) {
    return `${prefix} No changes`;
  }
  
  const files = changes.map(c => c.file);
  const dirs = [...new Set(files.map(f => {
    const parts = f.split('/');
    return parts.length > 1 ? parts[0] : '';
  }).filter(Boolean))];
  
  const fileCount = files.length;
  const dirCount = dirs.length;
  
  let message = prefix;
  
  if (fileCount <= 3) {
    message += ` Updated: ${files.join(', ')}`;
  } else if (dirCount === 1 && dirs[0]) {
    message += ` Updated ${fileCount} files in ${dirs[0]}/`;
  } else if (dirCount > 1) {
    message += ` Updated ${fileCount} files across ${dirCount} directories`;
  } else {
    message += ` Updated ${fileCount} files`;
  }
  
  return message;
}

// Backup repository
function backupRepo(repo, config) {
  const repoPath = path.resolve(repo.path.replace('~', os.homedir()));
  const repoName = repo.name || path.basename(repoPath);
  
  console.log(`\n📦 ${repoName} (${repo.path})`);
  
  // Check if directory exists
  if (!fs.existsSync(repoPath)) {
    console.log(`   ❌ Directory not found`);
    return { success: false, reason: 'not_found' };
  }
  
  // Check if it's a git repo
  if (!fs.existsSync(path.join(repoPath, '.git'))) {
    console.log(`   ❌ Not a Git repository`);
    return { success: false, reason: 'not_git' };
  }
  
  // Check for changes
  const status = checkRepoStatus(repoPath);
  if (status.error) {
    console.log(`   ❌ Error checking status: ${status.error}`);
    return { success: false, reason: 'error', error: status.error };
  }
  
  if (!status.hasChanges) {
    console.log(`   ✅ No changes`);
    return { success: true, reason: 'no_changes' };
  }
  
  console.log(`   ✅ ${status.changes.length} files changed`);
  
  // Generate commit message
  const message = generateCommitMessage(status.changes, config.commitMessagePrefix);
  
  // Add all changes
  const addResult = gitCommand(repoPath, 'git add -A');
  if (!addResult.success) {
    console.log(`   ❌ Failed to add files: ${addResult.error}`);
    return { success: false, reason: 'add_failed' };
  }
  
  // Commit
  const commitResult = gitCommand(repoPath, `git commit -m "${message}"`);
  if (!commitResult.success) {
    console.log(`   ❌ Failed to commit: ${commitResult.error}`);
    return { success: false, reason: 'commit_failed' };
  }
  
  console.log(`   📝 Committed: "${message}"`);
  
  // Push if configured
  if (config.pushAfterCommit) {
    const remote = repo.remote || 'origin';
    const branch = repo.branch || 'main';
    const pushResult = gitCommand(repoPath, `git push ${remote} ${branch}`);
    
    if (!pushResult.success) {
      console.log(`   ⚠️  Failed to push: ${pushResult.error}`);
      return { success: true, reason: 'push_failed', committed: true };
    }
    
    console.log(`   🚀 Pushed to ${remote}/${branch}`);
  }
  
  return { success: true, reason: 'backed_up', committed: true };
}

// Check all repos status
function checkStatus() {
  const config = loadConfig();
  const state = loadState();
  
  if (config.repos.length === 0) {
    console.log('⚠️  No repositories configured');
    console.log('\nAdd a repository:');
    console.log('  node backup-code.js --add --name "my-project" --path "~/code/my-project"');
    return;
  }
  
  console.log('📊 Repository Status:\n');
  
  for (const repo of config.repos) {
    const repoPath = path.resolve(repo.path.replace('~', os.homedir()));
    const repoName = repo.name || path.basename(repoPath);
    const lastBackup = state.lastBackups[repoName];
    
    console.log(`📦 ${repoName}`);
    console.log(`   Path: ${repo.path}`);
    
    if (lastBackup) {
      const date = new Date(lastBackup);
      const hoursAgo = Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60));
      console.log(`   ⏰ Last backup: ${hoursAgo}h ago (${date.toLocaleString()})`);
    } else {
      console.log(`   ⏰ Last backup: Never`);
    }
    
    // Check current status
    const status = checkRepoStatus(repoPath);
    if (status.hasChanges) {
      console.log(`   📝 Changes pending: ${status.changes.length} files`);
    } else if (status.error) {
      console.log(`   ❌ Error: ${status.error}`);
    } else {
      console.log(`   ✅ No pending changes`);
    }
    
    console.log('');
  }
}

// Backup all repos
function backupAll(auto = false) {
  const config = loadConfig();
  const state = loadState();
  
  if (config.repos.length === 0) {
    console.log('⚠️  No repositories configured');
    return;
  }
  
  // Check quiet hours
  if (auto && isQuietHours(config)) {
    console.log('🌙 Quiet hours - skipping backup');
    return;
  }
  
  console.log('🔍 Scanning repositories...');
  
  let backedUpCount = 0;
  let unchangedCount = 0;
  let failedCount = 0;
  
  for (const repo of config.repos) {
    const result = backupRepo(repo, config);
    
    if (result.success && result.committed) {
      backedUpCount++;
      const repoName = repo.name || path.basename(repo.path);
      state.lastBackups[repoName] = Date.now();
    } else if (result.success && result.reason === 'no_changes') {
      unchangedCount++;
    } else {
      failedCount++;
    }
  }
  
  // Save state
  saveState(state);
  
  // Summary
  console.log('\n' + '='.repeat(50));
  if (backedUpCount > 0) {
    console.log(`✅ Backup complete! ${backedUpCount} repo(s) backed up`);
  }
  if (unchangedCount > 0) {
    console.log(`ℹ️  ${unchangedCount} repo(s) unchanged`);
  }
  if (failedCount > 0) {
    console.log(`❌ ${failedCount} repo(s) failed`);
  }
}

// Add repository
function addRepo(name, repoPath, remote = 'origin', branch = 'main') {
  const config = loadConfig();
  
  // Check if already exists
  const exists = config.repos.some(r => r.name === name || r.path === repoPath);
  if (exists) {
    console.log(`⚠️  Repository already exists: ${name}`);
    return;
  }
  
  // Add
  config.repos.push({
    name,
    path: repoPath,
    remote,
    branch,
    interval: '6h'
  });
  
  saveConfig(config);
  console.log(`✅ Added repository: ${name} (${repoPath})`);
}

// Show help
function showHelp() {
  console.log(`
📦 Code Backup - Automated Git Backup

Usage:
  node backup-code.js [command] [options]

Commands:
  --backup              Backup all repositories
  --auto                Auto mode (for cron, respects quiet hours)
  --status              Check status of all repositories
  --add                 Add a repository
  
Options:
  --name <name>         Repository name (for --add)
  --path <path>         Repository path (for --add)
  --remote <remote>     Git remote name (default: origin)
  --branch <branch>     Git branch (default: main)

Examples:
  # Backup all repos
  node backup-code.js --backup

  # Check status
  node backup-code.js --status

  # Add a repository
  node backup-code.js --add --name "my-project" --path "~/code/my-project"

  # Auto mode (for cron)
  node backup-code.js --auto

Cron Setup:
  # Add to crontab for automatic backups every 6 hours
  0 */6 * * * cd ~/.clawdbot && node skills/code-backup/backup-code.js --auto
`);
}

// Main
function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    showHelp();
    return;
  }
  
  if (args.includes('--status')) {
    checkStatus();
  } else if (args.includes('--backup')) {
    backupAll(false);
  } else if (args.includes('--auto')) {
    backupAll(true);
  } else if (args.includes('--add')) {
    const nameIdx = args.indexOf('--name');
    const pathIdx = args.indexOf('--path');
    const remoteIdx = args.indexOf('--remote');
    const branchIdx = args.indexOf('--branch');
    
    if (nameIdx === -1 || pathIdx === -1) {
      console.error('❌ --name and --path are required');
      console.log('\nUsage: node backup-code.js --add --name "my-project" --path "~/code/my-project"');
      return;
    }
    
    const name = args[nameIdx + 1];
    const repoPath = args[pathIdx + 1];
    const remote = remoteIdx !== -1 ? args[remoteIdx + 1] : 'origin';
    const branch = branchIdx !== -1 ? args[branchIdx + 1] : 'main';
    
    addRepo(name, repoPath, remote, branch);
  } else {
    console.error('❌ Unknown command');
    showHelp();
  }
}

if (require.main === module) {
  main();
}

module.exports = { backupRepo, checkStatus, backupAll };
