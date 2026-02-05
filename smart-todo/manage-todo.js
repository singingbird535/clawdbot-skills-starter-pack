#!/usr/bin/env node

/**
 * Smart Todo Manager
 * 자연어로 할일을 관리하는 Clawdbot 스킬
 */

const fs = require('fs');
const path = require('path');

// 설정
const CONFIG = {
  storage: path.join(process.env.HOME, 'clawd', 'memory', 'todos.json'),
  configPath: path.join(__dirname, 'smart-todo-config.json'),
  priorities: {
    urgent: ['긴급', '급함', '당장', '즉시', 'urgent', 'asap'],
    important: ['중요', '필수', '꼭', 'important', 'must'],
    normal: []
  },
  projects: ['work', 'personal', 'study', 'home'],
  defaultPriority: 'normal'
};

// 날짜 파싱 헬퍼
function parseDeadline(text) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const day = today.getDate();
  
  // "내일" 감지
  if (text.match(/내일|tomorrow/i)) {
    const deadline = new Date(year, month, day + 1);
    return deadline.toISOString().split('T')[0];
  }
  
  // "다음주" 감지
  if (text.match(/다음주|next week/i)) {
    const deadline = new Date(year, month, day + 7);
    return deadline.toISOString().split('T')[0];
  }
  
  // "이번 주 금요일" 감지
  if (text.match(/금요일|friday/i)) {
    const daysUntilFriday = (5 - today.getDay() + 7) % 7 || 7;
    const deadline = new Date(year, month, day + daysUntilFriday);
    return deadline.toISOString().split('T')[0];
  }
  
  // "월요일" 등 요일 감지
  const dayMap = {
    '월요일': 1, '화요일': 2, '수요일': 3, '목요일': 4, '금요일': 5, '토요일': 6, '일요일': 0,
    'monday': 1, 'tuesday': 2, 'wednesday': 3, 'thursday': 4, 'friday': 5, 'saturday': 6, 'sunday': 0
  };
  
  for (const [dayName, dayNum] of Object.entries(dayMap)) {
    if (text.toLowerCase().includes(dayName)) {
      let daysUntil = (dayNum - today.getDay() + 7) % 7 || 7;
      const deadline = new Date(year, month, day + daysUntil);
      return deadline.toISOString().split('T')[0];
    }
  }
  
  // "2월 14일" 형식 감지
  const dateMatch = text.match(/(\d{1,2})월\s*(\d{1,2})일/);
  if (dateMatch) {
    const m = parseInt(dateMatch[1]) - 1; // 0-indexed
    const d = parseInt(dateMatch[2]);
    const deadline = new Date(year, m, d);
    return deadline.toISOString().split('T')[0];
  }
  
  // "2026-02-14" 형식 감지
  const isoMatch = text.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    return isoMatch[0];
  }
  
  return null;
}

// 우선순위 파싱
function parsePriority(text) {
  for (const [priority, keywords] of Object.entries(CONFIG.priorities)) {
    for (const keyword of keywords) {
      if (text.includes(keyword)) {
        return priority;
      }
    }
  }
  return CONFIG.defaultPriority;
}

// 프로젝트 파싱
function parseProject(text) {
  for (const project of CONFIG.projects) {
    if (text.toLowerCase().includes(project)) {
      return project;
    }
  }
  return 'general';
}

// 할일 목록 불러오기
function loadTodos() {
  if (!fs.existsSync(CONFIG.storage)) {
    return { tasks: [] };
  }
  try {
    return JSON.parse(fs.readFileSync(CONFIG.storage, 'utf8'));
  } catch (e) {
    return { tasks: [] };
  }
}

// 할일 목록 저장
function saveTodos(todos) {
  const dir = path.dirname(CONFIG.storage);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(CONFIG.storage, JSON.stringify(todos, null, 2));
}

// 할일 추가
function addTodo(input) {
  const todos = loadTodos();
  
  // 제목 추출 (기본적으로 전체 텍스트)
  let title = input
    .replace(/해야\s*해|해야\s*함|필요해|필요함/g, '')
    .replace(/내일|다음주|이번\s*주/g, '')
    .replace(/긴급|중요|필수|꼭/g, '')
    .trim();
  
  const task = {
    id: Date.now().toString(),
    title: title,
    priority: parsePriority(input),
    project: parseProject(input),
    deadline: parseDeadline(input),
    created: new Date().toISOString().split('T')[0],
    completed: false
  };
  
  todos.tasks.push(task);
  saveTodos(todos);
  
  return task;
}

// 할일 목록 보기
function listTodos(filter = {}) {
  const todos = loadTodos();
  let filtered = todos.tasks.filter(t => !t.completed);
  
  if (filter.priority) {
    filtered = filtered.filter(t => t.priority === filter.priority);
  }
  
  if (filter.project) {
    filtered = filtered.filter(t => t.project === filter.project);
  }
  
  if (filter.today) {
    const today = new Date().toISOString().split('T')[0];
    filtered = filtered.filter(t => t.deadline === today);
  }
  
  if (filter.upcoming) {
    const today = new Date();
    const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
    filtered = filtered.filter(t => {
      if (!t.deadline) return false;
      const d = new Date(t.deadline);
      return d >= today && d <= nextWeek;
    });
  }
  
  return filtered.sort((a, b) => {
    // 우선순위 정렬: urgent > important > normal
    const priorityOrder = { urgent: 0, important: 1, normal: 2 };
    const aPri = priorityOrder[a.priority] || 2;
    const bPri = priorityOrder[b.priority] || 2;
    if (aPri !== bPri) return aPri - bPri;
    
    // 마감일 정렬
    if (a.deadline && b.deadline) {
      return new Date(a.deadline) - new Date(b.deadline);
    }
    if (a.deadline) return -1;
    if (b.deadline) return 1;
    
    return 0;
  });
}

// 할일 완료
function completeTodo(idOrTitle) {
  const todos = loadTodos();
  
  const task = todos.tasks.find(t => 
    t.id === idOrTitle || 
    t.title.includes(idOrTitle) ||
    idOrTitle.includes(t.title)
  );
  
  if (task) {
    task.completed = true;
    task.completedDate = new Date().toISOString().split('T')[0];
    saveTodos(todos);
    return task;
  }
  
  return null;
}

// 통계
function getStats() {
  const todos = loadTodos();
  const completed = todos.tasks.filter(t => t.completed);
  const pending = todos.tasks.filter(t => !t.completed);
  
  const today = new Date().toISOString().split('T')[0];
  const completedToday = completed.filter(t => t.completedDate === today);
  
  const byPriority = pending.reduce((acc, t) => {
    acc[t.priority] = (acc[t.priority] || 0) + 1;
    return acc;
  }, {});
  
  const byProject = pending.reduce((acc, t) => {
    acc[t.project] = (acc[t.project] || 0) + 1;
    return acc;
  }, {});
  
  return {
    total: todos.tasks.length,
    completed: completed.length,
    pending: pending.length,
    completedToday: completedToday.length,
    byPriority,
    byProject,
    completionRate: todos.tasks.length > 0 
      ? Math.round((completed.length / todos.tasks.length) * 100) 
      : 0
  };
}

// CLI 처리
function main() {
  const args = process.argv.slice(2);
  const command = args[0];
  const input = args.slice(1).join(' ');
  
  if (command === 'add') {
    const task = addTodo(input);
    console.log('✓ 할일 추가됨:');
    console.log(`  제목: ${task.title}`);
    console.log(`  우선순위: ${task.priority}`);
    console.log(`  프로젝트: ${task.project}`);
    if (task.deadline) console.log(`  마감: ${task.deadline}`);
  }
  
  else if (command === 'list') {
    const filter = {};
    if (input.includes('긴급') || input.includes('urgent')) filter.priority = 'urgent';
    if (input.includes('중요') || input.includes('important')) filter.priority = 'important';
    if (input.includes('오늘') || input.includes('today')) filter.today = true;
    if (input.includes('이번 주') || input.includes('upcoming')) filter.upcoming = true;
    
    const tasks = listTodos(filter);
    
    if (tasks.length === 0) {
      console.log('할일이 없습니다! 🎉');
      return;
    }
    
    console.log(`\n📋 할일 목록 (${tasks.length}개)\n`);
    tasks.forEach((task, i) => {
      const icon = task.priority === 'urgent' ? '🔴' : task.priority === 'important' ? '🟡' : '⚪';
      console.log(`${icon} ${task.title}`);
      console.log(`   ${task.project} | ${task.deadline || '마감일 없음'}`);
    });
    console.log();
  }
  
  else if (command === 'done' || command === 'complete') {
    const task = completeTodo(input);
    if (task) {
      console.log(`✓ 완료: ${task.title}`);
    } else {
      console.log('❌ 해당 할일을 찾을 수 없습니다');
    }
  }
  
  else if (command === 'stats') {
    const stats = getStats();
    console.log('\n📊 할일 통계\n');
    console.log(`총 할일: ${stats.total}개`);
    console.log(`완료: ${stats.completed}개 (${stats.completionRate}%)`);
    console.log(`남음: ${stats.pending}개`);
    console.log(`오늘 완료: ${stats.completedToday}개`);
    console.log('\n우선순위별:');
    Object.entries(stats.byPriority).forEach(([pri, count]) => {
      console.log(`  ${pri}: ${count}개`);
    });
    console.log('\n프로젝트별:');
    Object.entries(stats.byProject).forEach(([proj, count]) => {
      console.log(`  ${proj}: ${count}개`);
    });
    console.log();
  }
  
  else {
    console.log('사용법:');
    console.log('  node manage-todo.js add <할일>');
    console.log('  node manage-todo.js list [필터]');
    console.log('  node manage-todo.js done <제목>');
    console.log('  node manage-todo.js stats');
    console.log('\n예시:');
    console.log('  node manage-todo.js add 내일까지 보고서 작성 필요해');
    console.log('  node manage-todo.js list 긴급');
    console.log('  node manage-todo.js done 보고서');
  }
}

if (require.main === module) {
  main();
}

module.exports = { addTodo, listTodos, completeTodo, getStats };
