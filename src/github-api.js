/* ============================================================
   CodeGuard — GitHub API Integration Layer
   ============================================================ */

window.GitHubAPI = (() => {
  let _token = null;
  let _baseURL = 'https://api.github.com';

  const setToken = (token) => { _token = token; };
  const getToken = () => _token;

  const headers = () => ({
    'Authorization': `token ${_token}`,
    'Accept': 'application/vnd.github.v3+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'Content-Type': 'application/json',
  });

  const request = async (path, options = {}) => {
    if (!_token) throw new Error('No GitHub token set. Please connect your account first.');
    const url = path.startsWith('http') ? path : `${_baseURL}${path}`;
    const res = await fetch(url, { headers: headers(), ...options });

    if (res.status === 401) throw new Error('Invalid GitHub token. Please reconnect.');
    if (res.status === 403) {
      const data = await res.json().catch(() => ({}));
      if (data.message?.includes('rate limit')) throw new Error('GitHub API rate limit exceeded. Wait a minute and try again.');
      throw new Error('Access forbidden. Check token permissions.');
    }
    if (res.status === 404) throw new Error('Resource not found on GitHub.');
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.message || `GitHub API error: ${res.status}`);
    }

    return res.status === 204 ? null : res.json();
  };

  // ---- AUTH ------------------------------------------------
  const validateToken = async () => {
    const data = await request('/user');
    return data;
  };

  // ---- REPOS -----------------------------------------------
  const listRepos = async (page = 1, perPage = 30) => {
    const data = await request(`/user/repos?sort=updated&per_page=${perPage}&page=${page}&affiliation=owner,collaborator`);
    return data;
  };

  const getRepo = async (owner, repo) => {
    return request(`/repos/${owner}/${repo}`);
  };

  const listBranches = async (owner, repo) => {
    return request(`/repos/${owner}/${repo}/branches`);
  };

  // ---- FILE TREE -------------------------------------------
  const getTree = async (owner, repo, branch = 'main') => {
    return request(`/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
  };

  // ---- FILE CONTENT ----------------------------------------
  const getFileContent = async (owner, repo, path, ref = 'main') => {
    const data = await request(`/repos/${owner}/${repo}/contents/${path}?ref=${ref}`);
    if (data.encoding === 'base64') {
      try { data.decoded = atob(data.content.replace(/\n/g, '')); }
      catch (e) { data.decoded = ''; }
    }
    return data;
  };

  // ---- COMMITS & PUSH ------------------------------------
  const getLatestCommit = async (owner, repo, branch = 'main') => {
    return request(`/repos/${owner}/${repo}/commits/${branch}`);
  };

  const getBlob = async (owner, repo, file_sha) => {
    return request(`/repos/${owner}/${repo}/git/blobs/${file_sha}`);
  };

  const createBlob = async (owner, repo, content) => {
    return request(`/repos/${owner}/${repo}/git/blobs`, {
      method: 'POST',
      body: JSON.stringify({ content: btoa(unescape(encodeURIComponent(content))), encoding: 'base64' }),
    });
  };

  const createTree = async (owner, repo, base_tree, treeItems) => {
    return request(`/repos/${owner}/${repo}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree, tree: treeItems }),
    });
  };

  const createCommit = async (owner, repo, message, tree, parents) => {
    return request(`/repos/${owner}/${repo}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message, tree, parents }),
    });
  };

  const updateRef = async (owner, repo, branch, sha) => {
    return request(`/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha, force: false }),
    });
  };

  /**
   * Push fixed files back to GitHub as a new commit
   * @param {string} owner - repo owner
   * @param {string} repo - repo name
   * @param {string} branch - branch name
   * @param {Array<{path:string, content:string}>} files - fixed files
   * @param {string} message - commit message
   */
  const pushFixes = async (owner, repo, branch, files, message = '🛡️ CodeGuard: Auto-fix security & quality issues') => {
    // 1. Get latest commit SHA
    const latestCommit = await getLatestCommit(owner, repo, branch);
    const parentSha = latestCommit.sha;
    const baseTreeSha = latestCommit.commit.tree.sha;

    // 2. Create blobs for each file
    const treeItems = await Promise.all(files.map(async (f) => {
      const blob = await createBlob(owner, repo, f.content);
      return { path: f.path, mode: '100644', type: 'blob', sha: blob.sha };
    }));

    // 3. Create new tree
    const newTree = await createTree(owner, repo, baseTreeSha, treeItems);

    // 4. Create commit
    const commit = await createCommit(owner, repo, message, newTree.sha, [parentSha]);

    // 5. Update branch ref
    await updateRef(owner, repo, branch, commit.sha);

    return commit;
  };

  // ---- PULL REQUESTS ---------------------------------------
  const createPullRequest = async (owner, repo, head, base, title, body) => {
    return request(`/repos/${owner}/${repo}/pulls`, {
      method: 'POST',
      body: JSON.stringify({ title, body, head, base }),
    });
  };

  // ---- CODE SCANNING / ALERTS ------------------------------
  const getCodeScanningAlerts = async (owner, repo) => {
    try {
      return await request(`/repos/${owner}/${repo}/code-scanning/alerts?state=open`);
    } catch (e) {
      // Code scanning might not be enabled
      return [];
    }
  };

  const getSecretScanningAlerts = async (owner, repo) => {
    try {
      return await request(`/repos/${owner}/${repo}/secret-scanning/alerts?state=open`);
    } catch (e) {
      return [];
    }
  };

  const getDependabotAlerts = async (owner, repo) => {
    try {
      return await request(`/repos/${owner}/${repo}/dependabot/alerts?state=open&per_page=50`);
    } catch (e) {
      return [];
    }
  };

  // ---- REPO STATS ------------------------------------------
  const getRepoStats = async (owner, repo) => {
    const [repoInfo, commits, issues] = await Promise.allSettled([
      getRepo(owner, repo),
      request(`/repos/${owner}/${repo}/commits?per_page=1`),
      request(`/repos/${owner}/${repo}/issues?state=open&per_page=1`),
    ]);
    return {
      info: repoInfo.value,
      commits: commits.value,
      issues: issues.value,
    };
  };

  // ---- LANGUAGE COLORS ------------------------------------
  const langColors = {
    JavaScript: '#f1e05a', TypeScript: '#2b7489', Python: '#3572A5',
    Java: '#b07219', 'C#': '#178600', 'C++': '#f34b7d', Go: '#00ADD8',
    Rust: '#dea584', PHP: '#4F5D95', Ruby: '#701516', Swift: '#ffac45',
    Kotlin: '#F18E33', HTML: '#e34c26', CSS: '#563d7c', Shell: '#89e051',
    Vue: '#2c3e50', Dart: '#00B4AB', default: '#8b949e'
  };

  const getLangColor = (lang) => langColors[lang] || langColors.default;

  return {
    setToken, getToken, validateToken,
    listRepos, getRepo, listBranches,
    getTree, getFileContent,
    pushFixes, createPullRequest,
    getCodeScanningAlerts, getSecretScanningAlerts, getDependabotAlerts,
    getRepoStats, getLangColor,
  };
})();
