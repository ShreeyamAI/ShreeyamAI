import fs from 'node:fs/promises';
import path from 'node:path';

const CONFIG_PATH = path.resolve('profile/config.json');
const DATA_PATH = path.resolve('profile/data.json');

const QUERY = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            contributionCount
            date
          }
        }
      }
    }
  }
}
`;

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  let longest = 0;
  let current = 0;
  let run = 0;

  for (const day of days) {
    if (day.contributionCount > 0) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }

  for (let i = days.length - 1; i >= 0; i -= 1) {
    if (days[i].contributionCount > 0) {
      current += 1;
    } else if (i === days.length - 1) {
      continue;
    } else {
      break;
    }
  }

  return { longest, current };
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log('GITHUB_TOKEN not set; skipping live fetch (render.mjs will use sample data).');
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': `${config.username}-profile-readme`
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login: config.username }
    })
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data?.user;
  if (!user) {
    throw new Error(`User "${config.username}" not found.`);
  }

  const langTotals = new Map();
  let totalStars = 0;
  for (const repo of user.repositories.nodes) {
    totalStars += repo.stargazerCount;
    for (const edge of repo.languages.edges) {
      const prev = langTotals.get(edge.node.name) || { name: edge.node.name, size: 0, color: edge.node.color };
      prev.size += edge.size;
      langTotals.set(edge.node.name, prev);
    }
  }

  const totalBytes = [...langTotals.values()].reduce((acc, l) => acc + l.size, 0) || 1;
  const languages = [...langTotals.values()]
    .sort((a, b) => b.size - a.size)
    .slice(0, 6)
    .map((l) => ({
      name: l.name,
      percent: Math.round((l.size / totalBytes) * 1000) / 10,
      color: l.color
    }));

  const weeks = user.contributionsCollection.contributionCalendar.weeks;
  const streaks = computeStreaks(weeks);

  const output = {
    isSample: false,
    fetchedAt: new Date().toISOString(),
    stats: {
      commits: user.contributionsCollection.totalCommitContributions,
      prs: user.contributionsCollection.totalPullRequestContributions,
      issues: user.contributionsCollection.totalIssueContributions,
      repos: user.repositories.totalCount,
      stars: totalStars,
      followers: user.followers.totalCount
    },
    calendar: {
      totalContributions: user.contributionsCollection.contributionCalendar.totalContributions,
      weeks: weeks.map((w) => w.contributionDays.map((d) => d.contributionCount))
    },
    streaks,
    languages
  };

  await fs.writeFile(DATA_PATH, JSON.stringify(output, null, 2));
  console.log(`Saved live GitHub data for ${config.username} to profile/data.json`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
