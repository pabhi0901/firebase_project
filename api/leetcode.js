async function fetchQuestionMeta(titleSlug) {
  const query = `
    query questionMeta($titleSlug: String!) {
      question(titleSlug: $titleSlug) {
        difficulty
        topicTags {
          name
        }
      }
    }
  `;
  try {
    const res = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
      },
      body: JSON.stringify({ query, variables: { titleSlug } }),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const q = json?.data?.question;
    if (!q) return null;
    return {
      difficulty: q.difficulty || 'Medium',
      topics: Array.isArray(q.topicTags) ? q.topicTags.map((t) => t.name).filter(Boolean) : [],
    };
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  const username =
    (req.method === 'GET' ? req.query?.username : req.body?.username) || '';
  const cleanUser = String(username).trim();

  if (!cleanUser) {
    return res.status(400).json({ error: 'LeetCode username is required.' });
  }

  const query = `
    query recentAcSubmissions($username: String!, $limit: Int!) {
      recentAcSubmissionList(username: $username, limit: $limit) {
        id
        title
        titleSlug
        timestamp
      }
    }
  `;

  try {
    const response = await fetch('https://leetcode.com/graphql', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Referer: 'https://leetcode.com',
      },
      body: JSON.stringify({
        query,
        variables: { username: cleanUser, limit: 20 },
      }),
    });

    if (!response.ok) {
      return res
        .status(502)
        .json({ error: `LeetCode returned status ${response.status}.` });
    }

    const json = await response.json();
    if (json.errors?.length) {
      return res.status(404).json({
        error: json.errors[0]?.message || 'Could not fetch submissions for that username.',
      });
    }

    const submissions = json?.data?.recentAcSubmissionList;
    if (!Array.isArray(submissions)) {
      return res.status(404).json({ error: 'User not found or no public submissions.' });
    }

    // Fetch difficulty & topic tags for unique slugs in parallel
    const uniqueSlugs = Array.from(new Set(submissions.map((s) => s.titleSlug).filter(Boolean)));
    const metaEntries = await Promise.all(
      uniqueSlugs.map(async (slug) => [slug, await fetchQuestionMeta(slug)])
    );
    const metaMap = Object.fromEntries(metaEntries);

    const enriched = submissions.map((s) => ({
      ...s,
      difficulty: metaMap[s.titleSlug]?.difficulty || 'Medium',
      topics: metaMap[s.titleSlug]?.topics || [],
    }));

    return res.status(200).json({ submissions: enriched });
  } catch (err) {
    return res.status(502).json({ error: err?.message || 'Failed to reach LeetCode.' });
  }
}
