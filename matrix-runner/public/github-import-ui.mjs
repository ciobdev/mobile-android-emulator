import { listPublicGitHubRepos } from './github-repo-import.mjs';

export function createGitHubImport({ section, enabled, language, onSelect }) {
  if (!section || !enabled) return { setIdentity() {} };
  const button = section.querySelector('[data-link-github]');
  const picker = section.querySelector('[data-github-picker]');
  const select = section.querySelector('[data-github-repositories]');
  const status = section.querySelector('[data-github-status]');
  const t = (ro, en) => language === 'en' ? en : ro;
  let identity = null, controller, allowed = new Set();

  select.addEventListener('change', () => {
    if (identity?.githubId && allowed.has(select.value)) onSelect(select.value);
  });

  async function populate(request, githubId) {
    try {
      const {repositories, truncated} = await listPublicGitHubRepos(githubId, {signal: request.signal});
      if (request !== controller || request.signal.aborted) return;
      allowed = new Set(repositories.map(repo => repo.fullName));
      for (const repo of repositories) select.add(new Option(repo.fullName, repo.fullName));
      picker.hidden = repositories.length === 0;
      status.textContent = repositories.length === 0
        ? t('Contul GitHub nu are repo-uri publice.', 'This GitHub account has no public repositories.')
        : truncated ? t('Sunt afișate doar primele repo-uri publice.', 'Only the first public repositories are shown.') : '';
    } catch {
      if (request !== controller || request.signal.aborted) return;
      status.textContent = t('Lista GitHub nu s-a încărcat. Poți căuta manual mai jos.', 'The GitHub list could not load. You can search manually below.');
    }
  }

  function setIdentity(next) {
    if (identity?.uid === next?.uid && identity?.githubId === next?.githubId) return;
    controller?.abort();
    controller = undefined;
    allowed.clear();
    identity = next;
    section.hidden = !identity;
    button.hidden = !identity || !!identity.githubId;
    picker.hidden = true;
    select.replaceChildren(new Option(t('Alege un repo', 'Choose a repository'), ''));
    status.textContent = '';
    if (!identity?.githubId) return;
    status.textContent = t('Se încarcă repo-urile publice GitHub…', 'Loading public GitHub repositories…');
    controller = new AbortController();
    void populate(controller, identity.githubId);
  }
  return { setIdentity };
}
