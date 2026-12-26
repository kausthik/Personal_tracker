import type { AcceptedSubmission, Difficulty } from "./weekly-rate"


export async function getUserData(username: string) {
  const res = await fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Referer": "https://leetcode.com",
    },
    next: { revalidate: 300 },
    body: JSON.stringify({
      query: `
        query GetUser($username: String!) {
          matchedUser(username: $username) {
            submitStats {
              acSubmissionNum {
                difficulty
                count
              }
            }
            submissionCalendar
            contestBadge {
              name
            }
          }
          userContestRanking(username: $username) {
            rating
            attendedContestsCount
          }
        }
      `,
      variables: { username },
    }),
  })
 
  const json = await res.json()
 
  if (json?.errors && !json?.data) {
    console.error(`GraphQL error for ${username}:`, json.errors)
    return zeroUser(username)
  }
 
  const data = json?.data
 
  if (!data?.matchedUser) {
    return zeroUser(username)
  }
 
  const stats = data.matchedUser?.submitStats?.acSubmissionNum || []
 
  const map: Record<string, number> = {}
  stats.forEach((item: { difficulty: string; count: number }) => {
    map[item.difficulty] = item.count
  })
 
  const calendar: Record<string, number> = JSON.parse(
    data.matchedUser?.submissionCalendar || "{}"
  )
  const nowSec = Math.floor(Date.now() / 1000)
  const startOfTodayUTC = nowSec - (nowSec % 86400)
  const daily = Number(calendar[String(startOfTodayUTC)] ?? 0)

  const rating = data.userContestRanking?.rating ?? 0
 
  return {
    username,
    total: map["All"] ?? 0,
    easy: map["Easy"] ?? 0,
    medium: map["Medium"] ?? 0,
    hard: map["Hard"] ?? 0,
    daily,
    rating: Math.round(rating),
  }
}
 
function zeroUser(username: string) {
  return {
    username,
    total: 0,
    easy: 0,
    medium: 0,
    hard: 0,
    daily: 0,
    rating: 0,
  }
}
const leetcode = (query: string, variables: Record<string, string>) =>
  fetch("https://leetcode.com/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com" },
    cache: "no-store",
    body: JSON.stringify({ query, variables }),
  }).then((r) => r.json())

// Last 20 accepted submissions, newest first, with each problem's difficulty and accepted time
export async function getRecentAccepted(username: string): Promise<AcceptedSubmission[]> {
  const json = await leetcode(
    `query($username: String!) { recentAcSubmissionList(username: $username, limit: 20) { titleSlug timestamp } }`,
    { username }
  )
  const subs: { titleSlug: string; timestamp: string }[] = json?.data?.recentAcSubmissionList ?? []
  const slugs = [...new Set(subs.map((s) => s.titleSlug))]
  const levels = await Promise.all(
    slugs.map((slug) =>
      leetcode(`query($slug: String!) { question(titleSlug: $slug) { difficulty } }`, { slug }).then(
        (j) => j?.data?.question?.difficulty?.toLowerCase() as Difficulty | undefined
      )
    )
  )
  const level = new Map(slugs.map((s, i) => [s, levels[i]]))
  return subs.flatMap((s) => {
    const difficulty = level.get(s.titleSlug)
    return difficulty ? [{ slug: s.titleSlug, difficulty, at: Number(s.timestamp) * 1000 }] : []
  })
}
