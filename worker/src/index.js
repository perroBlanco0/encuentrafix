const CACHE_TTL = parseInt(CACHE_TTL || '300');
const RATE_LIMIT_REQUESTS = parseInt(RATE_LIMIT_REQUESTS || '100');
const RATE_LIMIT_WINDOW_MS = parseInt(RATE_LIMIT_WINDOW_MS || '60000');

const rateLimitMap = new Map();

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': `public, max-age=${CACHE_TTL}`,
      ...corsHeaders(),
      ...extraHeaders,
    },
  });
}

function errorResponse(message, status = 500) {
  return jsonResponse({ error: message }, status);
}

async function checkRateLimit(ip) {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  
  if (!rateLimitMap.has(ip)) {
    rateLimitMap.set(ip, []);
  }
  
  const requests = rateLimitMap.get(ip).filter(t => t > windowStart);
  
  if (requests.length >= RATE_LIMIT_REQUESTS) {
    return false;
  }
  
  requests.push(now);
  rateLimitMap.set(ip, requests);
  return true;
}

async function fetchWithTimeout(url, options = {}, timeout = 15000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeout);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'EncuentraFix/1.0 (+https://github.com/encuentrafix)',
        'Accept': 'application/json',
        ...options.headers,
      },
    });
    clearTimeout(id);
    return response;
  } catch (e) {
    clearTimeout(id);
    throw e;
  }
}

async function fetchAlgora() {
  const url = ALGORA_API;
  const response = await fetchWithTimeout(url);
  
  if (!response.ok) {
    throw new Error(`Algora API: ${response.status}`);
  }
  
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    const text = await response.text();
    if (text.includes('<!DOCTYPE html>') || text.includes('<html')) {
      throw new Error('Algora returned HTML instead of JSON (likely auth required)');
    }
  }
  
  return response.json();
}

async function fetchGitcoinRest(params = {}) {
  const url = new URL(GITCOIN_REST_API);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  
  const response = await fetchWithTimeout(url.toString());
  
  if (response.status === 308 || response.status === 301 || response.status === 302) {
    const location = response.headers.get('location');
    if (location) {
      const redirectUrl = location.startsWith('http') ? location : `https://gitcoin.co${location}`;
      const redirectResponse = await fetchWithTimeout(redirectUrl);
      if (redirectResponse.ok) return redirectResponse.json();
    }
  }
  
  if (!response.ok) {
    throw new Error(`Gitcoin REST: ${response.status}`);
  }
  
  return response.json();
}

async function fetchGitcoinGraphQL(query, variables = {}) {
  const response = await fetchWithTimeout(GITCOIN_GRAPHQL_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  
  if (!response.ok) {
    throw new Error(`Gitcoin GraphQL: ${response.status}`);
  }
  
  const data = await response.json();
  if (data.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(data.errors)}`);
  }
  return data.data;
}

async function fetchBountiesNetwork(params = {}) {
  const url = new URL(BOUNTIES_NETWORK_API);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  
  const response = await fetchWithTimeout(url.toString());
  
  if (!response.ok) {
    throw new Error(`Bounties Network: ${response.status}`);
  }
  
  return response.json();
}

async function fetchGitHubSearch(params = {}) {
  const url = new URL(GITHUB_API);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  
  const response = await fetchWithTimeout(url.toString(), {
    headers: {
      'Accept': 'application/vnd.github.v3+json',
    },
  });
  
  if (!response.ok) {
    if (response.status === 403) {
      throw new Error('GitHub API rate limited (403)');
    }
    throw new Error(`GitHub Search: ${response.status}`);
  }
  
  return response.json();
}

async function handleAlgora(request) {
  const cacheKey = 'algora:bounties';
  const cached = await CACHE.get(cacheKey);
  if (cached) return jsonResponse(JSON.parse(cached));
  
  try {
    const data = await fetchAlgora();
    await CACHE.put(cacheKey, JSON.stringify(data), { expirationTtl: CACHE_TTL });
    return jsonResponse(data);
  } catch (e) {
    return errorResponse(`Algora: ${e.message}`, 502);
  }
}

async function handleGitcoin(request) {
  const url = new URL(request.url);
  const useGraphQL = url.searchParams.get('graphql') === 'true';
  const cacheKey = `gitcoin:${useGraphQL ? 'graphql' : 'rest'}:${url.search}`;
  const cached = await CACHE.get(cacheKey);
  if (cached) return jsonResponse(JSON.parse(cached));
  
  try {
    let data;
    if (useGraphQL) {
      const query = `
        query GetBounties($first: Int!, $filter: BountyFilter) {
          bounties(first: $first, filter: $filter) {
            nodes {
              pk
              title
              valueInUsdtNow
              valueInUsdt
              url
              keywords
              bountyType
              githubOrgName
              githubRepoName
              isOpen
              currentBounty
              web3Created
            }
          }
        }
      `;
      const variables = {
        first: parseInt(url.searchParams.get('limit') || '50'),
        filter: { isOpen: url.searchParams.get('is_open') !== 'false' }
      };
      data = await fetchGitcoinGraphQL(query, variables);
    } else {
      const params = {
        is_open: url.searchParams.get('is_open') || 'true',
        order_by: url.searchParams.get('order_by') || '-web3_created',
        limit: url.searchParams.get('limit') || '50',
      };
      data = await fetchGitcoinRest(params);
    }
    
    await CACHE.put(cacheKey, JSON.stringify(data), { expirationTtl: CACHE_TTL });
    return jsonResponse(data);
  } catch (e) {
    return errorResponse(`Gitcoin: ${e.message}`, 502);
  }
}

async function handleBountiesNetwork(request) {
  const url = new URL(request.url);
  const cacheKey = `bounties-network:${url.search}`;
  const cached = await CACHE.get(cacheKey);
  if (cached) return jsonResponse(JSON.parse(cached));
  
  try {
    const params = {
      'bountyStage__in': url.searchParams.get('stage') || '1',
      ordering: url.searchParams.get('ordering') || '-bounty_created',
      limit: url.searchParams.get('limit') || '50',
    };
    const data = await fetchBountiesNetwork(params);
    await CACHE.put(cacheKey, JSON.stringify(data), { expirationTtl: CACHE_TTL });
    return jsonResponse(data);
  } catch (e) {
    return errorResponse(`Bounties Network: ${e.message}`, 502);
  }
}

async function handleGitHub(request) {
  const url = new URL(request.url);
  const q = url.searchParams.get('q');
  if (!q) return errorResponse('Missing required parameter: q');
  
  const cacheKey = `github:${url.search}`;
  const cached = await CACHE.get(cacheKey);
  if (cached) return jsonResponse(JSON.parse(cached));
  
  try {
    const params = {
      q,
      sort: url.searchParams.get('sort') || 'created',
      order: url.searchParams.get('order') || 'desc',
      per_page: url.searchParams.get('per_page') || '30',
    };
    const data = await fetchGitHubSearch(params);
    await CACHE.put(cacheKey, JSON.stringify(data), { expirationTtl: CACHE_TTL });
    return jsonResponse(data);
  } catch (e) {
    return errorResponse(`GitHub: ${e.message}`, 502);
  }
}

async function handleHealth() {
  return jsonResponse({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    endpoints: ['/algora', '/gitcoin', '/bounties-network', '/github', '/health']
  });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    
    if (!(await checkRateLimit(ip))) {
      return jsonResponse({ error: 'Rate limit exceeded' }, 429, {
        'Retry-After': Math.ceil(RATE_LIMIT_WINDOW_MS / 1000).toString(),
      });
    }
    
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders() });
    }
    
    try {
      switch (url.pathname) {
        case '/algora':
          return handleAlgora(request);
        case '/gitcoin':
          return handleGitcoin(request);
        case '/bounties-network':
          return handleBountiesNetwork(request);
        case '/github':
          return handleGitHub(request);
        case '/health':
          return handleHealth();
        default:
          return errorResponse('Not found', 404);
      }
    } catch (e) {
      return errorResponse(`Internal error: ${e.message}`, 500);
    }
  },
};