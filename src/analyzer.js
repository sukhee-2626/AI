/* ============================================================
   CodeGuard — Static Code Analyzer Engine
   Detects: Security Flaws, Bugs, Code Quality Issues
   ============================================================ */

window.CodeAnalyzer = (() => {

  /* ---- Severity helpers ----------------------------------- */
  const SEV = { CRITICAL: 'critical', HIGH: 'high', MEDIUM: 'medium', LOW: 'low', INFO: 'info' };

  /* ---- Rule Database -------------------------------------- */
  const SECURITY_RULES = [
    // ---- Secrets & Credentials ----------------------------
    {
      id: 'SEC-001', category: 'Secrets', severity: SEV.CRITICAL,
      title: 'Hardcoded API Key / Secret',
      description: 'A hardcoded secret or API key was detected. Anyone with access to the code can misuse it.',
      fix: 'Move secrets to environment variables (process.env.SECRET_KEY) and use a .env file with dotenv. Add .env to .gitignore.',
      pattern: /(?:api[_-]?key|apikey|secret[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key)\s*[:=]\s*['"`][A-Za-z0-9+/=_\-]{16,}['"`]/gi,
      fixable: false,
    },
    {
      id: 'SEC-002', category: 'Secrets', severity: SEV.CRITICAL,
      title: 'Hardcoded Password',
      description: 'A plaintext password was found in the source code.',
      fix: 'Never hardcode passwords. Use environment variables or a secrets manager like AWS Secrets Manager or HashiCorp Vault.',
      pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"`][^'"`\s]{4,}['"`]/gi,
      fixable: false,
    },
    {
      id: 'SEC-003', category: 'Secrets', severity: SEV.CRITICAL,
      title: 'Exposed Private Key (BEGIN PRIVATE KEY)',
      description: 'A PEM-encoded private key block was detected in source code.',
      fix: 'Never commit private keys. Load them from environment variables or a secrets manager.',
      pattern: /-----BEGIN\s+(?:RSA\s+)?PRIVATE KEY-----/gi,
      fixable: false,
    },
    {
      id: 'SEC-004', category: 'Secrets', severity: SEV.HIGH,
      title: 'AWS Access Key ID Detected',
      description: 'An AWS Access Key ID pattern was found. This can lead to full AWS account compromise.',
      fix: 'Revoke this key immediately in the AWS Console. Use IAM roles or environment variables instead.',
      pattern: /AKIA[0-9A-Z]{16}/g,
      fixable: false,
    },
    {
      id: 'SEC-005', category: 'Secrets', severity: SEV.HIGH,
      title: 'GitHub Token Detected',
      description: 'A GitHub personal access token was found embedded in code.',
      fix: 'Revoke this token in GitHub Settings → Developer Settings → Personal access tokens. Use environment variables.',
      pattern: /gh[pousr]_[A-Za-z0-9_]{36}/g,
      fixable: false,
    },

    // ---- Injection ----------------------------------------
    {
      id: 'SEC-010', category: 'Injection', severity: SEV.CRITICAL,
      title: 'SQL Injection Risk (String Concatenation)',
      description: 'SQL query built by concatenating user input directly. This allows attackers to manipulate the database.',
      fix: 'Use parameterized queries or prepared statements:\n  db.query("SELECT * FROM users WHERE id = ?", [userId])',
      pattern: /(?:SELECT|INSERT|UPDATE|DELETE|DROP|CREATE|ALTER)\s+.{0,50}['"]\s*\+\s*(?:req\.|request\.|params\.|query\.|body\.|input)/gi,
      fixable: false,
    },
    {
      id: 'SEC-011', category: 'Injection', severity: SEV.CRITICAL,
      title: 'NoSQL Injection Risk',
      description: 'User input directly used in MongoDB/NoSQL queries without sanitization.',
      fix: 'Validate and sanitize all inputs before passing to database. Use libraries like express-mongo-sanitize.',
      pattern: /(?:find|findOne|findById|update|delete)\s*\(\s*(?:req\.|request\.)\w*(?:\.body|\.params|\.query)/gi,
      fixable: false,
    },
    {
      id: 'SEC-012', category: 'Injection', severity: SEV.CRITICAL,
      title: 'Command Injection via exec/spawn',
      description: 'User-controlled input passed to a shell command. Attackers can execute arbitrary system commands.',
      fix: 'Never pass user input to shell commands. If required, use allowlists to validate input strictly.',
      pattern: /(?:exec|execSync|spawn|spawnSync|child_process)\s*\([^)]*(?:req\.|request\.|params\.|query\.|body\.)/gi,
      fixable: false,
    },
    {
      id: 'SEC-013', category: 'Injection', severity: SEV.HIGH,
      title: 'eval() Usage Detected',
      description: 'eval() executes arbitrary code and is extremely dangerous, especially with user input.',
      fix: 'Remove eval(). Use JSON.parse() for JSON, Function() only as a last resort, or find an alternative approach.',
      pattern: /\beval\s*\(/g,
      fixable: true,
      autoFix: (code) => code.replace(/\beval\s*\(([^)]+)\)/g, 'JSON.parse($1) /* CodeGuard: eval() replaced — verify this is correct */')
    },
    {
      id: 'SEC-014', category: 'Injection', severity: SEV.HIGH,
      title: 'new Function() — Code Execution Risk',
      description: 'new Function() is similar to eval() and can execute arbitrary code.',
      fix: 'Avoid new Function(). Restructure code to avoid dynamic code generation.',
      pattern: /new\s+Function\s*\(/g,
      fixable: false,
    },

    // ---- XSS -----------------------------------------------
    {
      id: 'SEC-020', category: 'XSS', severity: SEV.HIGH,
      title: 'innerHTML Assignment (XSS Risk)',
      description: 'Setting innerHTML with unsanitized data allows cross-site scripting attacks.',
      fix: 'Use textContent instead of innerHTML, or sanitize with DOMPurify: element.innerHTML = DOMPurify.sanitize(data)',
      pattern: /\.innerHTML\s*=/g,
      fixable: true,
      autoFix: (code) => code.replace(/\.innerHTML\s*=\s*([^;]+);/g, '.textContent = $1; /* CodeGuard: Use DOMPurify.sanitize() if HTML needed */')
    },
    {
      id: 'SEC-021', category: 'XSS', severity: SEV.HIGH,
      title: 'document.write() Usage',
      description: 'document.write() with user data can lead to XSS. It also blocks the parser.',
      fix: 'Use DOM manipulation methods (createElement, appendChild) instead of document.write().',
      pattern: /document\.write\s*\(/g,
      fixable: false,
    },
    {
      id: 'SEC-022', category: 'XSS', severity: SEV.MEDIUM,
      title: 'dangerouslySetInnerHTML (React/JSX)',
      description: 'React\'s dangerouslySetInnerHTML bypasses XSS protections. Use only with sanitized content.',
      fix: 'Sanitize content with DOMPurify before using dangerouslySetInnerHTML:\n  dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }}',
      pattern: /dangerouslySetInnerHTML/g,
      fixable: false,
    },

    // ---- Auth & Access Control ----------------------------
    {
      id: 'SEC-030', category: 'Auth', severity: SEV.HIGH,
      title: 'JWT Without Expiry / Weak Config',
      description: 'JWT token signed without expiry or with a weak secret.',
      fix: 'Always set expiresIn and use a strong secret:\n  jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "1h" })',
      pattern: /jwt\.sign\s*\([^)]*\)/g,
      fixable: false,
    },
    {
      id: 'SEC-031', category: 'Auth', severity: SEV.HIGH,
      title: 'MD5 / SHA1 for Password Hashing',
      description: 'MD5 and SHA1 are broken cryptographic functions and must not be used for passwords.',
      fix: 'Use bcrypt, argon2, or scrypt for password hashing:\n  const hash = await bcrypt.hash(password, 12)',
      pattern: /(?:createHash\s*\(['"`](?:md5|sha1)['"`]|MD5\s*\(|sha1\s*\()/gi,
      fixable: false,
    },
    {
      id: 'SEC-032', category: 'Auth', severity: SEV.MEDIUM,
      title: 'Console.log of Sensitive Data',
      description: 'Logging passwords, tokens, or user data leaks sensitive information to logs.',
      fix: 'Remove or sanitize logs that contain user credentials, tokens, or personal data.',
      pattern: /console\.log\s*\([^)]*(?:password|token|secret|credit|ssn|social)/gi,
      fixable: false,
    },
    {
      id: 'SEC-033', category: 'Auth', severity: SEV.HIGH,
      title: 'Hardcoded Admin / Default Credentials',
      description: 'Default or hardcoded admin credentials found in source code.',
      fix: 'Remove hardcoded credentials. Use environment variables and strong, randomly generated credentials.',
      pattern: /(?:admin|administrator|root)\s*[:=]\s*['"`](?:admin|password|123456|root|test)['"`]/gi,
      fixable: false,
    },

    // ---- Insecure Configs ----------------------------------
    {
      id: 'SEC-040', category: 'Config', severity: SEV.HIGH,
      title: 'HTTP Instead of HTTPS',
      description: 'Using HTTP exposes data to man-in-the-middle attacks. Always use HTTPS in production.',
      fix: 'Replace http:// with https:// for all external URLs. Enforce HTTPS with HSTS headers.',
      pattern: /http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)/g,
      fixable: true,
      autoFix: (code) => code.replace(/http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0)/g, 'https://')
    },
    {
      id: 'SEC-041', category: 'Config', severity: SEV.MEDIUM,
      title: 'CORS Wildcard (*) Allowed',
      description: 'Allowing all origins with Access-Control-Allow-Origin: * can expose your API to unauthorized access.',
      fix: 'Restrict CORS to trusted origins:\n  cors({ origin: [\'https://yourdomain.com\'] })',
      pattern: /(?:Access-Control-Allow-Origin|origin)\s*[:=]\s*['"]\*['"]|cors\s*\(\s*\)/g,
      fixable: false,
    },
    {
      id: 'SEC-042', category: 'Config', severity: SEV.HIGH,
      title: 'SSL/TLS Verification Disabled',
      description: 'Disabling SSL certificate verification allows man-in-the-middle attacks.',
      fix: 'Never set rejectUnauthorized: false in production. Fix the certificate instead.',
      pattern: /rejectUnauthorized\s*:\s*false/g,
      fixable: false,
    },
    {
      id: 'SEC-043', category: 'Config', severity: SEV.MEDIUM,
      title: 'Debug Mode Enabled in Production',
      description: 'Debug mode exposes stack traces and internal details to users.',
      fix: 'Set DEBUG=false and NODE_ENV=production in production environments.',
      pattern: /debug\s*:\s*true|DEBUG\s*=\s*true/g,
      fixable: false,
    },

    // ---- Path & File --------------------------------------
    {
      id: 'SEC-050', category: 'PathTraversal', severity: SEV.HIGH,
      title: 'Path Traversal Risk',
      description: 'User-controlled input used in file path construction. Attackers can traverse to sensitive files.',
      fix: 'Use path.resolve() and validate that the final path starts within the allowed directory.',
      pattern: /(?:readFile|writeFile|readFileSync|writeFileSync|createReadStream)\s*\([^)]*(?:req\.|request\.|params\.|query\.|body\.)/gi,
      fixable: false,
    },

    // ---- Dependencies -------------------------------------
    {
      id: 'SEC-060', category: 'Dependencies', severity: SEV.MEDIUM,
      title: 'Unpinned Dependency Version (*)',
      description: 'Using * or latest as version allows any version including breaking or vulnerable ones.',
      fix: 'Pin dependency versions: "express": "4.18.2" instead of "*" or "latest".',
      pattern: /["']\s*(?:\*|latest|next|canary)\s*["']/g,
      fixable: false,
    },
  ];

  const BUG_RULES = [
    {
      id: 'BUG-001', category: 'Bugs', severity: SEV.HIGH,
      title: 'Unhandled Promise / Missing await',
      description: 'Async function called without await or .catch(). Errors will be silently swallowed.',
      fix: 'Always await async calls or attach .catch() handlers:\n  const result = await someAsyncFn().catch(err => handleError(err))',
      pattern: /(?<!\bawait\s+)(?<!\breturn\s+)(?<!\.\s*)\b(?:fetch|axios\.(?:get|post|put|delete)|mongoose\.|prisma\.|db\.)[\w.]+\s*\([^)]*\)(?!\s*\.\s*(?:then|catch|finally))/g,
      fixable: false,
    },
    {
      id: 'BUG-002', category: 'Bugs', severity: SEV.MEDIUM,
      title: 'Potential Null/Undefined Dereference',
      description: 'Accessing property of a value that could be null or undefined without a null check.',
      fix: 'Use optional chaining: obj?.property or null checks before accessing nested properties.',
      pattern: /\b\w+\.\w+\.\w+\s*(?=[=!<>({])/g,
      fixable: false,
    },
    {
      id: 'BUG-003', category: 'Bugs', severity: SEV.MEDIUM,
      title: 'Empty Catch Block',
      description: 'An empty catch block silently suppresses errors, making debugging nearly impossible.',
      fix: 'Always handle or at minimum log errors in catch blocks:\n  catch(err) { console.error("Operation failed:", err); throw err; }',
      pattern: /catch\s*\([^)]*\)\s*\{\s*\}/g,
      fixable: true,
      autoFix: (code) => code.replace(/catch\s*\((\w+)\)\s*\{\s*\}/g, 'catch($1) {\n  console.error("Unhandled error:", $1);\n  throw $1;\n}')
    },
    {
      id: 'BUG-004', category: 'Bugs', severity: SEV.LOW,
      title: 'console.log Left in Production Code',
      description: 'Debug console.log statements should be removed from production code.',
      fix: 'Remove debug log statements or replace with a proper logging library (winston, pino).',
      pattern: /console\.log\s*\(/g,
      fixable: true,
      autoFix: (code) => code.replace(/console\.log\s*\([^;]+\);?\n?/g, '/* CodeGuard: console.log removed */\n')
    },
    {
      id: 'BUG-005', category: 'Bugs', severity: SEV.MEDIUM,
      title: 'var Used Instead of let/const',
      description: 'var has function scope and hoisting, leading to unpredictable bugs. Use let or const.',
      fix: 'Replace var with const (for values that don\'t change) or let (for mutable variables).',
      pattern: /\bvar\s+\w+/g,
      fixable: true,
      autoFix: (code) => code.replace(/\bvar\s+(\w+\s*=)/g, 'let $1')
    },
    {
      id: 'BUG-006', category: 'Bugs', severity: SEV.LOW,
      title: 'TODO / FIXME / HACK Comment',
      description: 'Unresolved TODO, FIXME, or HACK comments indicate incomplete or problematic code.',
      fix: 'Address these comments or create proper tracking issues to ensure they are resolved.',
      pattern: /(?:\/\/|#|\/\*)\s*(?:TODO|FIXME|HACK|XXX|BUG)\b/gi,
      fixable: false,
    },
    {
      id: 'BUG-007', category: 'Bugs', severity: SEV.MEDIUM,
      title: '== Instead of === (Type Coercion Bug)',
      description: 'Loose equality (==) can lead to unexpected type coercion bugs in JavaScript.',
      fix: 'Use strict equality (===) to avoid unexpected coercion:\n  if (value === null) instead of if (value == null)',
      pattern: /(?<![=!<>])={2}(?!=)/g,
      fixable: true,
      autoFix: (code) => code.replace(/(?<![=!<>])={2}(?!=)/g, '===')
    },
    {
      id: 'BUG-008', category: 'Bugs', severity: SEV.HIGH,
      title: 'Missing Error Handler in Express Route',
      description: 'Express routes without try-catch blocks will crash the server on errors.',
      fix: 'Wrap async route handlers in try-catch or use an asyncHandler utility.',
      pattern: /app\.(?:get|post|put|delete|patch)\s*\([^{]+\{[^}]*(?:await|async)[^}]*\}\s*\)/g,
      fixable: false,
    },
    {
      id: 'BUG-009', category: 'Bugs', severity: SEV.MEDIUM,
      title: 'parseInt() Without Radix',
      description: 'parseInt without a radix can produce incorrect results for octal/hex strings.',
      fix: 'Always specify radix 10: parseInt(value, 10)',
      pattern: /\bparseInt\s*\([^,)]+\)/g,
      fixable: true,
      autoFix: (code) => code.replace(/\bparseInt\s*\(([^,)]+)\)/g, 'parseInt($1, 10)')
    },
  ];

  const QUALITY_RULES = [
    {
      id: 'QUA-001', category: 'Quality', severity: SEV.INFO,
      title: 'Magic Number / Unnamed Constant',
      description: 'Numeric literals without context make code hard to understand and maintain.',
      fix: 'Extract magic numbers into named constants: const MAX_RETRIES = 3;',
      pattern: /(?<![.\w])(?!0\.)\d{2,}(?!\s*[)}\],])/g,
      fixable: false,
    },
    {
      id: 'QUA-002', category: 'Quality', severity: SEV.INFO,
      title: 'Long Function (Possible God Function)',
      description: 'Functions with many lines often violate the Single Responsibility Principle.',
      fix: 'Break large functions into smaller, focused helper functions.',
      pattern: null, // handled separately
      fixable: false,
    },
    {
      id: 'QUA-003', category: 'Quality', severity: SEV.LOW,
      title: 'Deeply Nested Code (>3 levels)',
      description: 'Deep nesting hurts readability. Consider early returns or extracting logic.',
      fix: 'Use early returns (guard clauses) to reduce nesting:\n  if (!condition) return;\n  // main logic here',
      pattern: null, // handled separately
      fixable: false,
    },
    {
      id: 'QUA-004', category: 'Quality', severity: SEV.INFO,
      title: 'Disabled TypeScript / ESLint Rule',
      description: 'Disabling lint rules hides potential issues rather than fixing them.',
      fix: 'Fix the underlying issue instead of disabling the rule. If truly necessary, add a comment explaining why.',
      pattern: /(?:\/\/\s*@ts-ignore|\/\/\s*@ts-nocheck|\/\/\s*eslint-disable|\/\*\s*eslint-disable)/g,
      fixable: false,
    },
  ];

  /* ---- File Extension → Language ------------------------- */
  const EXT_LANG = {
    js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript',
    py: 'python', php: 'php', rb: 'ruby', java: 'java',
    cs: 'csharp', go: 'go', rs: 'rust', env: 'env',
    json: 'json', yaml: 'yaml', yml: 'yaml', sh: 'shell',
    html: 'html', css: 'css',
  };

  /* ---- Analyze a single file ------------------------------ */
  const analyzeFile = (path, content) => {
    const ext = path.split('.').pop().toLowerCase();
    const lang = EXT_LANG[ext] || 'unknown';
    const lines = content.split('\n');
    const issues = [];

    // Skip binary-looking files
    if (!content || content.length > 500000) return { path, lang, issues };

    const allRules = [...SECURITY_RULES, ...BUG_RULES, ...QUALITY_RULES].filter(r => r.pattern);

    for (const rule of allRules) {
      const matches = [];
      let match;
      const re = new RegExp(rule.pattern.source, rule.pattern.flags);

      while ((match = re.exec(content)) !== null) {
        const before = content.substring(0, match.index);
        const lineNum = before.split('\n').length;
        const lineContent = lines[lineNum - 1] || '';

        // Avoid duplicate line reports
        if (!matches.find(m => m.line === lineNum)) {
          matches.push({
            line: lineNum,
            col: match.index - content.lastIndexOf('\n', match.index) - 1,
            match: match[0].substring(0, 80),
            lineContent: lineContent.trim().substring(0, 120),
          });
        }

        if (matches.length >= 10) break; // cap per rule per file
      }

      for (const m of matches) {
        issues.push({
          id: `${rule.id}-${path}-${m.line}`,
          ruleId: rule.id,
          category: rule.category,
          severity: rule.severity,
          title: rule.title,
          description: rule.description,
          fix: rule.fix,
          fixable: rule.fixable || false,
          autoFix: rule.autoFix || null,
          file: path,
          line: m.line,
          col: m.col,
          snippet: m.lineContent,
          match: m.match,
          lang,
        });
      }
    }

    // Long function detection (JS/TS)
    if (['javascript', 'typescript'].includes(lang)) {
      let funcStart = -1;
      let braceDepth = 0;
      let inFunc = false;

      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (/(?:function\s+\w+|=>\s*\{|async\s+\w+\s*\()/.test(l) && !inFunc) {
          inFunc = true;
          funcStart = i + 1;
          braceDepth = 0;
        }
        if (inFunc) {
          braceDepth += (l.match(/\{/g) || []).length;
          braceDepth -= (l.match(/\}/g) || []).length;
          if (braceDepth <= 0 && funcStart > 0) {
            const len = i - funcStart + 1;
            if (len > 60) {
              issues.push({
                id: `QUA-002-${path}-${funcStart}`,
                ruleId: 'QUA-002',
                category: 'Quality',
                severity: SEV.INFO,
                title: 'Long Function (Possible God Function)',
                description: `Function starting at line ${funcStart} is ${len} lines long. Functions over 60 lines often violate the Single Responsibility Principle.`,
                fix: 'Break large functions into smaller, focused helper functions.',
                fixable: false,
                autoFix: null,
                file: path,
                line: funcStart,
                col: 0,
                snippet: lines[funcStart - 1]?.trim().substring(0, 120) || '',
                match: `~${len} lines`,
                lang,
              });
            }
            inFunc = false;
          }
        }
      }
    }

    return { path, lang, issues };
  };

  /* ---- Batch analyze multiple files ----------------------- */
  const analyzeFiles = async (files, onProgress) => {
    const results = [];
    const total = files.length;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (onProgress) onProgress({ current: i + 1, total, file: f.path });

      // Yield to UI thread
      await new Promise(r => setTimeout(r, 0));

      try {
        const result = analyzeFile(f.path, f.content);
        results.push(result);
      } catch (e) {
        results.push({ path: f.path, lang: 'unknown', issues: [], error: e.message });
      }
    }

    return results;
  };

  /* ---- Aggregate stats ------------------------------------ */
  const summarize = (results) => {
    const allIssues = results.flatMap(r => r.issues);
    const counts = { critical: 0, high: 0, medium: 0, low: 0, info: 0 };
    const byCategory = {};
    const byFile = {};

    for (const issue of allIssues) {
      counts[issue.severity] = (counts[issue.severity] || 0) + 1;
      byCategory[issue.category] = (byCategory[issue.category] || 0) + 1;
      byFile[issue.file] = (byFile[issue.file] || 0) + 1;
    }

    const total = allIssues.length;
    const fixable = allIssues.filter(i => i.fixable).length;

    // Security score: start at 100, deduct per severity
    let score = 100;
    score -= counts.critical * 20;
    score -= counts.high * 10;
    score -= counts.medium * 4;
    score -= counts.low * 1;
    score = Math.max(0, Math.min(100, score));

    const grade =
      score >= 90 ? 'A' :
      score >= 75 ? 'B' :
      score >= 60 ? 'C' :
      score >= 40 ? 'D' : 'F';

    return { allIssues, counts, byCategory, byFile, total, fixable, score, grade };
  };

  /* ---- Apply auto-fixes ----------------------------------- */
  const applyFixes = (files, issuesToFix) => {
    const fixedFiles = [];

    for (const file of files) {
      let content = file.content;
      let fixCount = 0;

      const fileIssues = issuesToFix.filter(i => i.file === file.path && i.fixable && i.autoFix);
      if (fileIssues.length === 0) {
        fixedFiles.push({ ...file, fixed: false });
        continue;
      }

      for (const issue of fileIssues) {
        try {
          const newContent = issue.autoFix(content);
          if (newContent !== content) {
            content = newContent;
            fixCount++;
          }
        } catch (e) {
          console.warn(`Auto-fix failed for ${issue.ruleId}:`, e);
        }
      }

      fixedFiles.push({ ...file, content, fixed: fixCount > 0, fixCount });
    }

    return fixedFiles;
  };

  /* ---- Generate diff -------------------------------------- */
  const generateDiff = (path, original, fixed) => {
    const origLines = original.split('\n');
    const fixedLines = fixed.split('\n');
    const lines = [];

    const maxLen = Math.max(origLines.length, fixedLines.length);
    let lineNum = 1;

    for (let i = 0; i < maxLen; i++) {
      const orig = origLines[i];
      const fix  = fixedLines[i];
      if (orig === fix) {
        lines.push({ type: 'context', lineNum: lineNum++, content: orig || '' });
      } else {
        if (orig !== undefined) lines.push({ type: 'removed', lineNum: lineNum, content: orig });
        if (fix  !== undefined) lines.push({ type: 'added', lineNum: lineNum, content: fix });
        lineNum++;
      }
    }

    return { path, lines };
  };

  return { analyzeFile, analyzeFiles, summarize, applyFixes, generateDiff, SEV, SECURITY_RULES, BUG_RULES, QUALITY_RULES };
})();
