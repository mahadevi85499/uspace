import { useState, useEffect } from 'react';
import path from 'path';
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/use-toast";
import { Link } from "wouter";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  GitBranch,
  GitCommit,
  GitPullRequest,
  AlertCircle,
  Github,
  Plus,
  Upload,
  ExternalLink,
  Clock,
  FileCode,
  FilePlus,
  FileX,
  FileQuestion,
  GitFork,
  Settings,
  Key,
  Folder
} from "lucide-react";
import { useGitRepo, type GitRepoInfo } from '@/hooks/useGitRepo';
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface GitSectionProps {
  projectDirectory?: string;
}

const GitSection = ({ projectDirectory }: GitSectionProps) => {
  const { toast } = useToast();
  const { gitInfo, loading, error, createAndPushToGitHub, pushToExistingRepo, createFromFolderName } = useGitRepo(projectDirectory);
  
  // State for dialogs
  const [isGitDialogOpen, setIsGitDialogOpen] = useState(false);
  const [isTokenManagementOpen, setIsTokenManagementOpen] = useState(false);
  const [newRepoName, setNewRepoName] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [repoType, setRepoType] = useState('new'); // 'new' or 'existing'
  const [savedToken, setSavedToken] = useState('');
  const [repoVisibility, setRepoVisibility] = useState('private'); // 'private' or 'public'
  const [userRepos, setUserRepos] = useState<{name: string, full_name: string, html_url: string, private: boolean}[]>([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [isLoadingRepos, setIsLoadingRepos] = useState(false);
  
  // Load saved token from localStorage if available and fetch repositories
  useEffect(() => {
    const token = localStorage.getItem('github_access_token');
    if (token) {
      setSavedToken(token);
      setAccessToken(token);
      
      // Fetch repositories when component mounts if token is available
      const fetchRepos = async () => {
        setIsLoadingRepos(true);
        try {
          const response = await fetch('https://api.github.com/user/repos?sort=updated', {
            headers: {
              'Authorization': `token ${token}`,
              'Accept': 'application/vnd.github.v3+json'
            }
          });
          
          if (response.ok) {
            const repos = await response.json();
            setUserRepos(repos);
            console.log(`Loaded ${repos.length} repositories on component mount`);
          }
        } catch (err) {
          console.error('Error fetching repositories on mount:', err);
        } finally {
          setIsLoadingRepos(false);
        }
      };
      
      fetchRepos();
    }
  }, []);
  
  // Fetch user repositories when token changes
  const fetchUserRepositories = async () => {
    if (!accessToken) {
      setUserRepos([]);
      return;
    }
    
    setIsLoadingRepos(true);
    try {
      const response = await fetch('https://api.github.com/user/repos?sort=updated', {
        headers: {
          'Authorization': `token ${accessToken}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });
      
      if (response.ok) {
        const repos = await response.json();
        setUserRepos(repos);
        toast({
          title: 'Repositories loaded',
          description: `Found ${repos.length} repositories in your GitHub account.`,
        });
        
        // Display repository information in the UI
        console.log('Repositories:', repos.map(repo => repo.full_name));
      } else {
        throw new Error(`Failed to fetch repositories: ${response.statusText}`);
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to fetch repositories',
        variant: 'destructive'
      });
      setUserRepos([]);
    } finally {
      setIsLoadingRepos(false);
    }
  };
  
  // Handle token update - now managed in Settings page
  const handleTokenUpdate = () => {
    if (accessToken) {
      localStorage.setItem('github_access_token', accessToken);
      setSavedToken(accessToken);
      toast({
        title: 'Token Updated',
        description: 'Your GitHub access token has been saved.',
      });
      setIsTokenManagementOpen(false);
      fetchUserRepositories();
    } else {
      toast({
        title: 'Error',
        description: 'Please enter a valid GitHub access token.',
        variant: 'destructive'
      });
    }
  };
  
  // Handle token removal - now managed in Settings page
  const handleTokenRemoval = () => {
    localStorage.removeItem('github_access_token');
    setSavedToken('');
    setAccessToken('');
    setUserRepos([]);
    toast({
      title: 'Token Removed',
      description: 'Your GitHub access token has been removed.',
    });
    setIsTokenManagementOpen(false);
  };
  
  // Debug output
  console.log('GitSection rendered with:', { projectDirectory, gitInfo, loading, error });

  // Function to handle GitHub operations
  const handleGitOperation = async () => {
    if (repoType === 'new' && repoType !== 'folder' && (!newRepoName || !accessToken)) {
      toast({
        title: 'Missing information',
        description: 'Please provide both repository name and GitHub access token.',
        variant: 'destructive'
      });
      return;
    }
    
    if (repoType === 'existing') {
      if (selectedRepo && userRepos.length > 0) {
        // Using selected repository from dropdown
        const selectedRepoData = userRepos.find(repo => repo.full_name === selectedRepo);
        if (!selectedRepoData) {
          toast({
            title: 'Missing information',
            description: 'Please select a valid repository.',
            variant: 'destructive'
          });
          return;
        }
        // Set the remote URL from the selected repository
        setRemoteUrl(selectedRepoData.html_url);
      } else if (!remoteUrl || !accessToken) {
        toast({
          title: 'Missing information',
          description: 'Please provide both remote URL and GitHub access token.',
          variant: 'destructive'
        });
        return;
      }
    }

    // Save token to localStorage for future use
    localStorage.setItem('github_access_token', accessToken);
    setSavedToken(accessToken);

    setIsSubmitting(true);
    try {
      let result;
      
      if (repoType === 'new') {
        // Create and push to the new repository with the specified visibility
        result = await createAndPushToGitHub({
          directoryPath: projectDirectory || '',
          repoName: newRepoName,
          accessToken: accessToken,
          isPrivate: repoVisibility === 'private'
        });
        setNewRepoName('');
        
        // Refresh the repository list
        fetchUserRepositories();
      } else if (repoType === 'folder') {
        // Create and push to a new repository using the folder name
        result = await createFromFolderName({
          directoryPath: projectDirectory || '',
          accessToken: accessToken,
          isPrivate: repoVisibility === 'private'
        });
        
        // Refresh the repository list
        fetchUserRepositories();
      } else {
        // Push to existing repository
        const targetUrl = selectedRepo && userRepos.length > 0 
          ? userRepos.find(repo => repo.full_name === selectedRepo)?.html_url || remoteUrl
          : remoteUrl;
          
        result = await pushToExistingRepo({
          directoryPath: projectDirectory || '',
          remoteUrl: targetUrl,
          accessToken: accessToken
        });
        setRemoteUrl('');
        setSelectedRepo('');
      }
      
      if (result.success) {
        toast({
          title: 'Success',
          description: result.message,
        });
        setIsGitDialogOpen(false);
      } else {
        toast({
          title: 'Error',
          description: result.message,
          variant: 'destructive'
        });
      }
    } catch (err) {
      toast({
        title: 'Error',
        description: err instanceof Error ? err.message : 'Failed to complete Git operation',
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Load repositories when dialog opens or token changes
  useEffect(() => {
    if (isGitDialogOpen && accessToken && repoType === 'existing') {
      fetchUserRepositories();
    }
  }, [isGitDialogOpen, accessToken, repoType]);

  // Render status badges
  const renderStatusBadges = (status?: GitRepoInfo['status']) => {
    if (!status) return null;
    
    return (
      <div className="flex flex-wrap gap-2 mt-2">
        {status.modified.length > 0 && (
          <Badge variant="outline" className="flex items-center gap-1 bg-amber-50 text-amber-700 border-amber-200">
            <FileCode className="h-3 w-3" />
            {status.modified.length} modified
          </Badge>
        )}
        {status.added.length > 0 && (
          <Badge variant="outline" className="flex items-center gap-1 bg-green-50 text-green-700 border-green-200">
            <FilePlus className="h-3 w-3" />
            {status.added.length} added
          </Badge>
        )}
        {status.deleted.length > 0 && (
          <Badge variant="outline" className="flex items-center gap-1 bg-red-50 text-red-700 border-red-200">
            <FileX className="h-3 w-3" />
            {status.deleted.length} deleted
          </Badge>
        )}
        {status.untracked.length > 0 && (
          <Badge variant="outline" className="flex items-center gap-1 bg-gray-50 text-gray-700 border-gray-200">
            <FileQuestion className="h-3 w-3" />
            {status.untracked.length} untracked
          </Badge>
        )}
      </div>
    );
  };

  return (
    <Card className="p-4 shadow-md">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-xl font-semibold flex items-center gap-2">
          <GitBranch className="h-5 w-5 text-cyber-blue" />
          Git Repository
        </h2>
        
        {gitInfo?.isGitRepo && (
          <div className="flex gap-2">
            <Link href="/settings">
              <Button size="sm" variant="outline" className="flex items-center gap-1">
                <Key className="h-4 w-4" />
                Manage Token
              </Button>
            </Link>
            
            <Dialog open={isGitDialogOpen} onOpenChange={setIsGitDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="flex items-center gap-1">
                  <Github className="h-4 w-4" />
                  GitHub Push
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <DialogHeader>
                  <DialogTitle>Push to GitHub Repository</DialogTitle>
                  <DialogDescription>
                    Push your code to a GitHub repository.
                  </DialogDescription>
                </DialogHeader>
                
                <Tabs defaultValue="new" className="mt-4" onValueChange={(value) => setRepoType(value)}>
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="new" className="flex items-center gap-1">
                      <Plus className="h-4 w-4" /> New Repository
                    </TabsTrigger>
                    <TabsTrigger value="folder" className="flex items-center gap-1">
                      <Folder className="h-4 w-4" /> Use Folder Name
                    </TabsTrigger>
                    <TabsTrigger value="existing" className="flex items-center gap-1">
                      <GitFork className="h-4 w-4" /> Existing Repository
                    </TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="new" className="space-y-4 mt-4">
                    <div className="grid gap-2">
                      <label htmlFor="repo-name">Repository Name</label>
                      <Input
                        id="repo-name"
                        value={newRepoName}
                        onChange={(e) => setNewRepoName(e.target.value)}
                        placeholder="my-awesome-project"
                      />
                    </div>
                    
                    <div className="grid gap-2">
                      <label htmlFor="repo-visibility">Repository Visibility</label>
                      <RadioGroup 
                        value={repoVisibility} 
                        onValueChange={setRepoVisibility}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="private" id="private" />
                          <Label htmlFor="private">Private</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="public" id="public" />
                          <Label htmlFor="public">Public</Label>
                        </div>
                      </RadioGroup>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="folder" className="space-y-4 mt-4">
                    <div className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-200 rounded-md">
                      <Folder className="h-5 w-5 text-amber-600" />
                      <div>
                        <p className="text-sm font-medium text-amber-800">Using folder name as repository name</p>
                        <p className="text-xs text-amber-700">The repository will be created with the name: <strong>{projectDirectory ? path.basename(projectDirectory) : 'Unknown'}</strong></p>
                      </div>
                    </div>
                    
                    <div className="grid gap-2">
                      <label htmlFor="repo-visibility-folder">Repository Visibility</label>
                      <RadioGroup 
                        value={repoVisibility} 
                        onValueChange={setRepoVisibility}
                        className="flex gap-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="private" id="private-folder" />
                          <Label htmlFor="private-folder">Private</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="public" id="public-folder" />
                          <Label htmlFor="public-folder">Public</Label>
                        </div>
                      </RadioGroup>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="existing" className="space-y-4 mt-4">
                    {userRepos.length > 0 ? (
                      <div className="grid gap-2">
                        <label htmlFor="repo-select">Select Repository</label>
                        <Select value={selectedRepo} onValueChange={setSelectedRepo}>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a repository" />
                          </SelectTrigger>
                          <SelectContent>
                            {userRepos.map(repo => (
                              <SelectItem key={repo.full_name} value={repo.full_name}>
                                <div className="flex items-center gap-2">
                                  <span>{repo.full_name}</span>
                                  {repo.private && (
                                    <Badge variant="outline" className="text-xs">Private</Badge>
                                  )}
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground mt-1">
                          Or enter a repository URL manually below
                        </p>
                      </div>
                    ) : isLoadingRepos ? (
                      <div className="flex items-center justify-center py-4">
                        <Skeleton className="h-4 w-full" />
                      </div>
                    ) : accessToken ? (
                      <div className="text-sm text-amber-600 flex items-center gap-1 py-2">
                        <AlertCircle className="h-4 w-4" />
                        <span>No repositories found or token may be invalid</span>
                      </div>
                    ) : null}
                    
                    <div className="grid gap-2">
                      <label htmlFor="remote-url">Repository URL</label>
                      <Input
                        id="remote-url"
                        value={remoteUrl}
                        onChange={(e) => setRemoteUrl(e.target.value)}
                        placeholder="https://github.com/username/repo.git"
                      />
                    </div>
                  </TabsContent>
                </Tabs>
                
                <div className="grid gap-2 mt-4">
                  <div className="flex items-center justify-between">
                    <label htmlFor="access-token">GitHub Access Token</label>
                    {savedToken && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        className="h-6 text-xs" 
                        onClick={() => setIsTokenManagementOpen(true)}
                      >
                        <Settings className="h-3 w-3 mr-1" /> Manage
                      </Button>
                    )}
                  </div>
                  <Input
                    id="access-token"
                    type="password"
                    value={accessToken}
                    onChange={(e) => setAccessToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxx"
                  />
                  {savedToken && (
                    <div className="text-xs text-green-600 flex items-center gap-1 mt-1">
                      <span>✓ Token saved from previous session</span>
                    </div>
                  )}
                  {!savedToken && (
                    <p className="text-xs text-muted-foreground mt-1">
                    Create a token with <strong>'repo' AND 'workflow' scopes</strong> at{' '}
                    <a 
                      href="https://github.com/settings/tokens/new?scopes=repo,workflow" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="text-cyber-blue hover:underline"
                    >
                      GitHub Settings
                      </a>
                    </p>
                  )}
                </div>
                
                <DialogFooter className="mt-6">
                  <Button variant="outline" onClick={() => setIsGitDialogOpen(false)}>Cancel</Button>
                  <Button onClick={handleGitOperation} disabled={isSubmitting}>
                    {isSubmitting ? 'Processing...' : repoType === 'new' ? 'Create & Push' : 'Push Code'}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-700 rounded-md flex items-center gap-2">
          <AlertCircle className="h-5 w-5" />
          <span>Error: {error}</span>
        </div>
      ) : !gitInfo?.isGitRepo ? (
        <div className="text-center py-6">
          <Github className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
          <h3 className="text-lg font-medium">No Git Repository Found</h3>
          <p className="text-muted-foreground mb-4">This directory is not a Git repository.</p>
          <div className="flex justify-center gap-2">
            <Dialog open={isTokenManagementOpen} onOpenChange={setIsTokenManagementOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" className="flex items-center gap-1">
                  <Key className="h-4 w-4" />
                  Manage Token
                </Button>
              </DialogTrigger>
              {/* Token management dialog content is defined above */}
            </Dialog>
            
            <Dialog open={isGitDialogOpen} onOpenChange={setIsGitDialogOpen}>
              <DialogTrigger asChild>
                <Button className="flex items-center gap-1">
                  <Github className="h-4 w-4" />
                  Push to GitHub
                </Button>
              </DialogTrigger>
              {/* Dialog content is defined above */}
            </Dialog>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* GitHub Repositories Section */}
          {savedToken && (
            <div className="mb-4 p-3 border rounded-md bg-slate-50">
              <div className="flex justify-between items-center mb-2">
                <h3 className="text-md font-medium flex items-center gap-2">
                  <Github className="h-4 w-4 text-cyber-blue" />
                  GitHub Repositories {userRepos.length > 0 && `(${userRepos.length})`}
                </h3>
                <Button 
                  variant="ghost" 
                  size="sm" 
                  className="h-7 px-2" 
                  onClick={fetchUserRepositories}
                  disabled={isLoadingRepos}
                >
                  {isLoadingRepos ? (
                    <span className="flex items-center gap-1">
                      <svg className="animate-spin h-3 w-3" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      Loading...
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                      </svg>
                      Refresh
                    </span>
                  )}
                </Button>
              </div>
              
              {isLoadingRepos ? (
                <div className="py-4 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-5/6" />
                </div>
              ) : userRepos.length > 0 ? (
                <div className="max-h-40 overflow-y-auto">
                  <ul className="space-y-1 text-sm">
                    {userRepos.map((repo) => (
                      <li key={repo.full_name} className="flex items-center justify-between">
                        <a 
                          href={repo.html_url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-cyber-blue hover:underline flex items-center gap-1"
                        >
                          {repo.full_name}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <Badge variant="outline" className={repo.private ? 'bg-slate-100' : 'bg-green-50 text-green-700'}>
                          {repo.private ? 'Private' : 'Public'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="py-4 text-center text-muted-foreground">
                  <p>No repositories found</p>
                  <p className="text-xs mt-1">Add your GitHub token in Settings to see your repositories</p>
                </div>
              )}
            </div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-cyber-blue" />
                <span className="font-medium">Current Branch:</span>
                <Badge variant="outline" className="bg-cyber-blue/10 text-cyber-blue">
                  {gitInfo.currentBranch || 'unknown'}
                </Badge>
              </div>
              
              {gitInfo.uncommittedChanges !== undefined && (
                <div className="flex items-center gap-2">
                  <GitCommit className="h-4 w-4 text-cyber-green" />
                  <span className="font-medium">Uncommitted Changes:</span>
                  <Badge variant="outline" className={gitInfo.uncommittedChanges > 0 ? 'bg-amber-50 text-amber-700' : 'bg-green-50 text-green-700'}>
                    {gitInfo.uncommittedChanges}
                  </Badge>
                </div>
              )}
              
              {gitInfo.remoteUrl && (
                <div className="flex items-center gap-2">
                  <GitPullRequest className="h-4 w-4 text-cyber-pink" />
                  <span className="font-medium">Remote:</span>
                  <a 
                    href={gitInfo.remoteUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    className="text-cyber-blue hover:underline flex items-center gap-1"
                  >
                    {gitInfo.remoteUrl.replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '')}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              )}
            </div>
            
            {gitInfo.lastCommit && (
              <div className="space-y-2">
                <h3 className="font-medium">Last Commit</h3>
                <div className="text-sm space-y-1">
                  <div className="flex items-center gap-1">
                    <Clock className="h-3 w-3 text-muted-foreground" />
                    <span className="text-muted-foreground">{new Date(gitInfo.lastCommit.date).toLocaleString()}</span>
                  </div>
                  <p className="font-medium truncate">{gitInfo.lastCommit.message}</p>
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-muted-foreground">by {gitInfo.lastCommit.author}</span>
                    <Badge variant="outline" className="text-xs">{gitInfo.lastCommit.hash.substring(0, 7)}</Badge>
                  </div>
                </div>
              </div>
            )}
          </div>
          
          {gitInfo.status && renderStatusBadges(gitInfo.status)}
        </div>
      )}
    </Card>
  );
};

export default GitSection;