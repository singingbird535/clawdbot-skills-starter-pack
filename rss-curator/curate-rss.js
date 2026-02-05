#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

// Paths
const FEEDS_FILE = path.join(__dirname, 'feeds.json');
const CACHE_FILE = path.join(__dirname, 'cache.json');
const READ_LATER_FILE = path.join(__dirname, 'read-later.json');

// Simple RSS/Atom parser (no external deps for core)
function parseXML(xml) {
  const items = [];
  
  // Detect feed type
  const isAtom = xml.includes('<feed') && xml.includes('xmlns="http://www.w3.org/2005/Atom"');
  
  if (isAtom) {
    // Atom feed
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;
    
    while ((match = entryRegex.exec(xml)) !== null) {
      const entry = match[1];
      
      const title = (entry.match(/<title[^>]*>(.*?)<\/title>/s) || [])[1] || '';
      const link = (entry.match(/<link[^>]*href=["']([^"']+)["']/s) || [])[1] || '';
      const published = (entry.match(/<published>(.*?)<\/published>/) || [])[1] || '';
      const updated = (entry.match(/<updated>(.*?)<\/updated>/) || [])[1] || '';
      const summary = (entry.match(/<summary[^>]*>(.*?)<\/summary>/s) || [])[1] || '';
      const content = (entry.match(/<content[^>]*>(.*?)<\/content>/s) || [])[1] || '';
      
      items.push({
        title: cleanText(title),
        link: link || '#',
        pubDate: published || updated,
        description: cleanText(summary || content),
        content: cleanText(content || summary)
      });
    }
  } else {
    // RSS feed
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    
    while ((match = itemRegex.exec(xml)) !== null) {
      const item = match[1];
      
      const title = (item.match(/<title>(.*?)<\/title>/s) || [])[1] || '';
      const link = (item.match(/<link>(.*?)<\/link>/) || [])[1] || '';
      const pubDate = (item.match(/<pubDate>(.*?)<\/pubDate>/) || [])[1] || '';
      const description = (item.match(/<description>(.*?)<\/description>/s) || [])[1] || '';
      const content = (item.match(/<content:encoded>(.*?)<\/content:encoded>/s) || [])[1] || '';
      
      items.push({
        title: cleanText(title),
        link: cleanText(link),
        pubDate: pubDate,
        description: cleanText(description),
        content: cleanText(content || description)
      });
    }
  }
  
  return items;
}

// Clean HTML/CDATA from text
function cleanText(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

// Fetch URL
function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 RSS Reader',
        'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml'
      }
    };
    
    client.get(url, options, (res) => {
      if (res.statusCode === 301 || res.statusCode === 302) {
        // Follow redirect
        fetchUrl(res.headers.location).then(resolve).catch(reject);
        return;
      }
      
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

// Load files
function loadFeeds() {
  if (!fs.existsSync(FEEDS_FILE)) {
    return { feeds: [], settings: {} };
  }
  return JSON.parse(fs.readFileSync(FEEDS_FILE, 'utf8'));
}

function saveFeeds(data) {
  fs.writeFileSync(FEEDS_FILE, JSON.stringify(data, null, 2));
}

function loadCache() {
  if (!fs.existsSync(CACHE_FILE)) {
    return { articles: [] };
  }
  return JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(cache, null, 2));
}

function loadReadLater() {
  if (!fs.existsSync(READ_LATER_FILE)) {
    return { articles: [] };
  }
  return JSON.parse(fs.readFileSync(READ_LATER_FILE, 'utf8'));
}

function saveReadLater(data) {
  fs.writeFileSync(READ_LATER_FILE, JSON.stringify(data, null, 2));
}

// Generate article ID
function generateId(article) {
  const str = article.title + article.link;
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(36);
}

// Check if article matches keywords
function matchesKeywords(article, keywords, exclude) {
  const text = (article.title + ' ' + article.description).toLowerCase();
  
  if (exclude && exclude.length > 0) {
    for (const kw of exclude) {
      if (text.includes(kw.toLowerCase())) {
        return false;
      }
    }
  }
  
  if (keywords && keywords.length > 0) {
    for (const kw of keywords) {
      if (text.includes(kw.toLowerCase())) {
        return true;
      }
    }
    return false;
  }
  
  return true;
}

// Score article
function scoreArticle(article, feed) {
  let score = 0;
  
  // Recency (max 20 points)
  const ageHours = (Date.now() - new Date(article.pubDate).getTime()) / 1000 / 60 / 60;
  if (ageHours < 3) score += 20;
  else if (ageHours < 12) score += 15;
  else if (ageHours < 24) score += 10;
  else if (ageHours < 48) score += 5;
  
  // Keyword match (10 points each)
  const text = (article.title + ' ' + article.description).toLowerCase();
  if (feed.keywords) {
    feed.keywords.forEach(kw => {
      if (text.includes(kw.toLowerCase())) {
        score += 10;
      }
    });
  }
  
  // Priority feed (5 points)
  if (feed.priority === 'high') {
    score += 5;
  }
  
  // Title length (prefer substantial titles)
  if (article.title.length > 50 && article.title.length < 150) {
    score += 3;
  }
  
  return score;
}

// Check for duplicates
function isDuplicate(article, existingArticles) {
  for (const existing of existingArticles) {
    // Exact title match
    if (existing.title === article.title) {
      return true;
    }
    
    // Similar URL
    if (existing.link === article.link) {
      return true;
    }
    
    // Very similar title (80% match)
    const similarity = stringSimilarity(existing.title, article.title);
    if (similarity > 0.8) {
      return true;
    }
  }
  
  return false;
}

// Simple string similarity
function stringSimilarity(str1, str2) {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  if (longer.length === 0) return 1.0;
  
  const editDistance = levenshtein(longer, shorter);
  return (longer.length - editDistance) / longer.length;
}

function levenshtein(str1, str2) {
  const matrix = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}

// Fetch all feeds
async function fetchFeeds() {
  const feedsData = loadFeeds();
  const cache = loadCache();
  
  if (feedsData.feeds.length === 0) {
    console.log('No feeds configured. Use --add to create one.');
    return [];
  }
  
  console.log(`\n📰 Fetching ${feedsData.feeds.length} feeds...\n`);
  
  const newArticles = [];
  
  for (const feed of feedsData.feeds) {
    try {
      console.log(`Fetching: ${feed.name}...`);
      
      const xml = await fetchUrl(feed.url);
      const items = parseXML(xml);
      
      console.log(`  Found ${items.length} articles`);
      
      for (const item of items) {
        const article = {
          id: generateId(item),
          ...item,
          feedName: feed.name,
          feedCategory: feed.category || 'uncategorized',
          fetchedAt: Date.now()
        };
        
        // Check if already cached
        if (cache.articles.find(a => a.id === article.id)) {
          continue;
        }
        
        // Filter by keywords
        if (!matchesKeywords(article, feed.keywords, feed.exclude)) {
          continue;
        }
        
        // Check duplicates
        if (isDuplicate(article, [...cache.articles, ...newArticles])) {
          continue;
        }
        
        // Score article
        article.score = scoreArticle(article, feed);
        
        newArticles.push(article);
      }
      
      // Small delay
      await new Promise(resolve => setTimeout(resolve, 500));
      
    } catch (error) {
      console.error(`  ❌ Error: ${error.message}`);
    }
  }
  
  console.log(`\n✅ Fetched ${newArticles.length} new articles`);
  
  // Update cache
  cache.articles = [...newArticles, ...cache.articles]
    .sort((a, b) => new Date(b.pubDate) - new Date(a.pubDate))
    .slice(0, 200); // Keep only 200 most recent
  
  saveCache(cache);
  
  return newArticles;
}

// Generate digest
function generateDigest(maxArticles = 10) {
  const cache = loadCache();
  const feedsData = loadFeeds();
  const settings = feedsData.settings || {};
  
  const lookbackMs = (settings.lookbackHours || 24) * 60 * 60 * 1000;
  const cutoffTime = Date.now() - lookbackMs;
  
  // Filter recent articles
  const recentArticles = cache.articles
    .filter(a => a.fetchedAt > cutoffTime)
    .sort((a, b) => (b.score || 0) - (a.score || 0))
    .slice(0, maxArticles);
  
  if (recentArticles.length === 0) {
    console.log('\n📰 No recent articles. Try fetching first (--fetch).');
    return;
  }
  
  // Generate digest
  console.log(`\n📰 Daily RSS Digest - ${new Date().toLocaleDateString()}\n`);
  console.log(`🔥 Top Stories (${recentArticles.length}):\n`);
  
  recentArticles.forEach((article, i) => {
    const stars = '★'.repeat(Math.min(5, Math.ceil(article.score / 10)));
    const emptyStars = '☆'.repeat(5 - stars.length);
    
    const age = Math.floor((Date.now() - new Date(article.pubDate).getTime()) / 1000 / 60 / 60);
    const ageStr = age < 1 ? '<1h ago' : `${age}h ago`;
    
    console.log(`${i + 1}. [${stars}${emptyStars}] "${article.title}"`);
    console.log(`   Source: ${article.feedName} | ${ageStr}`);
    console.log(`   ${article.link}`);
    console.log('');
  });
  
  console.log('---\n');
  console.log(`📊 Feed Summary:`);
  console.log(`- Total articles: ${cache.articles.length}`);
  console.log(`- Recent (${settings.lookbackHours || 24}h): ${recentArticles.length}`);
  
  const readLater = loadReadLater();
  console.log(`- Read later: ${readLater.articles.length}\n`);
}

// Add feed
function addFeed(args) {
  const feedsData = loadFeeds();
  
  const feed = {
    name: args.name,
    url: args.url,
    category: args.category || 'uncategorized',
    priority: args.priority || 'normal',
    keywords: args.keywords ? args.keywords.split(',').map(k => k.trim()) : [],
    exclude: args.exclude ? args.exclude.split(',').map(k => k.trim()) : []
  };
  
  feedsData.feeds.push(feed);
  saveFeeds(feedsData);
  
  console.log(`✅ Feed added: ${feed.name}`);
  console.log(`   URL: ${feed.url}`);
  console.log(`   Category: ${feed.category}`);
}

// List feeds
function listFeeds() {
  const feedsData = loadFeeds();
  
  if (feedsData.feeds.length === 0) {
    console.log('No feeds configured.');
    return;
  }
  
  console.log(`\n📋 RSS Feeds (${feedsData.feeds.length}):\n`);
  
  feedsData.feeds.forEach((feed, i) => {
    console.log(`${i + 1}. ${feed.name} [${feed.category}]`);
    console.log(`   ${feed.url}`);
    if (feed.keywords && feed.keywords.length > 0) {
      console.log(`   Keywords: ${feed.keywords.join(', ')}`);
    }
    console.log('');
  });
}

// Search articles
function searchArticles(query) {
  const cache = loadCache();
  
  const results = cache.articles.filter(article => {
    const text = (article.title + ' ' + article.description).toLowerCase();
    return text.includes(query.toLowerCase());
  });
  
  console.log(`\n🔍 Search results for "${query}": ${results.length}\n`);
  
  results.slice(0, 10).forEach((article, i) => {
    console.log(`${i + 1}. "${article.title}"`);
    console.log(`   Source: ${article.feedName}`);
    console.log(`   ${article.link}`);
    console.log('');
  });
}

// Save to read later
function saveToReadLater(articleId) {
  const cache = loadCache();
  const readLater = loadReadLater();
  
  const article = cache.articles.find(a => a.id === articleId);
  
  if (!article) {
    console.log(`❌ Article not found: ${articleId}`);
    return;
  }
  
  if (readLater.articles.find(a => a.id === articleId)) {
    console.log(`⚠️  Article already saved`);
    return;
  }
  
  readLater.articles.push(article);
  saveReadLater(readLater);
  
  console.log(`✅ Saved to read later: "${article.title}"`);
}

// CLI
const args = process.argv.slice(2);

if (args.includes('--help') || args.length === 0) {
  console.log(`
RSS Curator - Aggregate and curate RSS feeds

Usage:
  node curate-rss.js --fetch            Fetch new articles from all feeds
  node curate-rss.js --digest           Generate daily digest
  node curate-rss.js --add <options>    Add new feed
  node curate-rss.js --list             List all feeds
  node curate-rss.js --search "query"   Search articles
  node curate-rss.js --save <id>        Save article to read later

Add options:
  --name "Name"           Feed name
  --url "https://..."     Feed URL
  --category "tech"       Category
  --priority "high"       Priority (high/normal/low)
  --keywords "ai,ml"      Include keywords
  --exclude "crypto"      Exclude keywords

Examples:
  node curate-rss.js --add --name "HN" --url "https://news.ycombinator.com/rss" --keywords "AI,startup"
  node curate-rss.js --fetch
  node curate-rss.js --digest
  `);
  process.exit(0);
}

function parseArgs(args) {
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      const value = args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true;
      parsed[key] = value;
      if (value !== true) i++;
    }
  }
  return parsed;
}

const parsedArgs = parseArgs(args);

(async () => {
  if (parsedArgs.fetch !== undefined) {
    await fetchFeeds();
  } else if (parsedArgs.digest !== undefined) {
    generateDigest();
  } else if (parsedArgs.add !== undefined) {
    addFeed(parsedArgs);
  } else if (parsedArgs.list !== undefined) {
    listFeeds();
  } else if (parsedArgs.search) {
    searchArticles(parsedArgs.search);
  } else if (parsedArgs.save) {
    saveToReadLater(parsedArgs.save);
  } else {
    console.log('Unknown command. Use --help for usage.');
  }
})();
