import Fuse from "fuse.js";

export type Company = {
  company_number: string;
  name: string;
  old_name: string;
  state: string;
  incorporated: string;
  status: string;
  paid_up_capital_inr: number;
};

export type SearchMatchKind =
  | "number"
  | "exact"
  | "starts"
  | "contains"
  | "close"
  | "none";

export type SearchFilters = {
  state?: string;
  status?: string;
};

export type SearchResultItem = {
  company: Company;
  match: SearchMatchKind;
  oldName?: string;
};

export type SearchResponse = {
  results: SearchResultItem[];
  hiddenByFilters: number;
};

type SearchEntry = {
  index: number;
  company: Company;
  number: string;
  nameFull: string;
  nameCore: string;
  nameCompact: string;
  nameTokens: string[];
  hasOldName: boolean;
  oldFull: string;
  oldCore: string;
  oldCompact: string;
  oldTokens: string[];
};

type FuseDoc = {
  index: number;
  isOld: boolean;
  text: string;
  length: number;
};

type TokenPosting = {
  index: number;
  isOld: boolean;
};

type NumberFuseDoc = {
  index: number;
  number: string;
};

type SearchIndex = {
  entries: SearchEntry[];
  fuse: Fuse<FuseDoc>;
  numberFuse: Fuse<NumberFuseDoc>;
  vocab: string[];
  tokenPostings: Map<string, TokenPosting[]>;
  maxCoreLength: number;
  maxNumberLength: number;
};

type NumberMatchCandidate = {
  index: number;
  match: "number" | "close";
  rank: 1 | 2 | 3 | 4;
  score: number;
};

type MatchCandidate = {
  index: number;
  match: SearchMatchKind;
  tier: number;
  isOld: boolean;
  primaryScore: number;
  secondaryScore: number;
  length: number;
};

const TIER_NUMBER = 0;
const TIER_EXACT = 1;
const TIER_STARTS = 2;
const TIER_CONTAINS = 3;
const TIER_CLOSE = 4;

const LEGAL_ENDING_RE =
  /(?:^|\s)(?:private\s+limited|pvt\s+limited|private\s+ltd|pvt\s+ltd|limited|ltd|llp)$/;

const QUERY_TRAILING_PARTIAL_LEGAL_RE =
  /\s+(?:(?:private|privat|priva|priv|pri|pvt|pv)\s+(?:limited|limite|limit|limi|lim|li|ltd|lt|l)|private|privat|priva|priv|pri|pvt|pv|limited|limite|limit|limi|lim|li|ltd|lt|llp|ll)$/;

const HAS_ALNUM_RE = /[a-z0-9]/i;
const DIGIT_RE = /\d/g;

const indexCache = new WeakMap<Company[], SearchIndex>();

function cleanText(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripLegalEndings(cleaned: string): string {
  let result = cleaned;
  while (result) {
    const next = result.replace(LEGAL_ENDING_RE, "").trim();
    if (next === result) break;
    result = next;
  }
  return result;
}

function stripQueryLegalEndings(cleaned: string): string {
  let result = stripLegalEndings(cleaned);
  if (!result) return "";
  while (result) {
    const next = result.replace(QUERY_TRAILING_PARTIAL_LEGAL_RE, "").trim();
    if (next === result || !next) break;
    result = next;
  }
  return result;
}

function toCompact(cleaned: string): string {
  return cleaned.replace(/\s+/g, "");
}

function normalizeNumber(value: string): string {
  return value.toUpperCase().replace(/[\s-]+/g, "");
}

function splitTokens(cleaned: string): string[] {
  return cleaned ? cleaned.split(" ") : [];
}

function getOrBuildIndex(companies: Company[]): SearchIndex {
  const cached = indexCache.get(companies);
  if (cached) return cached;

  const entries: SearchEntry[] = [];
  const fuseDocs: FuseDoc[] = [];
  const numberFuseDocs: NumberFuseDoc[] = [];
  const tokenPostings = new Map<string, TokenPosting[]>();
  let maxCoreLength = 0;
  let maxNumberLength = 0;

  const addPostings = (tokens: string[], index: number, isOld: boolean) => {
    const seen = new Set<string>();
    for (const token of tokens) {
      if (seen.has(token)) continue;
      seen.add(token);
      let postings = tokenPostings.get(token);
      if (!postings) {
        postings = [];
        tokenPostings.set(token, postings);
      }
      postings.push({ index, isOld });
    }
  };

  for (let i = 0; i < companies.length; i++) {
    const company = companies[i];
    const nameFull = cleanText(company.name ?? "");
    const nameCore = stripLegalEndings(nameFull);
    const nameCompact = toCompact(nameCore);
    const nameTokens = splitTokens(nameCore);

    const rawOldName = company.old_name ?? "";
    const oldFull = rawOldName ? cleanText(rawOldName) : "";
    const oldCore = oldFull ? stripLegalEndings(oldFull) : "";
    const hasOldName = oldCore.length > 0 || oldFull.length > 0;
    const oldCompact = oldCore ? toCompact(oldCore) : "";
    const oldTokens = oldCore ? splitTokens(oldCore) : [];

    const normalizedNumber = normalizeNumber(company.company_number ?? "");

    entries.push({
      index: i,
      company,
      number: normalizedNumber,
      nameFull,
      nameCore,
      nameCompact,
      nameTokens,
      hasOldName,
      oldFull,
      oldCore,
      oldCompact,
      oldTokens,
    });

    if (normalizedNumber) {
      numberFuseDocs.push({ index: i, number: normalizedNumber });
      if (normalizedNumber.length > maxNumberLength) {
        maxNumberLength = normalizedNumber.length;
      }
    }

    if (nameCore) {
      fuseDocs.push({ index: i, isOld: false, text: nameCore, length: nameCore.length });
      addPostings(nameTokens, i, false);
      if (nameCore.length > maxCoreLength) maxCoreLength = nameCore.length;
    }
    if (oldCore) {
      fuseDocs.push({ index: i, isOld: true, text: oldCore, length: oldCore.length });
      addPostings(oldTokens, i, true);
      if (oldCore.length > maxCoreLength) maxCoreLength = oldCore.length;
    }
  }

  const fuse = new Fuse(fuseDocs, {
    keys: ["text"],
    includeScore: true,
    ignoreLocation: true,
    ignoreFieldNorm: true,
    threshold: 0.3,
    minMatchCharLength: 3,
  });

  const numberFuse = new Fuse(numberFuseDocs, {
    keys: ["number"],
    includeScore: true,
    threshold: 0.25,
    ignoreLocation: true,
  });

  const index: SearchIndex = {
    entries,
    fuse,
    numberFuse,
    vocab: Array.from(tokenPostings.keys()),
    tokenPostings,
    maxCoreLength,
    maxNumberLength,
  };

  indexCache.set(companies, index);
  return index;
}

function compareCandidates(a: MatchCandidate, b: MatchCandidate): number {
  if (a.tier !== b.tier) return a.tier - b.tier;
  if (a.isOld !== b.isOld) return a.isOld ? 1 : -1;
  if (a.primaryScore !== b.primaryScore) return a.primaryScore - b.primaryScore;
  if (a.secondaryScore !== b.secondaryScore) return a.secondaryScore - b.secondaryScore;
  if (a.length !== b.length) return a.length - b.length;
  return a.index - b.index;
}

function recordCandidate(
  matches: Map<number, MatchCandidate>,
  candidate: MatchCandidate
): void {
  const existing = matches.get(candidate.index);
  if (!existing || compareCandidates(candidate, existing) < 0) {
    matches.set(candidate.index, candidate);
  }
}

function matchNameField(
  index: number,
  isOld: boolean,
  entryFull: string,
  entryCore: string,
  entryCompact: string,
  cleanQuery: string,
  coreQuery: string,
  compactQuery: string,
  allowCompact: boolean
): MatchCandidate | null {
  if (!entryCore && !entryFull) return null;

  if (entryFull === cleanQuery || entryCore === coreQuery) {
    return {
      index,
      match: "exact",
      tier: TIER_EXACT,
      isOld,
      primaryScore: entryFull === cleanQuery ? 0 : 1,
      secondaryScore: 0,
      length: entryCore.length,
    };
  }

  if (entryCore.startsWith(coreQuery)) {
    return {
      index,
      match: "starts",
      tier: TIER_STARTS,
      isOld,
      primaryScore: 0,
      secondaryScore: 0,
      length: entryCore.length,
    };
  }

  if (allowCompact && compactQuery && entryCompact.startsWith(compactQuery)) {
    return {
      index,
      match: "starts",
      tier: TIER_STARTS,
      isOld,
      primaryScore: 1,
      secondaryScore: 0,
      length: entryCore.length,
    };
  }

  const coreOffset = entryCore.indexOf(coreQuery);
  if (coreOffset !== -1) {
    return {
      index,
      match: "contains",
      tier: TIER_CONTAINS,
      isOld,
      primaryScore: 0,
      secondaryScore: coreOffset,
      length: entryCore.length,
    };
  }

  if (allowCompact && compactQuery) {
    const compactOffset = entryCompact.indexOf(compactQuery);
    if (compactOffset !== -1) {
      return {
        index,
        match: "contains",
        tier: TIER_CONTAINS,
        isOld,
        primaryScore: 1,
        secondaryScore: compactOffset,
        length: entryCore.length,
      };
    }
  }

  return null;
}

function osaDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prevPrev = new Array<number>(n + 1).fill(0);
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let val = prev[j] + 1;
      const ins = curr[j - 1] + 1;
      if (ins < val) val = ins;
      const sub = prev[j - 1] + cost;
      if (sub < val) val = sub;
      if (
        i > 1 &&
        j > 1 &&
        a.charCodeAt(i - 1) === b.charCodeAt(j - 2) &&
        a.charCodeAt(i - 2) === b.charCodeAt(j - 1)
      ) {
        const trans = prevPrev[j - 2] + 1;
        if (trans < val) val = trans;
      }
      curr[j] = val;
    }
    const tmp = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

function hasSameLetters(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const counts = new Map<string, number>();
  for (let i = 0; i < a.length; i++) {
    const ch = a[i];
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  for (let i = 0; i < b.length; i++) {
    const ch = b[i];
    const next = (counts.get(ch) ?? 0) - 1;
    if (next < 0) return false;
    counts.set(ch, next);
  }
  return true;
}

function closeWordScore(queryToken: string, vocabToken: string): number | null {
  if (queryToken === vocabToken) return 0;
  if (queryToken.length < 4 || vocabToken.length < 4) return null;
  if (Math.abs(queryToken.length - vocabToken.length) > 2) return null;

  const distance = osaDistance(queryToken, vocabToken);
  const maxLen = Math.max(queryToken.length, vocabToken.length);
  if (distance === 1 && maxLen >= 4) return distance / maxLen;
  if (distance === 2 && maxLen >= 8) return distance / maxLen;
  if (distance === 2 && maxLen === 7 && hasSameLetters(queryToken, vocabToken)) {
    return distance / maxLen;
  }
  return null;
}

function isCloseHitAllowed(
  queryTokens: string[],
  compactQuery: string,
  targetTokens: string[],
  targetCompact: string
): boolean {
  if (queryTokens.length === 0 || targetTokens.length === 0) return false;

  // 1) Every query token must match a distinct target token (exact, prefix >= 3, or close word).
  const used = new Set<number>();
  let allTokensMatched = true;
  for (const qToken of queryTokens) {
    let bestPos = -1;
    let bestScore = Infinity;
    for (let tIdx = 0; tIdx < targetTokens.length; tIdx++) {
      if (used.has(tIdx)) continue;
      const tToken = targetTokens[tIdx];
      let score: number | null = null;
      if (qToken === tToken) {
        score = 0;
      } else if (qToken.length >= 3 && tToken.startsWith(qToken)) {
        score = 0.05;
      } else {
        score = closeWordScore(qToken, tToken);
      }
      if (score !== null && score < bestScore) {
        bestScore = score;
        bestPos = tIdx;
      }
    }
    if (bestPos === -1) {
      allTokensMatched = false;
      break;
    }
    used.add(bestPos);
  }
  if (allTokensMatched) return true;

  // 2) Handle joined-word typos (e.g. "bluepaektrading", "everlinefods"); restrict single-token matching to 1-word queries so "indrayani x" / "bluepeak z" don't flood brand rows.
  if (compactQuery.length >= 4) {
    if (closeWordScore(compactQuery, targetCompact) !== null) return true;
    for (let i = 0; i < targetTokens.length; i++) {
      if (queryTokens.length === 1 && closeWordScore(compactQuery, targetTokens[i]) !== null) {
        return true;
      }
      if (i + 1 < targetTokens.length) {
        const pair = targetTokens[i] + targetTokens[i + 1];
        if (closeWordScore(compactQuery, pair) !== null) return true;
      }
    }
  }

  return false;
}

function addOsaCloseMatches(
  index: SearchIndex,
  queryTokens: string[],
  matches: Map<number, MatchCandidate>
): void {
  if (queryTokens.length === 0 || queryTokens.length > 6) return;

  const candidateScoreMaps: Array<Map<string, number>> = [];
  let hasFuzzyToken = false;

  for (const qToken of queryTokens) {
    const tokenScores = new Map<string, number>();
    for (const vToken of index.vocab) {
      if (qToken === vToken) {
        tokenScores.set(vToken, 0);
      } else if (queryTokens.length > 1 && qToken.length >= 3 && vToken.startsWith(qToken)) {
        tokenScores.set(vToken, 0.05);
      } else {
        const score = closeWordScore(qToken, vToken);
        if (score !== null) {
          tokenScores.set(vToken, score);
          hasFuzzyToken = true;
        }
      }
    }
    if (tokenScores.size === 0) return;
    candidateScoreMaps.push(tokenScores);
  }

  // For 1-word queries, skip pure exact matches (already handled by stronger tiers).
  // For multi-word queries, also allow order-independent exact/prefix token-set matches (e.g. "Chemicals Indrayani").
  if (queryTokens.length === 1 && !hasFuzzyToken) return;

  if (queryTokens.length === 1) {
    for (const [vToken, score] of candidateScoreMaps[0]) {
      if (score === 0) continue;
      const postings = index.tokenPostings.get(vToken);
      if (!postings) continue;
      for (const posting of postings) {
        const entry = index.entries[posting.index];
        recordCandidate(matches, {
          index: posting.index,
          match: "close",
          tier: TIER_CLOSE,
          isOld: posting.isOld,
          primaryScore: score,
          secondaryScore: 0,
          length: posting.isOld ? entry.oldCore.length : entry.nameCore.length,
        });
      }
    }
    return;
  }

  // Intersect candidate (index, isOld) entries from the smallest token bucket.
  let anchorPos = 0;
  let anchorSize = Infinity;
  for (let i = 0; i < candidateScoreMaps.length; i++) {
    let size = 0;
    for (const vToken of candidateScoreMaps[i].keys()) {
      size += index.tokenPostings.get(vToken)?.length ?? 0;
    }
    if (size < anchorSize) {
      anchorSize = size;
      anchorPos = i;
    }
  }

  const visited = new Set<string>();
  for (const vToken of candidateScoreMaps[anchorPos].keys()) {
    const postings = index.tokenPostings.get(vToken);
    if (!postings) continue;
    for (const posting of postings) {
      const key = `${posting.index}:${posting.isOld ? 1 : 0}`;
      if (visited.has(key)) continue;
      visited.add(key);

      const existing = matches.get(posting.index);
      if (existing && existing.tier < TIER_CLOSE) continue;

      const entry = index.entries[posting.index];
      const tokens = posting.isOld ? entry.oldTokens : entry.nameTokens;
      const used = new Set<number>();
      let totalScore = 0;
      let allMatched = true;

      for (let qIdx = 0; qIdx < candidateScoreMaps.length; qIdx++) {
        const scoreMap = candidateScoreMaps[qIdx];
        let bestPos = -1;
        let bestScore = Infinity;
        for (let tIdx = 0; tIdx < tokens.length; tIdx++) {
          if (used.has(tIdx)) continue;
          const score = scoreMap.get(tokens[tIdx]);
          if (score !== undefined && score < bestScore) {
            bestScore = score;
            bestPos = tIdx;
          }
        }
        if (bestPos === -1) {
          allMatched = false;
          break;
        }
        used.add(bestPos);
        totalScore += bestScore;
      }

      if (allMatched) {
        recordCandidate(matches, {
          index: posting.index,
          match: "close",
          tier: TIER_CLOSE,
          isOld: posting.isOld,
          primaryScore: totalScore / candidateScoreMaps.length,
          secondaryScore: 0,
          length: posting.isOld ? entry.oldCore.length : entry.nameCore.length,
        });
      }
    }
  }
}

function isOneEditOrSwap(a: string, b: string): boolean {
  if (b.length < 7 || Math.abs(a.length - b.length) > 1 || a.length < b.length - 1) {
    return false;
  }

  if (a.length === b.length) {
    let i = 0;
    while (i < a.length && a.charCodeAt(i) === b.charCodeAt(i)) i++;
    if (i === a.length) return false;

    if (
      i + 1 < a.length &&
      a.charCodeAt(i) === b.charCodeAt(i + 1) &&
      a.charCodeAt(i + 1) === b.charCodeAt(i)
    ) {
      let j = i + 2;
      while (j < a.length && a.charCodeAt(j) === b.charCodeAt(j)) j++;
      if (j === a.length) return true;
    }

    let j = i + 1;
    while (j < a.length && a.charCodeAt(j) === b.charCodeAt(j)) j++;
    return j === a.length;
  }

  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let i = 0;
  while (i < shorter.length && shorter.charCodeAt(i) === longer.charCodeAt(i)) i++;
  if (i === shorter.length) return true;

  for (let j = i; j < shorter.length; j++) {
    if (shorter.charCodeAt(j) !== longer.charCodeAt(j + 1)) return false;
  }
  return true;
}

function isCompanyNumberQuery(numberQuery: string): boolean {
  return (
    numberQuery.length > 0 &&
    !/\s/.test(numberQuery) &&
    (numberQuery.match(DIGIT_RE)?.length ?? 0) >= 4
  );
}

function compareNumberCandidates(
  a: NumberMatchCandidate,
  b: NumberMatchCandidate
): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  if (a.score !== b.score) return a.score - b.score;
  return a.index - b.index;
}

function recordNumberCandidate(
  matches: Map<number, NumberMatchCandidate>,
  candidate: NumberMatchCandidate
): void {
  const existing = matches.get(candidate.index);
  if (!existing || compareNumberCandidates(candidate, existing) < 0) {
    matches.set(candidate.index, candidate);
  }
}

function searchByCompanyNumber(
  index: SearchIndex,
  numberQuery: string
): NumberMatchCandidate[] {
  const matches = new Map<number, NumberMatchCandidate>();

  for (const entry of index.entries) {
    if (!entry.number) continue;

    if (entry.number === numberQuery) {
      recordNumberCandidate(matches, {
        index: entry.index,
        match: "number",
        rank: 1,
        score: 0,
      });
      continue;
    }

    const offset = entry.number.indexOf(numberQuery);
    if (offset !== -1) {
      recordNumberCandidate(matches, {
        index: entry.index,
        match: "number",
        rank: 2,
        score: offset,
      });
      continue;
    }

    if (isOneEditOrSwap(numberQuery, entry.number)) {
      recordNumberCandidate(matches, {
        index: entry.index,
        match: "close",
        rank: 3,
        score: 0,
      });
    }
  }

  if (numberQuery.length >= 8 && numberQuery.length <= index.maxNumberLength + 8) {
    const fuseResults = index.numberFuse.search(numberQuery);
    for (const hit of fuseResults) {
      recordNumberCandidate(matches, {
        index: hit.item.index,
        match: "close",
        rank: 4,
        score: hit.score ?? 1,
      });
    }
  }

  return Array.from(matches.values()).sort(compareNumberCandidates);
}

function passesFilters(
  company: Company,
  stateFilter: string,
  statusFilter: string
): boolean {
  if (stateFilter && company.state !== stateFilter) return false;
  if (statusFilter && company.status !== statusFilter) return false;
  return true;
}

/**
 * Searches Indian companies and LLPs by current name, old name, or company number.
 * Empty query returns every company that passes the active filters.
 */
export function searchCompanies(
  companies: Company[],
  query: string,
  filters: SearchFilters = {}
): SearchResponse {
  const stateFilter = filters.state?.trim() ?? "";
  const statusFilter = filters.status?.trim() ?? "";
  const trimmedQuery = query.trim();

  if (!trimmedQuery) {
    const results: SearchResultItem[] = [];
    for (const company of companies) {
      if (passesFilters(company, stateFilter, statusFilter)) {
        results.push({ company, match: "none" });
      }
    }
    return { results, hiddenByFilters: 0 };
  }

  if (!HAS_ALNUM_RE.test(trimmedQuery)) {
    return { results: [], hiddenByFilters: 0 };
  }

  const index = getOrBuildIndex(companies);
  const hasFilters = Boolean(stateFilter || statusFilter);

  const numberQuery = normalizeNumber(trimmedQuery);
  if (isCompanyNumberQuery(numberQuery)) {
    const numberMatches = searchByCompanyNumber(index, numberQuery);
    if (numberMatches.length > 0) {
      const results: SearchResultItem[] = [];
      let hiddenByFilters = 0;

      for (const candidate of numberMatches) {
        const company = index.entries[candidate.index].company;
        if (hasFilters && !passesFilters(company, stateFilter, statusFilter)) {
          hiddenByFilters++;
          continue;
        }
        results.push({ company, match: candidate.match });
      }

      return { results, hiddenByFilters };
    }
  }

  const matches = new Map<number, MatchCandidate>();
  const cleanQuery = cleanText(trimmedQuery);
  const coreQuery = stripQueryLegalEndings(cleanQuery);
  const compactQuery = toCompact(coreQuery);
  const allowCompact = compactQuery.length >= 4 || coreQuery.includes(" ");

  for (const entry of index.entries) {
    if (!coreQuery) continue;

    const currentCandidate = matchNameField(
      entry.index,
      false,
      entry.nameFull,
      entry.nameCore,
      entry.nameCompact,
      cleanQuery,
      coreQuery,
      compactQuery,
      allowCompact
    );
    if (currentCandidate) {
      recordCandidate(matches, currentCandidate);
    }

    if (entry.hasOldName) {
      const oldCandidate = matchNameField(
        entry.index,
        true,
        entry.oldFull,
        entry.oldCore,
        entry.oldCompact,
        cleanQuery,
        coreQuery,
        compactQuery,
        allowCompact
      );
      if (oldCandidate) {
        recordCandidate(matches, oldCandidate);
      }
    }
  }

  if (coreQuery.length >= 3 && coreQuery.length <= index.maxCoreLength + 8) {
    const queryTokens = splitTokens(coreQuery);
    const fuseResults = index.fuse.search(coreQuery);
    for (const hit of fuseResults) {
      const existing = matches.get(hit.item.index);
      if (existing && existing.tier < TIER_CLOSE) continue;

      const entry = index.entries[hit.item.index];
      const targetTokens = hit.item.isOld ? entry.oldTokens : entry.nameTokens;
      const targetCompact = hit.item.isOld ? entry.oldCompact : entry.nameCompact;
      if (!isCloseHitAllowed(queryTokens, compactQuery, targetTokens, targetCompact)) {
        continue;
      }

      recordCandidate(matches, {
        index: hit.item.index,
        match: "close",
        tier: TIER_CLOSE,
        isOld: hit.item.isOld,
        primaryScore: hit.score ?? 1,
        secondaryScore: 0,
        length: hit.item.length,
      });
    }

    addOsaCloseMatches(index, queryTokens, matches);
  }

  const ordered = Array.from(matches.values()).sort(compareCandidates);
  const results: SearchResultItem[] = [];
  let hiddenByFilters = 0;

  for (const candidate of ordered) {
    const company = index.entries[candidate.index].company;
    if (hasFilters && !passesFilters(company, stateFilter, statusFilter)) {
      hiddenByFilters++;
      continue;
    }
    const item: SearchResultItem = { company, match: candidate.match };
    if (candidate.isOld) {
      item.oldName = company.old_name;
    }
    results.push(item);
  }

  return { results, hiddenByFilters };
}
