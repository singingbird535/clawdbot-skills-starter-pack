#!/usr/bin/env node

/**
 * Code Review Bot - Automated Code Quality Checks
 * Reviews code for security, quality, and best practices
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const os = require('os');

// Configuration
const CONFIG_PATH = path.join(os.homedir(), '.clawdbot', 'config', 'code-review.json');

// Default configuration
const DEFAULT_CONFIG = {
  rules: {
    maxComplexity: 10,
    maxFunctionLength: 50,
    maxLineLength: 120,
    requireJSDoc: false,
    checkSecurity: true,
    checkDuplication: true
  },
  severity: {
    error: ['security', 'complexity'],
    warning: ['duplication', 'naming'],
    info: ['style']
  },
  ignorePatterns: [
    'node_modules/',
    'dist/',
    '*.min.js',
    '*.test.js'
  ]
};

// Security patterns
const SECURITY_PATTERNS = [
  {
    name: 'hardcoded-password',
    pattern: /(password|passwd|pwd)\s*=\s*['"][^'"]+['"]/i,
    message: 'Hardcoded password detected',
    severity: 'error'
  },
  {
    name: 'hardcoded-api-key',
    pattern: /(api[_-]?key|apikey|access[_-]?token)\s*=\s*['"][a-zA-Z0-9]{20,}['"]/i,
    message: 'Hardcoded API key detected',
    severity: 'error'
  },
  {
    name: 'sql-injection',
    pattern: /\+\s*["']SELECT|["']SELECT.*\+|string.*query|query.*string/i,
    message: 'Potential SQL injection risk (string concatenation in query)',
    severity: 'error'
  },
  {
    name: 'dangerous-eval',
    pattern: /\beval\s*\(/,
    message: 'Use of eval() is dangerous',
    severity: 'error'
  },
  {
    name: 'dangerous-exec',
    pattern: /\bexec\s*\(/,
    message: 'Use of exec() with user input can be dangerous',
    severity: 'warning'
  },
  {
    name: 'xss-risk',
    pattern: /innerHTML\s*=|\.html\s*\(/,
    message: 'XSS risk: Setting innerHTML with unsanitized data',
    severity: 'warning'
  }
];

// Code quality patterns
const QUALITY_PATTERNS = [
  {
    name: 'console-log',
    pattern: /console\.log\(/,
    message: 'Remove console.log before production',
    severity: 'info'
  },
  {
    name: 'todo-comment',
    pattern: /\/\/\s*TODO|\/\/\s*FIXME|\/\*\s*TODO|\/\*\s*FIXME/,
    message: 'TODO/FIXME comment found',
    severity: 'info'
  },
  {
    name: 'commented-code',
    pattern: /\/\/\s*(const|let|var|function|if|for|while|return)\s/,
    message: 'Commented-out code should be removed',
    severity: 'info'
  },
  {
    name: 'magic-number',
    pattern: /[^a-zA-Z0-9_](100|1000|3600|86400|7200)\b/,
    message: 'Magic number found, consider using named constant',
    severity: 'info'
  }
];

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

// Execute git command
function gitCommand(command) {
  try {
    const result = execSync(command, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
    return { success: true, output: result.trim() };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// Get file content
function getFileContent(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    return null;
  }
}

// Calculate cyclomatic complexity (simplified)
function calculateComplexity(code) {
  // Count decision points
  const patterns = [
    /\bif\s*\(/g,
    /\belse\s+if\s*\(/g,
    /\bfor\s*\(/g,
    /\bwhile\s*\(/g,
    /\bcase\s+/g,
    /&&/g,
    /\|\|/g,
    /\?/g
  ];
  
  let complexity = 1; // Base complexity
  
  for (const pattern of patterns) {
    const matches = code.match(pattern);
    if (matches) {
      complexity += matches.length;
    }
  }
  
  return complexity;
}

// Extract functions from code
function extractFunctions(code) {
  const functions = [];
  const functionPattern = /function\s+(\w+)\s*\([^)]*\)\s*\{|const\s+(\w+)\s*=\s*\([^)]*\)\s*=>\s*\{|(\w+)\s*:\s*function\s*\([^)]*\)\s*\{/g;
  
  let match;
  while ((match = functionPattern.exec(code)) !== null) {
    const name = match[1] || match[2] || match[3];
    const startIdx = match.index;
    
    // Find closing brace (simplified)
    let braceCount = 1;
    let endIdx = startIdx;
    const searchStart = code.indexOf('{', startIdx) + 1;
    
    for (let i = searchStart; i < code.length && braceCount > 0; i++) {
      if (code[i] === '{') braceCount++;
      if (code[i] === '}') braceCount--;
      if (braceCount === 0) endIdx = i;
    }
    
    const functionCode = code.substring(startIdx, endIdx + 1);
    const lines = functionCode.split('\n').length;
    
    functions.push({
      name,
      code: functionCode,
      lines,
      complexity: calculateComplexity(functionCode)
    });
  }
  
  return functions;
}

// Check for duplicated code (simplified hash-based)
function findDuplicates(files) {
  const blocks = new Map();
  const duplicates = [];
  
  for (const file of files) {
    if (!file.content) continue;
    
    const lines = file.content.split('\n');
    const blockSize = 5; // Check 5-line blocks
    
    for (let i = 0; i <= lines.length - blockSize; i++) {
      const block = lines.slice(i, i + blockSize).join('\n').trim();
      if (block.length < 50) continue; // Skip small blocks
      
      const hash = simpleHash(block);
      
      if (blocks.has(hash)) {
        const original = blocks.get(hash);
        if (original.file !== file.path) {
          duplicates.push({
            file1: original.file,
            line1: original.line,
            file2: file.path,
            line2: i + 1,
            block
          });
        }
      } else {
        blocks.set(hash, { file: file.path, line: i + 1 });
      }
    }
  }
  
  return duplicates;
}

// Simple hash function
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash;
}

// Review file
function reviewFile(filePath, content, config) {
  const issues = [];
  const lines = content.split('\n');
  
  // Security checks
  if (config.rules.checkSecurity) {
    for (const pattern of SECURITY_PATTERNS) {
      lines.forEach((line, idx) => {
        if (pattern.pattern.test(line)) {
          issues.push({
            file: filePath,
            line: idx + 1,
            type: 'security',
            name: pattern.name,
            message: pattern.message,
            severity: pattern.severity,
            code: line.trim()
          });
        }
      });
    }
  }
  
  // Quality checks
  for (const pattern of QUALITY_PATTERNS) {
    lines.forEach((line, idx) => {
      if (pattern.pattern.test(line)) {
        issues.push({
          file: filePath,
          line: idx + 1,
          type: 'quality',
          name: pattern.name,
          message: pattern.message,
          severity: pattern.severity,
          code: line.trim()
        });
      }
    });
  }
  
  // Function complexity
  const functions = extractFunctions(content);
  for (const func of functions) {
    if (func.complexity > config.rules.maxComplexity) {
      issues.push({
        file: filePath,
        line: 0,
        type: 'complexity',
        name: 'high-complexity',
        message: `Function '${func.name}' complexity: ${func.complexity} (max: ${config.rules.maxComplexity})`,
        severity: 'warning'
      });
    }
    
    if (func.lines > config.rules.maxFunctionLength) {
      issues.push({
        file: filePath,
        line: 0,
        type: 'length',
        name: 'long-function',
        message: `Function '${func.name}' is ${func.lines} lines (max: ${config.rules.maxFunctionLength})`,
        severity: 'info'
      });
    }
  }
  
  // Line length
  lines.forEach((line, idx) => {
    if (line.length > config.rules.maxLineLength) {
      issues.push({
        file: filePath,
        line: idx + 1,
        type: 'style',
        name: 'line-length',
        message: `Line exceeds ${config.rules.maxLineLength} characters (${line.length})`,
        severity: 'info'
      });
    }
  });
  
  return issues;
}

// Review commit
function reviewCommit(commitHash, config) {
  const diffCmd = commitHash === 'staged' 
    ? 'git diff --cached --name-only'
    : `git diff ${commitHash}^ ${commitHash} --name-only`;
  
  const result = gitCommand(diffCmd);
  
  if (!result.success) {
    console.error('❌ Failed to get diff:', result.error);
    return { files: [], issues: [] };
  }
  
  const changedFiles = result.output.split('\n')
    .filter(f => f.trim())
    .filter(f => /\.(js|ts|jsx|tsx|py|java|go|rb)$/.test(f));
  
  const files = [];
  const allIssues = [];
  
  for (const file of changedFiles) {
    const content = getFileContent(file);
    if (!content) continue;
    
    files.push({ path: file, content });
    const issues = reviewFile(file, content, config);
    allIssues.push(...issues);
  }
  
  // Check for duplicates
  if (config.rules.checkDuplication && files.length > 1) {
    const duplicates = findDuplicates(files);
    for (const dup of duplicates) {
      allIssues.push({
        file: dup.file2,
        line: dup.line2,
        type: 'duplication',
        name: 'duplicate-code',
        message: `Duplicated code similar to ${dup.file1}:${dup.line1}`,
        severity: 'warning'
      });
    }
  }
  
  return { files, issues: allIssues };
}

// Format report
function formatReport(result) {
  const { files, issues } = result;
  
  if (issues.length === 0) {
    console.log('✅ No issues found! Code looks good.');
    return;
  }
  
  console.log('🔍 Code Review Report\n');
  
  // Group by file
  const byFile = {};
  for (const issue of issues) {
    if (!byFile[issue.file]) byFile[issue.file] = [];
    byFile[issue.file].push(issue);
  }
  
  // Print issues by file
  for (const [file, fileIssues] of Object.entries(byFile)) {
    console.log(`📁 ${file}`);
    
    for (const issue of fileIssues) {
      const icon = issue.severity === 'error' ? '❌' : issue.severity === 'warning' ? '⚠️ ' : 'ℹ️ ';
      const severity = issue.severity.toUpperCase();
      const location = issue.line > 0 ? ` on line ${issue.line}` : '';
      
      console.log(`   ${icon} ${severity}: ${issue.message}${location}`);
      
      if (issue.code) {
        console.log(`      ${issue.code}`);
      }
    }
    
    console.log('');
  }
  
  // Summary
  const critical = issues.filter(i => i.severity === 'error').length;
  const warnings = issues.filter(i => i.severity === 'warning').length;
  const info = issues.filter(i => i.severity === 'info').length;
  
  console.log('📊 Summary:');
  if (critical > 0) console.log(`   ❌ ${critical} Critical issues (MUST FIX)`);
  if (warnings > 0) console.log(`   ⚠️  ${warnings} Warnings (should fix)`);
  if (info > 0) console.log(`   ℹ️  ${info} Info (nice to have)`);
  
  console.log('');
  
  if (critical > 0) {
    console.log('⛔ RECOMMENDATION: Fix critical issues before committing!');
  } else if (warnings > 0) {
    console.log('⚠️  RECOMMENDATION: Consider fixing warnings');
  } else {
    console.log('✅ RECOMMENDATION: Code quality looks acceptable');
  }
  
  return { critical, warnings, info };
}

// Show help
function showHelp() {
  console.log(`
🔍 Code Review Bot - Automated Code Quality Checks

Usage:
  node review-code.js [options]

Options:
  --last                Review last commit
  --staged              Review staged changes
  --commit <hash>       Review specific commit
  --file <path>         Review specific file
  --report              Generate detailed report
  
Examples:
  # Review last commit
  node review-code.js --last

  # Review staged changes (before commit)
  node review-code.js --staged

  # Review specific commit
  node review-code.js --commit abc123

  # Review file
  node review-code.js --file src/index.js

  # Generate markdown report
  node review-code.js --last --report > review.md

Checks:
  🔒 Security: Hardcoded secrets, SQL injection, XSS, dangerous functions
  📏 Quality: Complexity, function length, line length
  🔄 Duplication: Repeated code blocks
  💡 Best Practices: TODOs, console.log, magic numbers

Configuration:
  Edit ~/.clawdbot/config/code-review.json to customize rules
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
  let result;
  
  if (args.includes('--last')) {
    result = reviewCommit('HEAD', config);
  } else if (args.includes('--staged')) {
    result = reviewCommit('staged', config);
  } else if (args.includes('--commit')) {
    const commitIdx = args.indexOf('--commit');
    const commitHash = args[commitIdx + 1];
    if (!commitHash) {
      console.error('❌ Commit hash required');
      return;
    }
    result = reviewCommit(commitHash, config);
  } else if (args.includes('--file')) {
    const fileIdx = args.indexOf('--file');
    const filePath = args[fileIdx + 1];
    if (!filePath) {
      console.error('❌ File path required');
      return;
    }
    const content = getFileContent(filePath);
    if (!content) {
      console.error('❌ File not found or cannot be read');
      return;
    }
    const issues = reviewFile(filePath, content, config);
    result = { files: [{ path: filePath, content }], issues };
  } else {
    console.error('❌ Unknown command');
    showHelp();
    return;
  }
  
  formatReport(result);
}

if (require.main === module) {
  main();
}

module.exports = { reviewFile, reviewCommit };
