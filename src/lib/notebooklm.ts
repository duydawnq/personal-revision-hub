import type { StudyNote } from '../types';
import { autoExtractNoteMetadata } from './markdown';
import { normalizeTags, uid } from './utils';

const API_BASE = 'https://notebook.googleapis.com/v1';
const NOTEBOOK_SCOPE = 'https://www.googleapis.com/auth/notebook.readonly';
const CONFIG_STORAGE_KEY = 'revision-hub-notebooklm-config';

export interface NotebookLMConfig {
  clientId: string;
  projectId: string;
}

export interface RemoteNotebook {
  name: string; // notebooks/{id}
  displayName: string;
  createTime?: string;
}

export interface RemoteSource {
  name: string; // notebooks/{id}/sources/{sourceId}
  displayName: string;
  mimeType?: string;
  state?: string;
  createTime?: string;
  originalUrl?: string;
  webContent?: { url?: string };
  textContent?: { content?: string };
}

export function loadNotebookLMConfig(): NotebookLMConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return { clientId: '', projectId: '' };
    const parsed = JSON.parse(raw) as Partial<NotebookLMConfig>;
    return {
      clientId: typeof parsed.clientId === 'string' ? parsed.clientId : '',
      projectId: typeof parsed.projectId === 'string' ? parsed.projectId : '',
    };
  } catch {
    return { clientId: '', projectId: '' };
  }
}

export function saveNotebookLMConfig(config: NotebookLMConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage restrictions
  }
}

interface GoogleAccountsOAuth {
  oauth2?: {
    initTokenClient: (config: {
      client_id: string;
      scope: string;
      callback: (response: { access_token?: string; error?: string; error_description?: string }) => void;
      error_callback?: (err: { type?: string; message?: string }) => void;
    }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
  };
}

function loadGisScript(): Promise<GoogleAccountsOAuth> {
  const existing = (window as unknown as { google?: { accounts?: GoogleAccountsOAuth } }).google?.accounts;
  if (existing?.oauth2) return Promise.resolve(existing);

  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      const accounts = (window as unknown as { google?: { accounts?: GoogleAccountsOAuth } }).google?.accounts;
      if (accounts?.oauth2) resolve(accounts);
      else reject(new Error('Google Identity Services loaded without oauth2 support.'));
    };
    script.onerror = () =>
      reject(new Error('Could not load Google Sign-In script (check network or ad-blocker).'));
    document.head.appendChild(script);
  });
}

export async function requestNotebookAccessToken(clientId: string): Promise<string> {
  const trimmed = clientId.trim();
  if (!trimmed) throw new Error('Enter your Google Cloud OAuth 2.0 Web Client ID first.');
  const accounts = await loadGisScript();
  return new Promise((resolve, reject) => {
    const tokenClient = accounts.oauth2!.initTokenClient({
      client_id: trimmed,
      scope: NOTEBOOK_SCOPE,
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
        } else if (resp.access_token) {
          resolve(resp.access_token);
        } else {
          reject(new Error('No access token returned by Google OAuth.'));
        }
      },
      error_callback: (err) => {
        reject(new Error(err.message || err.type || 'OAuth popup closed or failed.'));
      },
    });
    tokenClient.requestAccessToken({ prompt: 'consent' });
  });
}

async function notebookApiFetch<T>(
  path: string,
  accessToken: string,
  projectId?: string,
): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken.trim()}`,
    Accept: 'application/json',
  };
  if (projectId?.trim()) {
    headers['x-goog-user-project'] = projectId.trim();
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/${path}`, { headers });
  } catch {
    throw new Error(
      'Network/CORS block calling notebook.googleapis.com directly from the browser. Use a local CORS proxy or the "Transfer Exported / Copied Notes" tab below.',
    );
  }

  if (!res.ok) {
    let detail = '';
    try {
      const body = (await res.json()) as { error?: { message?: string; status?: string } };
      detail = body.error?.message || body.error?.status || '';
    } catch {
      detail = await res.text().catch(() => '');
    }
    if (res.status === 403 && detail.includes('WORKSPACE_ACCOUNT_NOT_SUPPORTED')) {
      throw new Error(
        'This Gemini Notebook Public Preview API only supports personal Google Accounts (not Workspace org accounts). Use the Export/Paste tab to transfer notes instead.',
      );
    }
    if (res.status === 404) {
      throw new Error(
        'Account not initialized or resource not found (404). Make sure you have signed in to NotebookLM / Gemini Notebook at least once on this Google account.',
      );
    }
    throw new Error(`API error (${res.status}): ${detail || res.statusText}`);
  }

  return (await res.json()) as T;
}

export async function listRemoteNotebooks(
  accessToken: string,
  projectId?: string,
): Promise<RemoteNotebook[]> {
  const out: RemoteNotebook[] = [];
  let pageToken = '';
  for (let i = 0; i < 5; i++) {
    const query = new URLSearchParams({ pageSize: '50' });
    if (pageToken) query.set('pageToken', pageToken);
    const data = await notebookApiFetch<{ notebooks?: RemoteNotebook[]; nextPageToken?: string }>(
      `notebooks?${query.toString()}`,
      accessToken,
      projectId,
    );
    if (Array.isArray(data.notebooks)) out.push(...data.notebooks);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return out;
}

export async function listRemoteSources(
  notebookName: string,
  accessToken: string,
  projectId?: string,
): Promise<RemoteSource[]> {
  const out: RemoteSource[] = [];
  let pageToken = '';
  for (let i = 0; i < 5; i++) {
    const query = new URLSearchParams({ pageSize: '50' });
    if (pageToken) query.set('pageToken', pageToken);
    const data = await notebookApiFetch<{ sources?: RemoteSource[]; nextPageToken?: string }>(
      `${notebookName}/sources?${query.toString()}`,
      accessToken,
      projectId,
    );
    if (Array.isArray(data.sources)) out.push(...data.sources);
    if (!data.nextPageToken) break;
    pageToken = data.nextPageToken;
  }
  return out;
}

export async function getRemoteSource(
  sourceName: string,
  accessToken: string,
  projectId?: string,
): Promise<RemoteSource> {
  return notebookApiFetch<RemoteSource>(sourceName, accessToken, projectId);
}

export function remoteSourceToStudyNote(
  source: RemoteSource,
  notebookTitle: string,
  subjectId: string,
): StudyNote {
  const now = Date.now();
  const title = (source.displayName || 'NotebookLM Source').trim();
  const rawText = source.textContent?.content?.trim() || '';
  const url = source.originalUrl || source.webContent?.url || '';

  let content = rawText;
  if (!content && url) {
    content = `# ${title}\n\n> Imported reference from **${notebookTitle}** (Gemini Notebook / NotebookLM).\n\n- **Source URL:** [${url}](${url})\n- **Status:** ${source.state || 'ACTIVE'}\n\nPaste or add key takeaways from this source below so Revision Hub can generate practice problems from it.`;
  } else if (!content) {
    content = `# ${title}\n\n> Imported from **${notebookTitle}** (metadata only — the API did not return raw body text for this source type).\n\n- **MIME type:** \`${source.mimeType || 'unknown'}\`\n- **Status:** ${source.state || 'unknown'}\n\nPaste your notes or summary here to render Markdown/LaTeX and generate practice problems.`;
  }

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42) || 'notebook-note';
  const autoMeta = autoExtractNoteMetadata(content, `${slug}.md`);

  return {
    id: uid('note'),
    subjectId,
    title,
    format: 'markdown',
    fileName: `${slug}.md`,
    mimeType: 'text/markdown',
    fileSize: new Blob([content]).size,
    content,
    chapter: notebookTitle.trim() || autoMeta.chapter,
    tags: normalizeTags(['notebooklm', ...autoMeta.tags]),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Converts simple HTML exported from NotebookLM / Google Docs / Takeout into clean Markdown.
 */
export function convertHtmlToMarkdown(html: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('script, style, noscript').forEach((el) => el.remove());

  const walk = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) {
      return (node.textContent ?? '').replace(/\s+/g, ' ');
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return '';
    const el = node as HTMLElement;
    const tag = el.tagName.toLowerCase();
    const inner = Array.from(el.childNodes).map(walk).join('');

    switch (tag) {
      case 'h1':
        return `\n\n# ${inner.trim()}\n\n`;
      case 'h2':
        return `\n\n## ${inner.trim()}\n\n`;
      case 'h3':
        return `\n\n### ${inner.trim()}\n\n`;
      case 'h4':
      case 'h5':
      case 'h6':
        return `\n\n#### ${inner.trim()}\n\n`;
      case 'p':
        return inner.trim() ? `\n\n${inner.trim()}\n\n` : '';
      case 'br':
        return '\n';
      case 'strong':
      case 'b':
        return inner.trim() ? `**${inner.trim()}**` : '';
      case 'em':
      case 'i':
        return inner.trim() ? `*${inner.trim()}*` : '';
      case 'code':
        return inner.trim() ? `\`${inner.trim()}\`` : '';
      case 'pre':
        return `\n\n\`\`\`\n${(el.textContent ?? '').trim()}\n\`\`\`\n\n`;
      case 'blockquote':
        return `\n\n> ${inner.trim().replace(/\n+/g, '\n> ')}\n\n`;
      case 'li':
        return `\n- ${inner.trim()}`;
      case 'ul':
      case 'ol':
        return `\n${inner}\n\n`;
      case 'hr':
        return '\n\n---\n\n';
      default:
        return inner;
    }
  };

  return walk(doc.body)
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export interface ParsedTransferNote {
  tempId: string;
  selected: boolean;
  title: string;
  chapter: string;
  content: string;
  fileName: string;
}

/**
 * Parses pasted NotebookLM / Gemini Notebook notes or exported files (.md, .txt, .html, .json).
 * Automatically splits multi-note dumps separated by `---` or top-level `# ` headings if requested.
 */
export function parsePastedNotebookLMNotes(
  rawText: string,
  defaultChapter: string,
  splitByDivider: boolean,
): ParsedTransferNote[] {
  const clean = rawText.trim();
  if (!clean) return [];

  const chunks = splitByDivider
    ? clean.split(/\r?\n-{3,}\r?\n/).map((c) => c.trim()).filter((c) => c.length >= 12)
    : [clean];

  return chunks.map((chunk, idx) => {
    const meta = autoExtractNoteMetadata(chunk, `notebooklm-note-${idx + 1}.md`);
    return {
      tempId: uid('imp'),
      selected: true,
      title: meta.title || `NotebookLM Note ${idx + 1}`,
      chapter: defaultChapter.trim() || meta.chapter || 'NotebookLM Import',
      content: chunk,
      fileName: `${(meta.title || `note-${idx + 1}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}.md`,
    };
  });
}

export async function parseNotebookLMFiles(
  files: File[],
  defaultChapter: string,
): Promise<ParsedTransferNote[]> {
  const results: ParsedTransferNote[] = [];
  for (const file of files) {
    const raw = await file.text();
    const lower = file.name.toLowerCase();
    let content = raw;
    if (lower.endsWith('.html') || lower.endsWith('.htm')) {
      content = convertHtmlToMarkdown(raw);
    } else if (lower.endsWith('.json')) {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed)) {
          parsed.forEach((item, i) => {
            if (item && typeof item === 'object') {
              const obj = item as Record<string, unknown>;
              const t = String(obj.title ?? obj.displayName ?? `Imported Note ${i + 1}`);
              const body = String(obj.content ?? obj.text ?? JSON.stringify(obj, null, 2));
              results.push({
                tempId: uid('imp'),
                selected: true,
                title: t,
                chapter: defaultChapter.trim() || String(obj.chapter ?? obj.notebook ?? 'NotebookLM Import'),
                content: body,
                fileName: `${t.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 42)}.md`,
              });
            }
          });
          continue;
        }
      } catch {
        // treat as plain text fallback
      }
    }
    const meta = autoExtractNoteMetadata(content, file.name);
    results.push({
      tempId: uid('imp'),
      selected: true,
      title: meta.title,
      chapter: defaultChapter.trim() || meta.chapter || 'NotebookLM Import',
      content,
      fileName: `${file.name.replace(/\.(html?|json|txt)$/i, '')}.md`,
    });
  }
  return results;
}
