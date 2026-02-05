#!/usr/bin/env node

/**
 * Memory Manager
 * MEMORY.md를 자동으로 관리하는 Clawdbot 스킬
 */

const fs = require('fs');
const path = require('path');

// 설정
const CONFIG = {
  memoryPath: path.join(process.env.HOME, 'clawd', 'MEMORY.md'),
  backupDir: path.join(process.env.HOME, 'clawd', 'memory', 'backups'),
  triggers: [
    '기억해', '저장해', '메모해', '기록해',
    'remember', 'save', 'note', 'memo', 'record',
    '중요:', 'important:'
  ],
  categories: {
    people: {
      keywords: ['이름', '연락처', '이메일', 'email', 'phone', 'contact'],
      icon: '📇',
      title: '연락처'
    },
    projects: {
      keywords: ['프로젝트', '작업', '할일', 'project', 'task', 'work'],
      icon: '💼',
      title: '프로젝트'
    },
    dates: {
      keywords: ['일정', '마감', '날짜', '미팅', 'schedule', 'deadline', 'meeting'],
      icon: '📅',
      title: '일정'
    },
    ideas: {
      keywords: ['아이디어', '생각', 'idea', 'thought', 'concept'],
      icon: '💡',
      title: '아이디어'
    },
    learning: {
      keywords: ['학습', '공부', '배움', 'learning', 'study', 'lesson'],
      icon: '📚',
      title: '학습 내용'
    },
    important: {
      keywords: ['중요', '필수', 'important', 'critical', 'essential'],
      icon: '🔐',
      title: '중요 정보'
    },
    notes: {
      keywords: [],  // default fallback
      icon: '📝',
      title: '메모'
    }
  }
};

// MEMORY.md 읽기
function readMemory() {
  if (!fs.existsSync(CONFIG.memoryPath)) {
    return '';
  }
  return fs.readFileSync(CONFIG.memoryPath, 'utf8');
}

// MEMORY.md 쓰기
function writeMemory(content) {
  const dir = path.dirname(CONFIG.memoryPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(CONFIG.memoryPath, content, 'utf8');
}

// 카테고리 감지
function detectCategory(text) {
  const lowerText = text.toLowerCase();
  
  for (const [category, config] of Object.entries(CONFIG.categories)) {
    if (category === 'notes') continue; // skip default
    
    for (const keyword of config.keywords) {
      if (lowerText.includes(keyword.toLowerCase())) {
        return category;
      }
    }
  }
  
  return 'notes'; // default
}

// 메모리에 항목 추가
function addToMemory(text, category = null) {
  const memory = readMemory();
  const date = new Date().toISOString().split('T')[0];
  
  // 카테고리 자동 감지
  if (!category) {
    category = detectCategory(text);
  }
  
  const categoryConfig = CONFIG.categories[category];
  const sectionTitle = `## ${categoryConfig.icon} ${categoryConfig.title}`;
  
  // 섹션이 이미 존재하는지 확인
  let updatedMemory;
  if (memory.includes(sectionTitle)) {
    // 기존 섹션에 추가
    const lines = memory.split('\n');
    const sectionIndex = lines.findIndex(line => line.trim() === sectionTitle.trim());
    
    // 다음 섹션 찾기
    let nextSectionIndex = lines.length;
    for (let i = sectionIndex + 1; i < lines.length; i++) {
      if (lines[i].startsWith('## ')) {
        nextSectionIndex = i;
        break;
      }
    }
    
    // 새 항목 삽입
    const newEntry = `- ${text} (${date})`;
    lines.splice(nextSectionIndex, 0, newEntry);
    updatedMemory = lines.join('\n');
  } else {
    // 새 섹션 생성
    const newSection = `\n${sectionTitle}\n- ${text} (${date})\n`;
    updatedMemory = memory ? memory + newSection : newSection;
  }
  
  writeMemory(updatedMemory);
  
  return {
    category: categoryConfig.title,
    text,
    date
  };
}

// 메모리에서 검색
function searchMemory(query) {
  const memory = readMemory();
  if (!memory) return [];
  
  const lines = memory.split('\n');
  const results = [];
  const lowerQuery = query.toLowerCase();
  
  let currentSection = null;
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    
    // 섹션 헤더 감지
    if (line.startsWith('## ')) {
      currentSection = line.replace('## ', '').trim();
      continue;
    }
    
    // 검색어 매칭
    if (line.toLowerCase().includes(lowerQuery)) {
      results.push({
        line: i + 1,
        section: currentSection,
        content: line.trim()
      });
    }
  }
  
  return results;
}

// 메모리 통계
function getMemoryStats() {
  const memory = readMemory();
  if (!memory) {
    return {
      size: 0,
      lines: 0,
      sections: 0,
      items: 0,
      lastUpdated: null
    };
  }
  
  const lines = memory.split('\n');
  const sections = lines.filter(line => line.startsWith('## ')).length;
  const items = lines.filter(line => line.trim().startsWith('- ')).length;
  
  // 파일 수정 시간
  let lastUpdated = null;
  if (fs.existsSync(CONFIG.memoryPath)) {
    const stats = fs.statSync(CONFIG.memoryPath);
    lastUpdated = stats.mtime.toISOString().split('T')[0];
  }
  
  return {
    size: Buffer.byteLength(memory, 'utf8'),
    lines: lines.length,
    sections,
    items,
    lastUpdated
  };
}

// 메모리 백업
function backupMemory() {
  const memory = readMemory();
  if (!memory) {
    return null;
  }
  
  if (!fs.existsSync(CONFIG.backupDir)) {
    fs.mkdirSync(CONFIG.backupDir, { recursive: true });
  }
  
  const date = new Date().toISOString().split('T')[0];
  const backupPath = path.join(CONFIG.backupDir, `MEMORY-${date}.md`);
  
  fs.writeFileSync(backupPath, memory, 'utf8');
  
  return backupPath;
}

// 메모리 정리 (중복 제거)
function cleanupMemory() {
  const memory = readMemory();
  if (!memory) return;
  
  const lines = memory.split('\n');
  const uniqueLines = [];
  const seen = new Set();
  
  for (const line of lines) {
    const trimmed = line.trim();
    
    // 섹션 헤더는 항상 유지
    if (line.startsWith('## ')) {
      uniqueLines.push(line);
      continue;
    }
    
    // 빈 줄은 하나만 유지
    if (trimmed === '') {
      if (uniqueLines[uniqueLines.length - 1] !== '') {
        uniqueLines.push(line);
      }
      continue;
    }
    
    // 중복 항목 제거 (날짜 제외하고 비교)
    const contentWithoutDate = trimmed.replace(/\s*\(\d{4}-\d{2}-\d{2}\)\s*$/, '');
    
    if (!seen.has(contentWithoutDate)) {
      seen.add(contentWithoutDate);
      uniqueLines.push(line);
    }
  }
  
  // 섹션 정렬 (알파벳순)
  const sections = {};
  let currentSection = null;
  let header = [];
  
  for (const line of uniqueLines) {
    if (line.startsWith('## ')) {
      currentSection = line;
      sections[currentSection] = [];
    } else if (currentSection) {
      sections[currentSection].push(line);
    } else {
      header.push(line);
    }
  }
  
  // 재구성
  const sorted = header;
  Object.keys(sections).sort().forEach(section => {
    sorted.push(section);
    sorted.push(...sections[section]);
  });
  
  writeMemory(sorted.join('\n'));
  
  return {
    before: lines.length,
    after: sorted.length,
    removed: lines.length - sorted.length
  };
}

// 트리거 감지
function detectTrigger(text) {
  const lowerText = text.toLowerCase();
  for (const trigger of CONFIG.triggers) {
    if (lowerText.includes(trigger.toLowerCase())) {
      // 트리거 이후의 텍스트 추출
      const index = lowerText.indexOf(trigger.toLowerCase());
      const content = text.substring(index + trigger.length).trim();
      // ":" 제거
      return content.replace(/^:\s*/, '');
    }
  }
  return null;
}

// CLI 처리
function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const input = args.slice(1).join(' ');
  
  if (command === 'add') {
    const result = addToMemory(input);
    console.log(`✓ MEMORY.md에 저장됨`);
    console.log(`  카테고리: ${result.category}`);
    console.log(`  내용: ${result.text}`);
    console.log(`  날짜: ${result.date}`);
  }
  
  else if (command === 'search') {
    const results = searchMemory(input);
    
    if (results.length === 0) {
      console.log(`"${input}"에 대한 결과가 없습니다.`);
      return;
    }
    
    console.log(`\n🔍 "${input}" 검색 결과 (${results.length}개)\n`);
    results.forEach(r => {
      console.log(`[${r.section}]`);
      console.log(`  ${r.content}`);
      console.log(`  (Line ${r.line})\n`);
    });
  }
  
  else if (command === 'stats') {
    const stats = getMemoryStats();
    
    console.log('\n📊 메모리 통계\n');
    console.log(`크기: ${(stats.size / 1024).toFixed(2)} KB`);
    console.log(`줄 수: ${stats.lines}`);
    console.log(`섹션: ${stats.sections}개`);
    console.log(`항목: ${stats.items}개`);
    if (stats.lastUpdated) {
      console.log(`마지막 업데이트: ${stats.lastUpdated}`);
    }
    console.log();
  }
  
  else if (command === 'backup') {
    const backupPath = backupMemory();
    if (backupPath) {
      console.log(`✓ 백업 완료: ${backupPath}`);
    } else {
      console.log('백업할 메모리가 없습니다.');
    }
  }
  
  else if (command === 'cleanup') {
    const result = cleanupMemory();
    console.log('✓ 메모리 정리 완료');
    console.log(`  이전: ${result.before} 줄`);
    console.log(`  이후: ${result.after} 줄`);
    console.log(`  제거: ${result.removed} 줄`);
  }
  
  else if (command === 'detect') {
    const content = detectTrigger(input);
    if (content) {
      console.log('✓ 트리거 감지됨');
      console.log(`  내용: ${content}`);
      
      // 자동 저장
      const result = addToMemory(content);
      console.log(`\n✓ MEMORY.md에 저장됨 (${result.category})`);
    } else {
      console.log('트리거가 감지되지 않았습니다.');
    }
  }
  
  else {
    console.log('Memory Manager - MEMORY.md 자동 관리\n');
    console.log('사용법:');
    console.log('  node manage-memory.js add <내용>');
    console.log('  node manage-memory.js search <검색어>');
    console.log('  node manage-memory.js stats');
    console.log('  node manage-memory.js backup');
    console.log('  node manage-memory.js cleanup');
    console.log('  node manage-memory.js detect <텍스트>');
    console.log('\n예시:');
    console.log('  node manage-memory.js add 김철수 팀장 이메일은 kim@example.com');
    console.log('  node manage-memory.js search 김철수');
    console.log('  node manage-memory.js detect "기억해: 회의는 금요일 3시"');
    console.log('\n트리거 키워드:');
    console.log(`  ${CONFIG.triggers.join(', ')}`);
  }
}

if (require.main === module) {
  main();
}

module.exports = { 
  addToMemory, 
  searchMemory, 
  getMemoryStats, 
  backupMemory, 
  cleanupMemory,
  detectTrigger,
  detectCategory
};
