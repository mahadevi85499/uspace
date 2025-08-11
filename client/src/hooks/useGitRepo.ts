import { useState, useEffect } from 'react';

export interface GitRepoInfo {
  isGitRepo: boolean;
  currentBranch?: string;
  remoteUrl?: string;
  lastCommit?: {
    hash: string;
    date: string;
    message: string;
    author: string;
  };
  uncommittedChanges?: number;
  status?: {
    modified: string[];
    added: string[];
    deleted: string[];
    untracked: string[];
  };
}

export function useGitRepo(directoryPath?: string) {
  const [gitInfo, setGitInfo] = useState<GitRepoInfo | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  
  // Fetch Git info when directory path changes
  useEffect(() => {
    if (directoryPath) {
      console.log('useGitRepo: Directory path changed, fetching Git info:', directoryPath);
      fetchGitInfo(directoryPath);
    }
  }, [directoryPath]);

  const fetchGitInfo = async (path: string) => {
    if (!path) {
      console.log('useGitRepo: No path provided');
      setGitInfo(null);
      setLoading(false);
      return;
    }

    console.log('useGitRepo: Fetching Git info for path:', path);
    setLoading(true);
    setError(null);

    try {
      const encodedPath = encodeURIComponent(path);
      const url = `/api/git-info?path=${encodedPath}`;
      console.log('useGitRepo: API request URL:', url);
      
      const response = await fetch(url);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch Git repository information');
      }
      
      const data = await response.json();
      console.log('useGitRepo: Received Git info:', data);
      setGitInfo(data);
    } catch (err) {
      console.error('Error fetching Git repository information:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setGitInfo(null);
    } finally {
      setLoading(false);
    }
  };

  interface CreateAndPushParams {
    directoryPath: string;
    repoName: string;
    accessToken: string;
    isPrivate?: boolean;
  }

  const createAndPushToGitHub = async (params: CreateAndPushParams | string, accessToken?: string, isPrivate: boolean = true) => {
    // Handle both object parameter and individual parameters for backward compatibility
    let pathToUse: string;
    let repoName: string;
    let tokenToUse: string;
    let isPrivateRepo: boolean = true;
    
    if (typeof params === 'object') {
      // New style: object parameter
      pathToUse = params.directoryPath;
      repoName = params.repoName;
      tokenToUse = params.accessToken;
      isPrivateRepo = params.isPrivate ?? true;
    } else {
      // Old style: individual parameters
      pathToUse = directoryPath || '';
      repoName = params;
      tokenToUse = accessToken || '';
      isPrivateRepo = isPrivate;
      
      if (!pathToUse) {
        throw new Error('Directory path is required');
      }
    }

    try {
      const response = await fetch('/api/github/create-and-push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          directoryPath: pathToUse,
          repoName,
          accessToken: tokenToUse,
          isPrivate: isPrivateRepo,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create and push to GitHub');
      }

      const result = await response.json();
      // Refresh Git info after successful push
      await fetchGitInfo(pathToUse);
      return result;
    } catch (err) {
      console.error('Error creating and pushing to GitHub:', err);
      throw err;
    }
  };

  interface PushToExistingParams {
    directoryPath: string;
    remoteUrl: string;
    accessToken: string;
  }

  const pushToExistingRepo = async (params: PushToExistingParams | string, accessToken?: string) => {
    // Handle both object parameter and individual parameters for backward compatibility
    let pathToUse: string;
    let urlToUse: string;
    let tokenToUse: string;
    
    if (typeof params === 'object') {
      // New style: object parameter
      pathToUse = params.directoryPath;
      urlToUse = params.remoteUrl;
      tokenToUse = params.accessToken;
    } else {
      // Old style: individual parameters
      pathToUse = directoryPath || '';
      urlToUse = params;
      tokenToUse = accessToken || '';
      
      if (!pathToUse) {
        throw new Error('Directory path is required');
      }
    }

    try {
      const response = await fetch('/api/github/push', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          directoryPath: pathToUse,
          remoteUrl: urlToUse,
          accessToken: tokenToUse,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to push to existing repository');
      }

      const result = await response.json();
      // Refresh Git info after successful push
      await fetchGitInfo(pathToUse);
      return result;
    } catch (err) {
      console.error('Error pushing to existing repository:', err);
      throw err;
    }
  };

  useEffect(() => {
    if (directoryPath) {
      fetchGitInfo(directoryPath);
    } else {
      setGitInfo(null);
      setLoading(false);
    }
  }, [directoryPath]);

  // Create a GitHub repository using the folder name
  const createFromFolderName = async (params: { directoryPath: string; accessToken: string; isPrivate?: boolean }) => {
    const { directoryPath, accessToken, isPrivate = true } = params;
    
    try {
      const response = await fetch('/api/github/create-from-folder', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          directoryPath,
          accessToken,
          isPrivate,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create repository from folder name');
      }

      const result = await response.json();
      // Refresh Git info after successful push
      await fetchGitInfo(directoryPath);
      return result;
    } catch (err) {
      console.error('Error creating repository from folder name:', err);
      throw err;
    }
  };

  return {
    gitInfo,
    loading,
    error,
    fetchGitInfo,
    createAndPushToGitHub,
    pushToExistingRepo,
    createFromFolderName,
  };
}