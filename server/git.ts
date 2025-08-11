import { simpleGit, SimpleGit, SimpleGitOptions } from 'simple-git';
import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import axios from 'axios';

const stat = promisify(fs.stat);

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

/**
 * Get Git repository information for a given directory
 * @param directoryPath The directory to check for Git repository
 * @returns Git repository information
 */
export async function getGitRepoInfo(directoryPath: string): Promise<GitRepoInfo> {
  try {
    // Check if directory exists
    try {
      const dirStats = await stat(directoryPath);
      if (!dirStats.isDirectory()) {
        console.error(`Path is not a directory: ${directoryPath}`);
        return { isGitRepo: false };
      }
    } catch (error) {
      console.error(`Directory does not exist: ${directoryPath}`);
      return { isGitRepo: false };
    }

    // Configure simple-git
    const options: SimpleGitOptions = {
      baseDir: directoryPath,
      binary: 'git',
      maxConcurrentProcesses: 1,
    };

    const git: SimpleGit = simpleGit(options);

    // Check if directory is a Git repository
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      return { isGitRepo: false };
    }

    // Get current branch
    const branchSummary = await git.branch();
    const currentBranch = branchSummary.current;

    // Get remote URL (if available)
    let remoteUrl: string | undefined;
    try {
      const remotes = await git.getRemotes(true);
      if (remotes.length > 0) {
        remoteUrl = remotes[0].refs.fetch;
      }
    } catch (error) {
      console.error('Error getting remote URL:', error);
    }

    // Get last commit
    let lastCommit: GitRepoInfo['lastCommit'] | undefined;
    try {
      const log = await git.log({ maxCount: 1 });
      if (log.latest) {
        lastCommit = {
          hash: log.latest.hash,
          date: log.latest.date,
          message: log.latest.message,
          author: log.latest.author_name,
        };
      }
    } catch (error) {
      console.error('Error getting last commit:', error);
    }

    // Get status (modified, added, deleted, untracked files)
    let status: GitRepoInfo['status'] | undefined;
    let uncommittedChanges = 0;
    try {
      const statusResult = await git.status();
      status = {
        modified: statusResult.modified,
        added: statusResult.created,
        deleted: statusResult.deleted,
        untracked: statusResult.not_added,
      };
      uncommittedChanges = statusResult.files.length;
    } catch (error) {
      console.error('Error getting status:', error);
    }

    return {
      isGitRepo: true,
      currentBranch,
      remoteUrl,
      lastCommit,
      uncommittedChanges,
      status,
    };
  } catch (error) {
    console.error('Error getting Git repository information:', error);
    return { isGitRepo: false };
  }
}

/**
 * Create a new GitHub repository and push the code
 * @param directoryPath The directory containing the code to push
 * @param repoName The name of the new repository
 * @param accessToken GitHub personal access token
 * @param isPrivate Whether the repository should be private (default: true)
 * @returns Result of the operation
 */
export async function createAndPushToGitHub(directoryPath: string, repoName: string, accessToken: string, isPrivate: boolean = true): Promise<{ success: boolean; message: string }> {
  try {
    // Check if directory exists
    try {
      const dirStats = await stat(directoryPath);
      if (!dirStats.isDirectory()) {
        return { success: false, message: `Path is not a directory: ${directoryPath}` };
      }
    } catch (error) {
      return { success: false, message: `Directory does not exist: ${directoryPath}` };
    }

    // Configure simple-git
    const options: SimpleGitOptions = {
      baseDir: directoryPath,
      binary: 'git',
      maxConcurrentProcesses: 1,
    };

    const git: SimpleGit = simpleGit(options);

    // Check if directory is already a Git repository
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      // Initialize Git repository
      await git.init();
      await git.add('.');
      await git.commit('Initial commit');
    }

    // Extract username from token or use a default
    // Note: Modern GitHub tokens don't contain username information
    // We'll need to extract the username from the token or ask the user
    let username = '';
    
    // If token contains username (older format tokens)
    if (accessToken.includes(':')) {
      username = accessToken.split(':')[0];
    } else {
      // For newer tokens, we'll use the token directly without username extraction
      // The repository will be created under the user's account associated with the token
      try {
        // Try to get user info from GitHub API
        const response = await axios.get('https://api.github.com/user', {
          headers: {
            'Authorization': `token ${accessToken}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        });
        
        if (response.status === 200) {
          username = response.data.login;
          console.log(`Successfully retrieved GitHub username: ${username}`);
        } else {
          console.error('Failed to get GitHub user info:', response.status, response.statusText);
          return { success: false, message: `Failed to authenticate with GitHub. Please check your access token.` };
        }
      } catch (error) {
        console.error('Error getting GitHub user info:', error.response?.data || error.message);
        return { success: false, message: `Failed to authenticate with GitHub: ${error.response?.data?.message || error.message}` };
      }
    }
    
    if (!username) {
      return { success: false, message: `Failed to determine GitHub username from token. Please check your token permissions.` };
    }
    
    // Create the repository on GitHub
    try {
      console.log(`Creating GitHub repository: ${repoName} (private: ${isPrivate})`);
      const createRepoResponse = await axios.post('https://api.github.com/user/repos', {
        name: repoName,
        private: isPrivate,
        description: 'Created via uspace application',
        auto_init: false
      }, {
        headers: {
          Authorization: `token ${accessToken}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        }
      });
      
      if (createRepoResponse.status === 201) {
        console.log(`Repository created successfully: ${createRepoResponse.data.html_url}`);
        console.log(`Repository visibility: ${createRepoResponse.data.private ? 'Private' : 'Public'}`);
        console.log(`Repository owner: ${createRepoResponse.data.owner.login}`);
      } else {
        console.error(`Unexpected response status: ${createRepoResponse.status}`);
        return { success: false, message: `Unexpected response when creating repository: ${createRepoResponse.statusText}` };
      }
    } catch (error) {
      console.error('Error creating GitHub repository:', error.response?.data || error.message);
      const errorMessage = error.response?.data?.message || error.message;
      if (errorMessage.includes('already exists')) {
        return { success: false, message: `Repository '${repoName}' already exists. Please use a different name or use the 'Push to existing repository' option.` };
      }
      return { success: false, message: `Failed to create GitHub repository: ${errorMessage}` };
    }
    
    // Create remote URL with access token
    let remoteUrl;
    if (username) {
      remoteUrl = `https://${accessToken}@github.com/${username}/${repoName}.git`;
    } else {
      // If we couldn't get the username, we can't create a proper remote URL
      // This will cause the repository to not be visible in the user's account
      return { success: false, message: `Failed to determine GitHub username from token. Please check your token permissions or try again.` };
    }

    // Add remote and push
    // Check if remote exists
    const remotes = await git.getRemotes();
    const originExists = remotes.some(remote => remote.name === 'origin');

    if (originExists) {
      // Set the URL for the existing remote
      await git.remote(['set-url', 'origin', remoteUrl]);
    } else {
      // Add the remote
      await git.addRemote('origin', remoteUrl);
    }
    
    // Try to push to main first (newer repositories use main as default branch)
    try {
      console.log('Attempting to push to main branch...');
      await git.push('origin', 'main', ['--force']);
      console.log('Successfully pushed to main branch');
    } catch (mainError) {
      console.log('Push to main branch failed, trying master branch...', mainError.message);
      // If main fails, try master (older repositories used master as default)
      try {
        await git.push('origin', 'master', ['--force']);
        console.log('Successfully pushed to master branch');
      } catch (masterError) {
        console.log('Push to master branch failed, trying current branch...', masterError.message);
        // If both fail, try to push the current branch
        try {
          const branchSummary = await git.branch();
          if (branchSummary.current) {
            console.log(`Pushing to current branch: ${branchSummary.current}`);
            await git.push('origin', branchSummary.current, ['--force']);
            console.log(`Successfully pushed to ${branchSummary.current} branch`);
          } else {
            console.log('No current branch found, creating and pushing to main branch');
            await git.checkoutLocalBranch('main');
            await git.push('origin', 'main', ['--force', '--set-upstream']);
            console.log('Successfully created and pushed to main branch');
          }
        } catch (branchError) {
          console.error('All push attempts failed:', branchError.message);
          return { success: false, message: `Failed to push to repository: ${branchError.message}. Please check your access token and repository URL.` };
        }
      }
    }

    return { success: true, message: 'Repository created and code pushed successfully' };
  } catch (error) {
    console.error('Error creating and pushing to GitHub:', error);
    return { success: false, message: `Error: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/**
 * Push code to an existing GitHub repository
 * @param directoryPath The directory containing the code to push
 * @param remoteUrl The URL of the existing repository
 * @param accessToken GitHub personal access token
 * @returns Result of the operation
 */
export async function pushToExistingRepo(directoryPath: string, remoteUrl: string, accessToken: string): Promise<{ success: boolean; message: string }> {
  try {
    // Check if directory exists
    try {
      const dirStats = await stat(directoryPath);
      if (!dirStats.isDirectory()) {
        return { success: false, message: `Path is not a directory: ${directoryPath}` };
      }
    } catch (error) {
      return { success: false, message: `Directory does not exist: ${directoryPath}` };
    }

    // Configure simple-git
    const options: SimpleGitOptions = {
      baseDir: directoryPath,
      binary: 'git',
      maxConcurrentProcesses: 1,
    };

    const git: SimpleGit = simpleGit(options);

    // Check if directory is already a Git repository
    const isRepo = await git.checkIsRepo();
    if (!isRepo) {
      // Initialize Git repository
      await git.init();
    }

    // Add all files and commit
    await git.add('.');
    
    // Check if there are changes to commit
    const status = await git.status();
    if (status.files.length > 0) {
      await git.commit('Update commit');
    }

    // Format remote URL with access token if needed
    let authenticatedRemoteUrl = remoteUrl;
    if (remoteUrl.startsWith('https://github.com/')) {
      authenticatedRemoteUrl = remoteUrl.replace('https://github.com/', `https://${accessToken}@github.com/`);
    }
    
    // Verify GitHub access before pushing
    try {
      const response = await axios.get('https://api.github.com/user', {
        headers: {
          'Authorization': `token ${accessToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });
      
      if (response.status !== 200) {
        console.error('Failed to authenticate with GitHub:', response.status, response.statusText);
        return { success: false, message: `Failed to authenticate with GitHub. Please check your access token.` };
      }
      
      console.log(`Successfully authenticated as GitHub user: ${response.data.login}`);
    } catch (error) {
      console.error('Error authenticating with GitHub:', error.response?.data || error.message);
      return { success: false, message: `Failed to authenticate with GitHub: ${error.response?.data?.message || error.message}` };
    }

    // Check if remote exists
    const remotes = await git.getRemotes();
    const originExists = remotes.some(remote => remote.name === 'origin');

    if (originExists) {
      // Set the URL for the existing remote
      await git.remote(['set-url', 'origin', authenticatedRemoteUrl]);
    } else {
      // Add the remote
      await git.addRemote('origin', authenticatedRemoteUrl);
    }

    // Try to determine the default branch of the remote repository
    // First, try to push to main (newer repositories use main as default branch)
    try {
      console.log('Attempting to push to main branch...');
      await git.push('origin', 'main', ['--force']);
      console.log('Successfully pushed to main branch');
    } catch (mainError) {
      console.log('Push to main branch failed, trying master branch...', mainError.message);
      // If main fails, try master (older repositories used master as default)
      try {
        await git.push('origin', 'master', ['--force']);
        console.log('Successfully pushed to master branch');
      } catch (masterError) {
        console.log('Push to master branch failed, trying current branch...', masterError.message);
        // If both fail, try to push the current branch or create a new branch
        try {
          // Get current branch
          const branchSummary = await git.branch();
          if (branchSummary.current) {
            console.log(`Pushing to current branch: ${branchSummary.current}`);
            await git.push('origin', branchSummary.current, ['--force']);
            console.log(`Successfully pushed to ${branchSummary.current} branch`);
          } else {
            console.log('No current branch found, creating and pushing to main branch');
            await git.checkoutLocalBranch('main');
            await git.push('origin', 'main', ['--force', '--set-upstream']);
            console.log('Successfully created and pushed to main branch');
          }
        } catch (branchError) {
          console.error('All push attempts failed:', branchError.message);
          return { success: false, message: `Failed to push to repository: ${branchError.message}. Please check your access token and repository URL.` };
        }
      }
    }

    return { success: true, message: 'Code pushed to existing repository successfully' };
  } catch (error) {
    console.error('Error pushing to existing repository:', error);
    return { success: false, message: `Error: ${error instanceof Error ? error.message : String(error)}` };
  }
}