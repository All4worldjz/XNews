'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safeUrl = value => { try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; } };
  const labels = {'syndicated-source':'署名转载与官方资料 · X 原帖未直连核验', 'verified':'X 原帖已核验', 'x-mirror':'X 镜像记录 · 原帖未直连核验', 'official-source':'官方来源 · 非 X 原帖', 'official-source-sample':'官方来源样例 · 非 X 热榜'};
  const readingSections = [['background', '先看懂背景'], ['sourceSummary', '原文要点 · 中文整理'], ['commentary', 'XNews 解读']];
  function inlineReading(reading) {
    if (!reading) return '';
    const sections = readingSections.map(([key, title]) => `<section class="reading-section reading-${key}"><h4>${title}</h4>${reading[key].map(p => `<p>${escape(p)}</p>`).join('')}</section>`).join('');
    return `<div class="inline-reading"><p class="reading-note">依据下方署名来源独立整理，非逐字全文转载。背景帮助理解；解读为 XNews 观点，不代表原作者结论。</p>${sections}<p class="reading-updated">正文整理更新：<time datetime="${escape(reading.updatedAt)}">${escape(reading.updatedAt)}</time></p></div>`;
  }
  let data, selected, explicitDate = false;
  const singaporeDate = () => {
    const values = Object.fromEntries(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Singapore', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date()).map(p => [p.type, p.value]));
    return `${values.year}-${values.month}-${values.day}`;
  };
  const isExecutive = item => item.id === 'executive-briefing';
  const isAI = item => !isExecutive(item) && !item.article;
  const published = issue => issue.status !== 'sample';
  function arrivals(issue, today) {
    const head = selected !== today && !explicitDate && issue === data.issues[0] ? today : selected;
    const target = data.issues.find(i => i.date === head && published(i));
    const streams = [['高管简报', isExecutive], ['AI 日报', isAI]];
    $('desk-date').textContent = `${head.replaceAll('-', '.')} · 新加坡时间`;
    $('desk-status').innerHTML = streams.map(([label, matches]) => {
      const items = target?.items.filter(matches) || [];
      const earlier = data.issues.find(i => i.date < head && published(i) && i.items.some(matches));
      const fallback = earlier ? earlier.items.find(matches) : null;
      const status = head === today ? (items.length ? '今日已到站' : '今日未到站') : (items.length ? '本期已发布' : '本期未发布');
      const link = items.length ? `#${encodeURIComponent(items[0].id)}` : fallback ? `?date=${earlier.date}#${encodeURIComponent(fallback.id)}` : '';
      const linkLabel = items.length ? '开读' : earlier ? `上期 ${earlier.date.slice(5)}` : '';
      return `<div class="arrival"><div><strong>${label}</strong><small class="${items.length ? 'arrived' : 'waiting'}">${status}</small></div>${link ? `<a href="${link}" ${items.length ? 'data-arrival-jump' : ''}>${linkLabel} ↗</a>` : ''}</div>`;
    }).join('');
    $('desk-status').querySelectorAll('[data-arrival-jump]').forEach(link => link.addEventListener('click', () => {
      if ($('search').value || $('category').value !== 'all' || $('region').value !== 'all') {
        $('search').value = ''; $('category').value = 'all'; $('region').value = 'all'; render();
      }
    }));
    $('desk-queue-label').textContent = issue.date === today && published(issue) ? '今天已发布，按编辑顺序呈现' : `正在浏览 ${issue.date}${published(issue) ? ' 的内容' : ' 的样例'}，不计入今日更新`;
  }
  function readingQueue(issue) {
    const executive = issue.items.find(isExecutive);
    const picks = (executive?.article?.sections || []).flatMap((section, index) => /^\s*(?:0?[1-9]|10)\s*[｜|.、]/.test(section.heading) ? [{url: `./articles/${issue.date}-executive-briefing.html#section-${index + 1}`, label: '高管简报', title: section.heading.replace(/^\s*\d+\s*[｜|.、]\s*/, ''), note: ''}] : []).slice(0, 5);
    return [...picks, ...issue.items.map(item => ({url: '#' + encodeURIComponent(item.id), id: item.id, label: item.category, title: item.title, note: item.whyItMatters || item.summary}))].map((row, index) => `<li><a href="${escape(row.url)}"${row.id ? ` data-jump="${escape(row.id)}"` : ''}><span class="index-number">${String(index + 1).padStart(2, '0')}</span><span><small>${escape(row.label)}</small><strong>${escape(row.title)}</strong>${row.note ? `<span class="queue-note">${escape(row.note)}</span>` : ''}</span><span aria-hidden="true">↗</span></a></li>`).join('');
  }
  function selectIssue(date) {
    selected = date; explicitDate = true;
    const url = new URL(location.href);
    url.searchParams.set('date', date);
    url.hash = 'edition-index';
    history.pushState({}, '', url);
    $('search').value = '';
    $('category').value = 'all';
    $('region').value = 'all';
    render();
    $('edition-index').scrollIntoView();
  }
  function render() {
    const issue = data.issues.find(i => i.date === selected) || data.issues[0];
    if (!issue) { $('articles').innerHTML = '<p class="empty">尚无已发布简报。</p>'; $('result-count').textContent = '0 条'; return; }
    selected = issue.date;
    const position = data.issues.indexOf(issue);
    $('newer-issue').disabled = position === 0;
    $('older-issue').disabled = position === data.issues.length - 1;
    $('newer-issue').onclick = () => position > 0 && selectIssue(data.issues[position - 1].date);
    $('older-issue').onclick = () => position < data.issues.length - 1 && selectIssue(data.issues[position + 1].date);
    arrivals(issue, singaporeDate());
    $('edition-links').innerHTML = readingQueue(issue) || '<li>本期无条目。</li>';
    $('edition-links').querySelectorAll('[data-jump]').forEach(link => link.addEventListener('click', () => {
      if ($('search').value || $('category').value !== 'all' || $('region').value !== 'all') {
        $('search').value = ''; $('category').value = 'all'; $('region').value = 'all'; render();
      }
    }));
    $('issue-date').textContent = issue.date + ' · ' + data.timezone;
    $('coverage-text').textContent = issue.coverage;
    $('x-count').textContent = issue.items.filter(i => i.verification === 'verified' && safeUrl(i.xPostUrl)).length;
    $('official-count').textContent = issue.items.filter(i => ['official-source-sample', 'official-source'].includes(i.verification)).length;
    $('syndicated-count').textContent = issue.items.filter(i => i.verification === 'syndicated-source').length;
    $('mirror-count').textContent = issue.items.filter(i => i.verification === 'x-mirror').length;
    $('trends-status').textContent = issue.trends?.reason || '尚无可比时间窗口的真实观测，暂不发布涨速排名。';
    $('keywords').textContent = (data.keywords || ['AI', 'Enterprise Agentic AI']).join(' · ');
    const categories = [...new Set(issue.items.map(i => i.category))];
    const previousCategory = $('category').value;
    $('category').innerHTML = '<option value="all">全部主题</option>' + categories.map(c => `<option value="${escape(c)}">${escape(c)}</option>`).join('');
    $('category').value = categories.includes(previousCategory) ? previousCategory : 'all';
    const query = $('search').value.trim().toLowerCase();
    const category = $('category').value;
    const region = $('region').value || 'all';
    const items = issue.items.filter(i => {
      const primary = [i.title, i.summary, ...(i.article?.sections || []).map(s => s.heading)].join(' ');
      const searchable = [primary, i.category, i.whyItMatters, ...i.sources.map(s => s.label), ...readingSections.flatMap(([key]) => i.reading?.[key] || []), ...(i.article?.sections || []).flatMap(s => s.paragraphs)].join(' ').toLowerCase();
      return (category === 'all' || i.category === category) && (region === 'all' || primary.includes(region)) && query.split(/\s+/).every(word => searchable.includes(word));
    });
    $('result-count').textContent = `${items.length} 条${issue.status === 'sample' ? '样例' : '新闻'} · 按编辑顺序展示，非热度排名`;
    $('articles').innerHTML = items.length ? items.map(item => {
      const sources = item.sources.map((s, index) => { const url = safeUrl(s.url); return url ? `<a class="source-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer">[${index + 1}] ${escape(s.label)} ↗</a>` : ''; }).join('<br>');
      const xUrl = safeUrl(item.xPostUrl);
      return `<article class="news-card" id="${escape(item.id)}"><div class="card-top"><span class="tag">${escape(item.category)}</span><span class="tag sample-tag">${escape(labels[item.verification] || '待核验')}</span></div><h3>${escape(item.title)}</h3><p class="summary">${escape(item.summary)}</p>${item.article ? `<a class="read-article" href="./articles/${encodeURIComponent(issue.date)}-${encodeURIComponent(item.id)}.html">阅读全文与解读 →</a>` : ""}<div class="date-grid"><span>来源发布 ${escape(item.sourcePublishedDate || '未确认')}</span><span>事件日期 ${escape(item.eventDate || '未确认')}</span><span>核验 ${escape(item.verifiedAt || '未核验')}</span></div>${item.reading ? inlineReading(item.reading) : `<div class="insight"><p>${escape(item.whyItMatters)}</p></div>`}<p class="caveat">${escape(item.caveat)}</p>${sources}<div class="x-status">${xUrl ? `<a href="${escape(xUrl)}" target="_blank" rel="noopener noreferrer">${['x-mirror', 'syndicated-source'].includes(item.verification) ? 'X 原帖链接（未直连核验）' : '查看 X 原帖'} ↗</a> · 互动数据：未获取` : 'X 原帖：未核验 · 互动数据：未获取'}</div></article>`;
    }).join('') : '<p class="empty">没有符合条件的内容。试试其他关键词，或恢复全部主题和地区。</p>';
    $('archive-list').innerHTML = data.issues.map(i => `<button class="archive-button" data-date="${escape(i.date)}" aria-pressed="${i.date === selected}"><span>${escape(i.date)}</span><span>${i.status === 'sample' ? '样例' : '日报'} · ${i.items.length} 条</span></button>`).join('');
    $('archive-list').querySelectorAll('button').forEach(button => button.addEventListener('click', () => { selectIssue(button.dataset.date); }));
  }
  $('search').addEventListener('input', () => data && render());
  $('category').addEventListener('change', () => data && render());
  $('region').addEventListener('change', () => data && render());
  window.addEventListener('popstate', () => {
    const requested = new URLSearchParams(location.search).get('date');
    explicitDate = Boolean(requested);
    const next = data?.issues.find(i => i.date === requested)?.date || data?.issues[0]?.date;
    // Every cross-edition navigation starts unfiltered, including Back/Forward.
    // Hash-only navigation within an edition preserves the current filter.
    if (next !== selected) { $('search').value = ''; $('category').value = 'all'; $('region').value = 'all'; }
    selected = requested;
    if (data) render();
  });
  fetch('./data/issues.json?v=reference-editorial-v2', {cache: 'no-cache'}).then(r => { if (!r.ok) throw new Error('读取失败'); return r.json(); }).then(value => { if (!Array.isArray(value.issues)) throw new Error('数据格式错误'); data = {...value, issues: [...value.issues].sort((a,b) => b.date.localeCompare(a.date))}; selected = new URLSearchParams(location.search).get('date'); explicitDate = Boolean(selected); render(); if (location.hash) { try { document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(); } catch { /* malformed fragment */ } } }).catch(() => { $('result-count').textContent = '内容暂时无法读取'; $('desk-status').textContent = '无法核对到站状态'; $('edition-links').innerHTML = '<li>目录暂时无法读取，请稍后刷新或使用 RSS。</li>'; $('articles').innerHTML = '<p class="empty">未能加载日报数据。请通过本地 HTTP 预览打开，或稍后刷新重试。</p>'; });
})();

// A normal feed link remains available when clipboard permission is unavailable.
document.getElementById('copy-feed').addEventListener('click', async () => {
  const url = new URL('./feed.xml', location.href).href;
  const status = document.getElementById('copy-status');
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = '已复制。将地址粘贴到你的 RSS 阅读器即可订阅。';
  } catch {
    status.textContent = '订阅地址：' + url;
  }
});
