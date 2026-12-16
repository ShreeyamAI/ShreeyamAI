import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';

const CONFIG_PATH = path.resolve('profile/config.json');
const DATA_PATH = path.resolve('profile/data.json');
const CARDS_DIR = path.resolve('profile/cards');
const README_PATH = path.resolve('README.md');

const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getIconPath(slug) {
  const key = 'si' + slug.charAt(0).toUpperCase() + slug.slice(1);
  return simpleIcons[key]?.path || 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5';
}

function baseCss(theme) {
  return `
    :root {
      --bg: ${theme.light.bg};
      --card: ${theme.light.card};
      --border: ${theme.light.border};
      --text: ${theme.light.text};
      --muted: ${theme.light.muted};
      --empty: ${theme.light.empty};
      --s1: ${theme.light.shades[0]};
      --s2: ${theme.light.shades[1]};
      --s3: ${theme.light.shades[2]};
      --s4: ${theme.light.shades[3]};
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: ${theme.dark.bg};
        --card: ${theme.dark.card};
        --border: ${theme.dark.border};
        --text: ${theme.dark.text};
        --muted: ${theme.dark.muted};
        --empty: ${theme.dark.empty};
        --s1: ${theme.dark.shades[0]};
        --s2: ${theme.dark.shades[1]};
        --s3: ${theme.dark.shades[2]};
        --s4: ${theme.dark.shades[3]};
      }
    }
    * { box-sizing: border-box; }
    text {
      font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      fill: var(--text);
    }
    .muted { fill: var(--muted); }
    .accent { fill: var(--s4); }
    .card-bg { fill: var(--card); stroke: var(--border); stroke-width: 1.5; }
    @keyframes popIn {
      0%, 100% { opacity: 1; transform: scale(1); }
      4% { opacity: 0.15; transform: scale(0.7); }
      12% { opacity: 1; transform: scale(1); }
    }
    @keyframes fadeSlide {
      0%, 100% { opacity: 1; transform: translateY(0); }
      4% { opacity: 0; transform: translateY(6px); }
      14% { opacity: 1; transform: translateY(0); }
    }
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: popIn 14s ease-in-out infinite;
    }
    .row-anim {
      animation: fadeSlide 14s ease-in-out infinite;
    }
  `;
}

function wrapSvg(width, height, theme, body, extraCss = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
  <style>${baseCss(theme)}${extraCss}</style>
  <rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" />
  ${body}
</svg>\n`;
}

function getSampleData() {
  const weeks = [];
  for (let w = 0; w < 52; w += 1) {
    const days = [];
    for (let d = 0; d < 7; d += 1) {
      const val = ((w * 7 + d * 3) % 11 === 0) ? 0 : ((w + d) % 5);
      days.push(val);
    }
    weeks.push(days);
  }
  return {
    isSample: true,
    stats: {
      commits: 148,
      prs: 19,
      issues: 12,
      repos: 14,
      stars: 27,
      followers: 18
    },
    calendar: {
      totalContributions: 312,
      weeks
    },
    streaks: {
      longest: 21,
      current: 7
    },
    languages: [
      { name: 'Python', percent: 34.2, color: '#3572A5' },
      { name: 'JavaScript', percent: 26.8, color: '#f1e05a' },
      { name: 'C++', percent: 18.5, color: '#f34b7d' },
      { name: 'C', percent: 12.1, color: '#555555' },
      { name: 'HTML', percent: 5.4, color: '#e34c26' },
      { name: 'CSS', percent: 3.0, color: '#563d7c' }
    ]
  };
}

async function renderHeader(config) {
  const imgSize = 368;
  const startX = 34;
  const startY = 26;

  const imgBuffer = await sharp(path.resolve(config.avatar))
    .resize(imgSize, imgSize, { fit: 'cover', position: 'attention' })
    .jpeg({ quality: 90 })
    .toBuffer();
  const imgBase64 = imgBuffer.toString('base64');

  const shadeVars = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
  let frameSquares = '';
  const sq = 10;
  const step = 14;
  for (let i = 0; i < 27; i += 1) {
    const shade = shadeVars[i % shadeVars.length];
    const delay = (i * 0.04).toFixed(2);
    frameSquares += `<rect class="sq" x="${startX + i * step}" y="${startY - 14}" width="${sq}" height="${sq}" rx="2" fill="${shade}" style="animation-delay:${delay}s" />`;
    frameSquares += `<rect class="sq" x="${startX + i * step}" y="${startY + imgSize + 4}" width="${sq}" height="${sq}" rx="2" fill="${shade}" style="animation-delay:${delay}s" />`;
  }

  const avatarSquares = `
    <defs>
      <clipPath id="avatar-clip">
        <rect x="${startX}" y="${startY}" width="${imgSize}" height="${imgSize}" rx="16" />
      </clipPath>
    </defs>
    ${frameSquares}
    <image href="data:image/jpeg;base64,${imgBase64}" x="${startX}" y="${startY}" width="${imgSize}" height="${imgSize}" clip-path="url(#avatar-clip)" />
    <rect x="${startX}" y="${startY}" width="${imgSize}" height="${imgSize}" rx="16" fill="none" stroke="var(--s4)" stroke-width="2" />
  `;

  const name = config.shortName.toUpperCase();
  const px = 11;
  const pgap = 2;
  let nameSquares = '';
  let cursorX = 445;
  const nameY = 85;
  for (const ch of name) {
    const glyph = PIXEL_FONT[ch] || PIXEL_FONT[' '];
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        if (glyph[r][c] === '1') {
          const x = cursorX + c * (px + pgap);
          const y = nameY + r * (px + pgap);
          const delay = (0.3 + (c + r) * 0.04).toFixed(2);
          nameSquares += `<rect class="sq" x="${x}" y="${y}" width="${px}" height="${px}" rx="2.5" fill="var(--s4)" style="animation-delay:${delay}s" />`;
        }
      }
    }
    cursorX += 5 * (px + pgap) + 12;
  }

  const body = `
    ${avatarSquares}
    ${nameSquares}
    <text x="445" y="218" font-size="18" font-weight="600">${esc(config.role)}</text>
    <text x="445" y="252" font-size="14" class="muted">📍 ${esc(config.location)}  ·  @${esc(config.username)}</text>
    <rect x="445" y="284" width="595" height="1" fill="var(--border)" />
    <text x="445" y="318" font-size="13" class="muted">$ whoami --status</text>
    <text x="445" y="344" font-size="14" class="accent">● Learning, building &amp; shipping from ${esc(config.location)}</text>
  `;

  return wrapSvg(1080, 420, config.theme, body);
}

function renderAbout(config) {
  let rowsSvg = '';
  config.about.forEach((item, i) => {
    const y = 76 + i * 48;
    const delay = (0.4 + i * 0.12).toFixed(2);
    rowsSvg += `
      <g class="row-anim" style="animation-delay:${delay}s">
        <line x1="48" y1="68" x2="48" y2="232" stroke="var(--border)" stroke-width="2" />
        <rect x="41" y="${y - 10}" width="14" height="14" rx="3" fill="${i === 0 ? 'var(--s4)' : 'var(--s2)'}" />
        <text x="72" y="${y}" font-size="13" class="accent">${esc(item.hash)}</text>
        <text x="148" y="${y}" font-size="14" font-weight="500">${esc(item.message)}</text>
        <text x="1044" y="${y}" font-size="12" class="muted" text-anchor="end">${esc(item.when)}</text>
      </g>
    `;
  });

  const body = `
    <text x="36" y="40" font-size="14" font-weight="700" class="muted">GIT LOG --GRAPH · ABOUT ME</text>
    ${rowsSvg}
  `;
  return wrapSvg(1080, 280, config.theme, body);
}

function renderStack(config) {
  const cols = 8;
  const w = 118;
  const h = 68;
  const gapX = 10;
  const gapY = 12;
  const startX = 36;
  const startY = 66;

  let itemsSvg = '';
  config.stack.slice(0, 16).forEach((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (w + gapX);
    const y = startY + row * (h + gapY);
    const delay = (0.5 + i * 0.05).toFixed(2);
    const iconPath = getIconPath(tool.slug);
    itemsSvg += `
      <g class="sq" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="var(--empty)" stroke="var(--border)" stroke-width="1" />
        <g transform="translate(${x + w / 2 - 11}, ${y + 12}) scale(0.92)">
          <path d="${iconPath}" fill="var(--s4)" />
        </g>
        <text x="${x + w / 2}" y="${y + 54}" font-size="11" font-weight="600" text-anchor="middle">${esc(tool.name)}</text>
      </g>
    `;
  });

  const body = `
    <text x="36" y="40" font-size="14" font-weight="700" class="muted">TECH STACK</text>
    ${itemsSvg}
  `;
  return wrapSvg(1080, 240, config.theme, body);
}

function renderStats(config, data) {
  const items = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'Pull Requests', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Repositories', value: data.stats.repos },
    { label: 'Stars Earned', value: data.stats.stars },
    { label: 'Followers', value: data.stats.followers }
  ];

  let gridSvg = '';
  items.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 32 + col * 240;
    const y = 72 + row * 52;
    const delay = (0.6 + i * 0.08).toFixed(2);
    gridSvg += `
      <g class="row-anim" style="animation-delay:${delay}s">
        <rect x="${x}" y="${y - 12}" width="14" height="14" rx="3" fill="var(--s3)" />
        <text x="${x + 24}" y="${y}" font-size="13" class="muted">${esc(item.label)}</text>
        <text x="${x + 210}" y="${y}" font-size="16" font-weight="700" text-anchor="end">${item.value}</text>
      </g>
    `;
  });

  const sampleBadge = data.isSample
    ? `<text x="496" y="40" font-size="11" class="muted" text-anchor="end">sample data</text>`
    : '';

  const body = `
    <text x="32" y="40" font-size="14" font-weight="700" class="muted">GITHUB STATS</text>
    ${sampleBadge}
    ${gridSvg}
  `;
  return wrapSvg(528, 240, config.theme, body);
}

function renderLanguages(config, data) {
  const shades = ['var(--s4)', 'var(--s3)', 'var(--s2)', 'var(--s1)', 'var(--muted)', 'var(--empty)'];
  const langs = data.languages.slice(0, 6);
  const cells = [];
  langs.forEach((lang, idx) => {
    const count = Math.max(1, Math.round(lang.percent));
    for (let k = 0; k < count && cells.length < 100; k += 1) {
      cells.push(shades[idx % shades.length]);
    }
  });
  while (cells.length < 100) cells.push('var(--empty)');

  let waffle = '';
  const size = 12;
  const gap = 3;
  for (let i = 0; i < 100; i += 1) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = 32 + c * (size + gap);
    const y = 64 + r * (size + gap);
    const delay = (0.7 + (r + c) * 0.03).toFixed(2);
    waffle += `<rect class="sq" x="${x}" y="${y}" width="${size}" height="${size}" rx="2.5" fill="${cells[i]}" style="animation-delay:${delay}s" />`;
  }

  let legend = '';
  langs.forEach((lang, i) => {
    const y = 78 + i * 24;
    legend += `
      <rect x="210" y="${y - 10}" width="12" height="12" rx="2.5" fill="${shades[i % shades.length]}" />
      <text x="232" y="${y}" font-size="13">${esc(lang.name)}</text>
      <text x="496" y="${y}" font-size="13" class="muted" text-anchor="end">${lang.percent}%</text>
    `;
  });

  const sampleBadge = data.isSample
    ? `<text x="496" y="40" font-size="11" class="muted" text-anchor="end">sample data</text>`
    : '';

  const body = `
    <text x="32" y="40" font-size="14" font-weight="700" class="muted">TOP LANGUAGES</text>
    ${sampleBadge}
    ${waffle}
    ${legend}
  `;
  return wrapSvg(528, 240, config.theme, body);
}

function renderStreak(config, data) {
  const weeks = data.calendar.weeks.slice(-52);
  const cell = 15;
  const gap = 4;
  const startX = 46;
  const startY = 66;
  let squares = '';

  weeks.forEach((week, w) => {
    week.forEach((count, d) => {
      const fill =
        count === 0 ? 'var(--empty)' :
        count === 1 ? 'var(--s1)' :
        count === 2 ? 'var(--s2)' :
        count === 3 ? 'var(--s3)' : 'var(--s4)';
      const x = startX + w * (cell + gap);
      const y = startY + d * (cell + gap);
      const delay = (0.8 + w * 0.015).toFixed(2);
      squares += `<rect class="sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}" style="animation-delay:${delay}s" />`;
    });
  });

  const sampleBadge = data.isSample
    ? `<text x="1044" y="40" font-size="11" class="muted" text-anchor="end">sample data</text>`
    : '';

  const body = `
    <text x="36" y="40" font-size="14" font-weight="700" class="muted">CONTRIBUTION STREAK</text>
    ${sampleBadge}
    ${squares}
    <text x="46" y="232" font-size="13" class="muted">Total: <tspan font-weight="700" fill="var(--text)">${data.calendar.totalContributions}</tspan> contributions</text>
    <text x="540" y="232" font-size="13" class="muted" text-anchor="middle">Current Streak: <tspan font-weight="700" fill="var(--s4)">${data.streaks.current} days</tspan></text>
    <text x="1044" y="232" font-size="13" class="muted" text-anchor="end">Longest Streak: <tspan font-weight="700" fill="var(--text)">${data.streaks.longest} days</tspan></text>
  `;
  return wrapSvg(1080, 260, config.theme, body);
}

function renderProject(config, repo, index) {
  let tagsSvg = '';
  let tagX = 32;
  repo.tags.slice(0, 3).forEach((tag) => {
    const width = tag.length * 8 + 18;
    tagsSvg += `
      <rect x="${tagX}" y="128" width="${width}" height="24" rx="6" fill="var(--empty)" stroke="var(--border)" stroke-width="1" />
      <text x="${tagX + width / 2}" y="144" font-size="11" class="muted" text-anchor="middle">#${esc(tag)}</text>
    `;
    tagX += width + 8;
  });

  const delay = (1.0 + index * 0.1).toFixed(2);
  const body = `
    <g class="row-anim" style="animation-delay:${delay}s">
      <rect x="32" y="28" width="12" height="12" rx="3" fill="var(--s4)" />
      <text x="54" y="39" font-size="16" font-weight="700">${esc(repo.name)}</text>
      <text x="496" y="39" font-size="12" class="accent" text-anchor="end">${esc(repo.language)}</text>
      <text x="32" y="76" font-size="13" class="muted">${esc(repo.description.slice(0, 58))}</text>
      ${repo.description.length > 58 ? `<text x="32" y="96" font-size="13" class="muted">${esc(repo.description.slice(58, 116))}</text>` : ''}
      ${tagsSvg}
    </g>
  `;
  return wrapSvg(528, 176, config.theme, body);
}

function renderLinkCard(config, link, index) {
  const delay = (1.2 + index * 0.08).toFixed(2);
  const iconPath = getIconPath(link.slug);
  const body = `
    <g class="sq" style="animation-delay:${delay}s">
      <g transform="translate(24, 24) scale(1.1)">
        <path d="${iconPath}" fill="var(--s4)" />
      </g>
      <text x="64" y="36" font-size="15" font-weight="700">${esc(link.label)}</text>
      <text x="64" y="56" font-size="12" class="muted">${esc(link.handle)}</text>
    </g>
  `;
  return wrapSvg(258, 80, config.theme, body);
}

function renderFooter(config) {
  let bars = '';
  for (let i = 0; i < 18; i += 1) {
    const x = 36 + i * 20;
    const delay = (1.3 + i * 0.04).toFixed(2);
    bars += `<rect class="sq" x="${x}" y="58" width="14" height="14" rx="3" fill="var(--s3)" style="animation-delay:${delay}s" />`;
  }
  const body = `
    <text x="36" y="38" font-size="14"><tspan class="accent">$</tspan> git push origin main</text>
    <text x="1044" y="38" font-size="13" class="muted" text-anchor="end">Everything up-to-date.</text>
    ${bars}
  `;
  return wrapSvg(1080, 96, config.theme, body);
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, 'utf8'));
  } catch {
    data = getSampleData();
  }

  await fs.mkdir(CARDS_DIR, { recursive: true });

  await fs.writeFile(path.join(CARDS_DIR, '01-header.svg'), await renderHeader(config));
  await fs.writeFile(path.join(CARDS_DIR, '02-about.svg'), renderAbout(config));
  await fs.writeFile(path.join(CARDS_DIR, '03-stack.svg'), renderStack(config));
  await fs.writeFile(path.join(CARDS_DIR, '04-stats.svg'), renderStats(config, data));
  await fs.writeFile(path.join(CARDS_DIR, '05-languages.svg'), renderLanguages(config, data));
  await fs.writeFile(path.join(CARDS_DIR, '06-streak.svg'), renderStreak(config, data));

  for (let i = 0; i < config.repos.length; i += 1) {
    await fs.writeFile(
      path.join(CARDS_DIR, `07-project-${i + 1}.svg`),
      renderProject(config, config.repos[i], i)
    );
  }

  for (let i = 0; i < config.links.length; i += 1) {
    await fs.writeFile(
      path.join(CARDS_DIR, `08-link-${i + 1}.svg`),
      renderLinkCard(config, config.links[i], i)
    );
  }

  await fs.writeFile(path.join(CARDS_DIR, '09-footer.svg'), renderFooter(config));

  const readme = `<div align="center">

<img src="profile/cards/01-header.svg" alt="${esc(config.shortName)} — ${esc(config.role)}" width="100%" />

<img src="profile/cards/02-about.svg" alt="About ${esc(config.shortName)} as git log" width="100%" />

<img src="profile/cards/03-stack.svg" alt="Tech stack" width="100%" />

<p>
  <img src="profile/cards/04-stats.svg" alt="GitHub stats" width="49%" />
  <img src="profile/cards/05-languages.svg" alt="Top languages" width="49%" />
</p>

<img src="profile/cards/06-streak.svg" alt="Contribution streak graph" width="100%" />

<p>
  <a href="${config.repos[0].url}"><img src="profile/cards/07-project-1.svg" alt="${esc(config.repos[0].name)}" width="49%" /></a>
  <a href="${config.repos[1].url}"><img src="profile/cards/07-project-2.svg" alt="${esc(config.repos[1].name)}" width="49%" /></a>
</p>
<p>
  <a href="${config.repos[2].url}"><img src="profile/cards/07-project-3.svg" alt="${esc(config.repos[2].name)}" width="49%" /></a>
  <a href="${config.repos[3].url}"><img src="profile/cards/07-project-4.svg" alt="${esc(config.repos[3].name)}" width="49%" /></a>
</p>

<p>
  ${config.links.map((l, i) => `<a href="${l.url}"><img src="profile/cards/08-link-${i + 1}.svg" alt="${esc(l.label)}" width="24%" /></a>`).join('\n  ')}
</p>

<img src="profile/cards/09-footer.svg" alt="git push origin main — Everything up-to-date" width="100%" />

</div>
`;

  await fs.writeFile(README_PATH, readme);
  console.log('Rendered all 9 cards and updated README.md');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
